import { attackingTypes, defensiveMultiplier, type CompiledSet } from '@encore/game-summit';

export type SpeedTone = 'fast' | 'slow' | 'tie';

/** SU03: outspeed, a tie, and when Trick Room reverses who moves first. */
export function speedCalloutCopy(
  you: number,
  foe: number,
  foeName: string,
  trickRoom: boolean,
): { text: string; tone: SpeedTone } {
  const flip = trickRoom ? ' Trick Room flips this.' : '';
  if (you === foe) {
    return {
      text: trickRoom ? 'Speed is a tie. Trick Room does not change a tie.' : 'Speed is a tie.',
      tone: 'tie',
    };
  }
  const youFirst = trickRoom ? you < foe : you > foe;
  if (youFirst) return { text: `You outspeed ${foeName}.${flip}`, tone: 'fast' };
  return { text: `${foeName} outspeeds you.${flip}`, tone: 'slow' };
}

/** Trick Room is up when the log set it and has not said it wore off. */
export function trickRoomFromLog(lines: readonly string[]): boolean {
  let on = false;
  for (const line of lines) {
    if (!/trick room/i.test(line)) continue;
    on = !/wore off|ended|faded/i.test(line);
  }
  return on;
}

/** SU04: a forecast is an estimate, not a promised damage roll. */
export function forecastEstimateLabel(min: number, max: number): string {
  return `est. ${min}-${max}%`;
}

export type SwitchSort = 'party' | 'speed' | 'hp';

export function sortSwitchParty<
  T extends { slot: number; hp: number; maxhp: number; speed?: number },
>(party: readonly T[], sort: SwitchSort): T[] {
  const copy = [...party];
  if (sort === 'speed') {
    copy.sort((a, b) => (b.speed ?? 0) - (a.speed ?? 0) || a.slot - b.slot);
  } else if (sort === 'hp') {
    const share = (mon: T) => (mon.maxhp > 0 ? mon.hp / mon.maxhp : 0);
    copy.sort((a, b) => share(b) - share(a) || a.slot - b.slot);
  } else {
    copy.sort((a, b) => a.slot - b.slot);
  }
  return copy;
}

/** How the bench resists the foe's last damaging move (SU06). */
export function resistSummary(
  party: readonly { name: string; fainted: boolean; types: readonly string[]; set?: CompiledSet }[],
  generation: number,
  moveType: string | null,
): string | null {
  if (!moveType) return null;
  const standing = party.filter((mon) => !mon.fainted && mon.set);
  if (!standing.length) return null;
  const resists = standing.filter((mon) => defensiveMultiplier(generation, mon.set!, moveType) < 1);
  if (!resists.length) return `Nothing on the bench resists ${moveType}.`;
  return `Resists ${moveType}: ${resists.map((mon) => mon.name).join(', ')}.`;
}

export type LogFilter = 'all' | 'ko' | 'switch' | 'crit';

