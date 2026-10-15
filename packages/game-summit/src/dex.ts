/**
 * Dex / collection (v2, section 9 #24): which species a player has battled
 * with, won with and carried as MVP, plus usage stats, from finished play
 * states. Pure: the web feeds it the local play-state store (signed-in
 * progress sync fills that from other devices), so no server table is needed.
 *
 * Credit is read from worker snapshots: foe HP lost and foes knocked out in a
 * record go to the Pokémon that was on the field for it (the one switched in,
 * when the player switched that turn). MVP is the most KOs, then the most
 * damage dealt.
 */
import type { TurnRecord } from '@encore/battle-engine';
import { battlePuzzle } from './draft.js';
import { puzzleContext } from './generate.js';
import { summitContent, type ContentRegistry } from './registry/content.js';
import type { SummitPlayState } from './types.js';

export interface BattleCredits {
  /** Foes knocked out, by original team slot. */
  kos: number[];
  /** Foe HP removed, in whole foes (1 = one foe's full HP), by slot. */
  damage: number[];
  /** The MVP slot, or null when nobody knocked anything out. */
  mvp: number | null;
}

/** Credits for one finished attempt (every battle of a gauntlet). */
export function battleCredits(state: SummitPlayState): BattleCredits {
  const size = battlePuzzle(state).teamSetIds.length;
  const kos = Array.from({ length: size }, () => 0);
  const damage = Array.from({ length: size }, () => 0);
  const battles: Array<{ lead: number; turns: readonly TurnRecord[] }> = [
    ...(state.cleared ?? []),
    { lead: state.lead, turns: state.turns },
  ];
  for (const battle of battles) {
    let active = battle.lead;
    let previous = new Map<number, { hp: number; fainted: boolean }>();
    for (const record of battle.turns) {
      const attacker = record.action.type === 'switch' ? record.action.idx : active;
      for (const foe of record.snapshot.r) {
        const before = previous.get(foe.slot) ?? { hp: foe.maxhp, fainted: false };
        if (attacker >= 0 && attacker < size) {
          damage[attacker]! += Math.max(0, before.hp - foe.hp) / Math.max(1, foe.maxhp);
          if (foe.fainted && !before.fainted) kos[attacker]!++;
        }
      }
      previous = new Map(record.snapshot.r.map((f) => [f.slot, { hp: f.hp, fainted: f.fainted }]));
      if (record.snapshot.pa >= 0) active = record.snapshot.pa;
    }
  }
  let mvp: number | null = null;
  for (let slot = 0; slot < size; slot++) {
    if (kos[slot]! === 0) continue;
    if (
      mvp === null ||
      kos[slot]! > kos[mvp]! ||
      (kos[slot] === kos[mvp] && damage[slot]! > damage[mvp]!)
    ) {
      mvp = slot;
    }
  }
  return { kos, damage, mvp };
}

export interface DexSpecies {
  speciesId: string;
  species: string;
  /** Finished attempts with it in the six. */
  used: number;
  /** Wins with it in the six. */
  won: number;
  /** Attempts where it was the MVP. */
  mvp: number;
  /** Foes it knocked out. */
  kos: number;
  /** Attempts it led. */
  led: number;
  /** Wins it led. */
  ledWon: number;
}

export interface DexSummary {
  battles: number;
  wins: number;
  species: DexSpecies[];
  byChallenge: Array<{ gameId: string; battles: number; wins: number }>;
}

/** Every finished, non-voided attempt in `states`, aggregated by species. */
export function summitDex(
  states: ReadonlyArray<{ gameId: string; state: SummitPlayState }>,
  content: ContentRegistry = summitContent,
): DexSummary {
  const species = new Map<string, DexSpecies>();
  const challenges = new Map<string, { battles: number; wins: number }>();
  let battles = 0;
  let wins = 0;
  for (const { gameId, state } of states) {
    if (state.phase !== 'over' || !state.outcome || state.outcome === 'void') continue;
    let team;
    try {
      team = puzzleContext(content, battlePuzzle(state)).team;
    } catch {
      continue;
    }
    const won = state.outcome === 'won';
    battles++;
    if (won) wins++;
    const challenge = challenges.get(gameId) ?? { battles: 0, wins: 0 };
    challenge.battles++;
    if (won) challenge.wins++;
    challenges.set(gameId, challenge);
    const credits = battleCredits(state);
    const lead = state.cleared?.[0]?.lead ?? state.lead;
    team.forEach((set, slot) => {
      const entry = species.get(set.speciesId) ?? {
        speciesId: set.speciesId,
        species: set.species,
        used: 0,
        won: 0,
        mvp: 0,
        kos: 0,
        led: 0,
        ledWon: 0,
      };
      entry.used++;
      if (won) entry.won++;
      if (credits.mvp === slot) entry.mvp++;
      entry.kos += credits.kos[slot] ?? 0;
      if (slot === lead) {
        entry.led++;
        if (won) entry.ledWon++;
      }
      species.set(set.speciesId, entry);
    });
  }
  return {
    battles,
    wins,
    species: [...species.values()].sort(
      (a, b) => b.used - a.used || b.won - a.won || a.species.localeCompare(b.species),
    ),
    byChallenge: [...challenges]
      .map(([gameId, c]) => ({ gameId, ...c }))
      .sort((a, b) => b.battles - a.battles || a.gameId.localeCompare(b.gameId)),
  };
}

/** Every species a player can field in published pools, for the dex grid (by dex order). */
export function dexCatalog(
  content: ContentRegistry = summitContent,
): Array<{ speciesId: string; species: string; types: string[]; rulesets: string[] }> {
  const out = new Map<
    string,
    { speciesId: string; species: string; types: string[]; rulesets: string[] }
  >();
  for (const pool of content.list('pool')) {
    for (const set of pool.sets) {
      const entry = out.get(set.speciesId) ?? {
        speciesId: set.speciesId,
        species: set.species,
        types: [...set.types],
        rulesets: [],
      };
      if (!entry.rulesets.includes(pool.ruleset)) entry.rulesets.push(pool.ruleset);
      out.set(set.speciesId, entry);
    }
  }
  return [...out.values()].sort((a, b) => a.species.localeCompare(b.species));
}