export function logLineKind(line: string): 'ko' | 'switch' | 'crit' | 'other' {
  if (/critical hit/i.test(line)) return 'crit';
  if (/fainted/i.test(line)) return 'ko';
  if (/\bgo!|sent out|come back|withdrew|that's enough|withdraw/i.test(line)) return 'switch';
  return 'other';
}

export function logLineVisible(line: string, filter: LogFilter): boolean {
  if (filter === 'all') return true;
  return logLineKind(line) === filter;
}

export function turnPlainText(turn: number, lines: readonly string[]): string {
  const label = turn === 0 ? 'Start' : `Turn ${turn}`;
  return [label, ...lines].join('\n');
}

const FIELD_RULES: Record<string, string> = {
  Rain: 'Rain boosts Water moves and weakens Fire moves.',
  Sun: 'Sun boosts Fire moves and weakens Water moves.',
  Sand: 'Sand boosts Rock special defense and chips Pokémon that are not Rock, Ground, or Steel.',
  Hail: 'Hail chips Pokémon that are not Ice type.',
  Snow: 'Snow boosts the Defense of Ice Pokémon.',
  'Electric Terrain': 'Grounded Pokémon cannot fall asleep on Electric Terrain.',
  'Grassy Terrain': 'Grassy Terrain heals grounded Pokémon a little each turn.',
  'Misty Terrain': 'Grounded Pokémon cannot be statused on Misty Terrain.',
  'Psychic Terrain': 'Priority moves cannot hit grounded Pokémon on Psychic Terrain.',
};

/** SU09: one line for a weather or terrain chip. Null for status and screens. */
export function fieldRuleLine(label: string): string | null {
  return FIELD_RULES[label] ?? null;
}

export function practiceGiveUpCopy(): string {
  return 'This practice battle ends here. It is not recorded and does not change your official streak.';
}

export function officialGiveUpCopy(): string {
  return "Ends today's attempt and resets your streak. This cannot be undone.";
}

export function practiceForfeitResultCopy(): string {
  return 'Giving up in practice is not recorded and does not change your official streak.';
}

/** SU14: types where at least two picks take 4x. */
export function sharedQuadWeaknesses(team: readonly CompiledSet[], generation: number): string[] {
  if (team.length < 2) return [];
  return attackingTypes(generation).filter(
    (type) => team.filter((mon) => defensiveMultiplier(generation, mon, type) >= 4).length >= 2,
  );
}

export function quadWeaknessWarning(types: readonly string[]): string | null {
  if (!types.length) return null;
  return `Shared 4x weakness: ${types.join(', ')}.`;
}

export type DexSort = 'used' | 'won' | 'mvp' | 'name' | 'never' | 'type' | 'generation';

export function dexGeneration(rulesets: readonly string[]): number {
  const gens = rulesets
    .map((id) => Number(/^gen(\d+)/i.exec(id)?.[1]))
    .filter((n) => Number.isFinite(n) && n > 0);
  return gens.length ? Math.min(...gens) : 99;
}

export function compareDexRows(
  sort: DexSort,
  a: { species: string; types: readonly string[]; rulesets: readonly string[]; used: number },
  b: { species: string; types: readonly string[]; rulesets: readonly string[]; used: number },
): number {
  if (sort === 'never') {
    const au = a.used > 0 ? 1 : 0;
    const bu = b.used > 0 ? 1 : 0;
    return au - bu || a.species.localeCompare(b.species);
  }
  if (sort === 'type') {
    return (a.types[0] ?? '').localeCompare(b.types[0] ?? '') || a.species.localeCompare(b.species);
  }
  if (sort === 'generation') {
    return (
      dexGeneration(a.rulesets) - dexGeneration(b.rulesets) || a.species.localeCompare(b.species)
    );
  }
  if (sort === 'name') return a.species.localeCompare(b.species);
  return 0;
}

export function seasonalHubClass(utcMonth: number): string {
  if (utcMonth >= 3 && utcMonth <= 5) return 'summit-hub--season-spring';
  if (utcMonth >= 6 && utcMonth <= 8) return 'summit-hub--season-summer';
  if (utcMonth >= 9 && utcMonth <= 11) return 'summit-hub--season-autumn';
  return 'summit-hub--season-winter';
}

/**
 * Z05 shiny week: the first seven UTC days of each season's opening month
 * (Mar/Jun/Sep/Dec). Cosmetic only — never feeds seeds, schedules or scoring.
 */
export function isShinyWeek(utcMonth: number, utcDay: number): boolean {
  return utcDay >= 1 && utcDay <= 7 && utcMonth % 3 === 0;
}

/** Z05: season class plus the shiny-week modifier, for the hub root. */
export function seasonalHubClasses(utcMonth: number, utcDay: number): string {
  const season = seasonalHubClass(utcMonth);
  return isShinyWeek(utcMonth, utcDay) ? `${season} summit-hub--shiny-week` : season;
}

/** Delay so the result sting starts after the sheet's spoken title. */
export function outcomeStingDelayMs(voiceLine: string): number {
  const words = voiceLine.trim().split(/\s+/).filter(Boolean).length;
  return Math.min(2200, 500 + words * 160);
}

export function resultVoiceLine(
  outcome: 'won' | 'lost' | 'draw' | 'void',
  trainerName: string,
  forfeited: boolean,
): string {
  if (outcome === 'won') return `You beat ${trainerName}!`;
  if (outcome === 'void') return 'Battle voided';
  if (outcome === 'draw') return 'A draw';
  return forfeited ? 'You gave up' : `${trainerName} won`;
}

export const REMATCH_SEED_COPY = 'Rematch keeps this practice seed.';

export const COACH_COST_EXAMPLE =
  'Example: a Battle Score of 900 becomes 875 on the first ask. The coached mark stays on the result.';

export function switchAnnouncement(name: string): string {
  return `${name} is now your active Pokémon.`;
}

export function monthlyWrapFromKeys(
  rows: ReadonlyArray<{ key: string; outcome: string | null }>,
  monthPrefix: string,
): { battles: number; wins: number; losses: number } {
  let battles = 0;
  let wins = 0;
  let losses = 0;
  for (const row of rows) {
    if (!row.key.includes(monthPrefix) || !row.outcome) continue;
    battles += 1;
    if (row.outcome === 'won') wins += 1;
    else if (row.outcome === 'lost') losses += 1;
  }
  return { battles, wins, losses };
}

export function sandboxTeamTotals(
  sets: readonly { types: readonly string[]; stats: { spe: number } }[],
): {
  types: string[];
  speed: number;
} {
  const types = [...new Set(sets.flatMap((set) => [...set.types]))].sort((a, b) =>
    a.localeCompare(b),
  );
  const speed = sets.reduce((sum, set) => sum + set.stats.spe, 0);
  return { types, speed };
}

export function lockCopy(lock: string, deviceHint: string | null): string {
  if (lock === 'taken') {
    const where = deviceHint ? ` (${deviceHint})` : '';
    return `This battle is open in another tab${where}. Use Take over this tab below, or close the other tab.`;
  }
  if (lock === 'unsupported') {
    return 'This browser cannot guard against playing the same daily in two tabs, so the battle is read-only here.';
  }
  return 'Checking for other tabs…';
}

/** Short label stored when a tab holds the official lock (SU29). */
export function deviceHintLabel(ua: string): string {
  if (/iPhone|iPad/i.test(ua)) return 'iPhone or iPad';
  if (/Android/i.test(ua)) return 'Android';
  if (/Mac OS|Macintosh/i.test(ua)) return 'Mac';
  if (/Windows/i.test(ua)) return 'Windows';
  if (/Linux/i.test(ua)) return 'Linux';
  if (/CrOS/i.test(ua)) return 'Chromebook';
  return 'this browser';
}

export function lastFoeMoveName(
  lines: readonly string[],
  foeNames: readonly string[],
): string | null {
  const names = new Set(foeNames.map((n) => n.toLowerCase()));
  for (let i = lines.length - 1; i >= 0; i--) {
    const match = /^(.+?) used (.+?)!/.exec(lines[i] ?? '');
    if (!match) continue;
    const who = match[1]!.toLowerCase();
    if ([...names].some((name) => who.includes(name))) return match[2]!;
  }
  return null;
}

export function hpReadout(
  hp: number,
  maxhp: number,
  exact: boolean,
  numericPercent: boolean,
  percent: number,
): string {
  const base = exact ? `${hp}/${maxhp}` : `${percent}%`;
  if (!numericPercent || !exact) return base;
  return `${base} (${percent}%)`;
}
