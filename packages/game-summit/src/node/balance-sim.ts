/**
 * Node-only: `npm run summit:balance`. For each date, the day's six (the
 * official daily team) fight the challenge trainer many times on rerolled
 * battle and AI seeds (`practiceToday`), played by two bots: the engine's
 * `greedy` profile and the `heuristic` "competent player" port. The win rate
 * per date and bot feeds the CSV/PNG report and the CI gate (section 14).
 */
import { getAi, type Action } from '@encore/battle-engine';
import { BattleRuntime } from '@encore/battle-engine/runtime';
import { dailySeed, makeRng, practiceSeed } from '@encore/engine-core';
import { battleSetup } from '../battle-setup.js';
import { autoDraft } from '../coach.js';
import { battlePuzzle } from '../draft.js';
import { createSummitModule, draftPickFor } from '../summit-module.js';
import { gauntletShape, playSetup } from '../gauntlet.js';
import { getRuleset } from '../registry/ruleset.js';
import { dailyIndexKey } from '../daily-index.js';
import { isOfficialDay } from '../registry/schedule.js';
import {
  generateSummit,
  puzzleContext,
  MAX_FAIR_DAY_ATTEMPTS,
  resolveChallengeVersion,
  summitAttempt,
} from '../generate.js';
import { practiceToday } from '../platform.js';
import { summitContent, type ContentRegistry } from '../registry/content.js';
import type { SummitTier } from '../registry/difficulty.js';
import { withTier } from '../tier.js';
import { TURN_CAP, type SummitPuzzle } from '../types.js';

export type BalanceBot = 'greedy' | 'heuristic';
export const BALANCE_BOTS: readonly BalanceBot[] = ['greedy', 'heuristic'];

export interface BalanceOptions {
  /** First date (`YYYY-MM-DD`). */
  start: string;
  days: number;
  /** Battles per date and bot. */
  battles: number;
  challengeId?: string;
  bots?: readonly BalanceBot[];
  content?: ContentRegistry;
  /** Difficulty tier (default medium): the same six, the tier's trainer AI. */
  tier?: SummitTier;
}

export interface BalanceRow {
  date: string;
  bot: BalanceBot;
  battles: number;
  won: number;
  lost: number;
  draw: number;
  /** 0-1. */
  winRate: number;
  avgTurns: number;
  team: string;
}

export function addDays(iso: string, delta: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

/** Play one battle with `bot` driving the player; returns the outcome and final turn. */
function playOne(
  setup: ReturnType<typeof battleSetup>,
  bot: BalanceBot,
  seed: string,
): { outcome: 'won' | 'lost' | 'tie'; turns: number } {
  const runtime = new BattleRuntime(setup);
  try {
    const rng = makeRng(seed);
    const profile = getAi(bot);
    let state = runtime.initial().state;
    let actions = 0;
    while (state.outcome === 'playing') {
      if (actions++ > 3 * TURN_CAP) throw new Error('balance battle did not end');
      const action: Action = profile(runtime.aiContext('p1', rng));
      state = runtime.choose(action).state;
    }
    return { outcome: state.outcome as 'won' | 'lost' | 'tie', turns: state.turn };
  } finally {
    runtime.destroy();
  }
}

/**
 * A whole gauntlet with `bot` driving the player: every battle through the
 * module reducer (so carry-over is exactly what players get), leading each
 * later battle with the healthiest Pokémon still standing.
 */
function playGauntlet(
  puzzle: SummitPuzzle,
  bot: BalanceBot,
  seed: string,
  content: ContentRegistry,
): { outcome: 'won' | 'lost' | 'tie'; turns: number } {
  const mod = createSummitModule(puzzle.challengeId, content);
  const rng = makeRng(seed);
  const profile = getAi(bot);
  let state = mod.applyMove(mod.init(puzzle), { type: 'start' }).state;
  let turns = 0;
  while (state.phase !== 'over') {
    const runtime = new BattleRuntime(playSetup(state, content));
    try {
      let snapshot = runtime.initial().state;
      let actions = 0;
      while (snapshot.outcome === 'playing') {
        if (actions++ > 3 * TURN_CAP) throw new Error('balance battle did not end');
        const result = runtime.choose(profile(runtime.aiContext('p1', rng)));
        snapshot = result.state;
        state = mod.applyMove(state, { type: 'turn', record: result.record! }).state;
      }
      turns += snapshot.turn;
    } finally {
      runtime.destroy();
    }
    if (state.phase === 'lead') {
      const last = state.cleared!.at(-1)!.turns.at(-1)!.snapshot.p;
      const best = [...last]
        .filter((m) => !m.fainted)
        .sort((a, b) => b.hp / b.maxhp - a.hp / a.maxhp || a.slot - b.slot)[0]!;
      state = mod.applyMove(state, { type: 'lead', idx: best.slot }).state;
      state = mod.applyMove(state, { type: 'start' }).state;
    }
  }
  const outcome = state.outcome === 'won' ? 'won' : state.outcome === 'draw' ? 'tie' : 'lost';
  return { outcome, turns };
}

/** Battles, outcomes and turns for one bot on one daily puzzle (fixed seed schedule). */
export function simulateDay(
  puzzle: SummitPuzzle,
  date: string,
  bot: BalanceBot,
  battles: number,
  content: ContentRegistry = summitContent,
): Omit<BalanceRow, 'date' | 'bot' | 'team'> {
  const counts = { battles: 0, won: 0, lost: 0, draw: 0, winRate: 0, avgTurns: 0 };
  let turns = 0;
  // Draft days: the bot keeps the sets with the best average matchup.
  const draftPick = draftPickFor(content, puzzle);
  const gauntlet = gauntletShape(content, puzzle) !== undefined;
  let fight = puzzle;
  if (draftPick) {
    const { team, trainer, challenge } = puzzleContext(content, puzzle);
    const drafted = autoDraft(
      team,
      trainer,
      getRuleset(challenge.ruleset).generation,
      draftPick,
      challenge.modifiers,
    );
    fight = battlePuzzle({ puzzle, drafted });
  }
  for (let i = 0; i < battles; i++) {
    const variant = practiceToday(fight, practiceSeed(puzzle.challengeId, `${date}:balance-${i}`));
    const botSeed = `balance-bot:${date}:${bot}:${i}`;
    const result = gauntlet
      ? playGauntlet(variant, bot, botSeed, content)
      : playOne(battleSetup(variant, variant.defaultLead, content), bot, botSeed);
    counts.battles++;
    if (result.outcome === 'won') counts.won++;
    else if (result.outcome === 'tie') counts.draw++;
    else counts.lost++;
    turns += result.turns;
  }
  counts.winRate = counts.battles ? counts.won / counts.battles : 0;
  counts.avgTurns = counts.battles ? Math.round((turns / counts.battles) * 10) / 10 : 0;
  return counts;
}

/** Simulate dates `start .. start + days - 1` (deterministic for the same options). */
export function runBalance(options: BalanceOptions): BalanceRow[] {
  const content = options.content ?? summitContent;
  const challengeId = options.challengeId ?? 'summit';
  const bots = options.bots ?? BALANCE_BOTS;
  const rows: BalanceRow[] = [];
  const versions = content.list('challenge').filter((c) => c.id === challengeId);
  for (let day = 0; day < options.days; day++) {
    const date = addDays(options.start, day);
    // Weekly challenges only have official battles on their days.
    if (!isOfficialDay(date, versions)) continue;
    const puzzle = withTier(
      generateSummit(content, challengeId, dailySeed(challengeId, date, 'medium'), date).puzzle,
      options.tier ?? 'medium',
    );
    for (const bot of bots) {
      rows.push({
        date,
        bot,
        team: puzzle.teamSetIds.join(' '),
        ...simulateDay(puzzle, date, bot, options.battles, content),
      });
    }
  }
  return rows;
}

export interface DailyIndexOptions {
  start: string;
  days: number;
  /** Battles per candidate (the competent bot only). */
  battles: number;
  /** Selection band (tighter than the gate, for margin). */
  floor: number;
  ceiling: number;
  challengeId?: string;
  content?: ContentRegistry;
  /**
   * The frozen index (`key -> date -> attempt`). A pinned date only
   * re-simulates its pinned attempt (to record the win rate); it never moves.
   */
  pinned?: Readonly<Record<string, Readonly<Record<string, number>>>>;
}

export interface DailyIndexEntry {
  date: string;
  /** Index key (`challengeId@version`). */
  key: string;
  attempt: number;
  winRate: number;
  /** No candidate was inside the band: the closest to 50% was kept. */
  fallback: boolean;
  candidatesTried: number;
}

/**
 * Choose each date's attempt for the pre-validated daily index: walk the
 * fair-day attempts in order, skip those failing the static checks, simulate
 * the competent bot on the rest and keep the first inside [floor, ceiling]
 * (or the one closest to 50% when none is).
 */
export function buildDailyIndex(options: DailyIndexOptions): DailyIndexEntry[] {
  const content = options.content ?? summitContent;
  const challengeId = options.challengeId ?? 'summit';
  const entries: DailyIndexEntry[] = [];
  const versions = content.list('challenge').filter((c) => c.id === challengeId);
  for (let day = 0; day < options.days; day++) {
    const date = addDays(options.start, day);
    if (!isOfficialDay(date, versions)) continue;
    const challenge = resolveChallengeVersion(content, challengeId, date);
    const seed = dailySeed(challengeId, date, 'medium');
    const key = dailyIndexKey(challenge.id, challenge.version);
    const frozen = options.pinned?.[key]?.[date];
    if (frozen !== undefined) {
      const { winRate } = simulateDay(
        summitAttempt(content, challenge, seed, frozen).puzzle,
        date,
        'heuristic',
        options.battles,
        content,
      );
      entries.push({
        date,
        key,
        attempt: frozen,
        winRate,
        fallback: winRate < options.floor || winRate > options.ceiling,
        candidatesTried: 1,
      });
      continue;
    }
    let closest: { attempt: number; winRate: number } | null = null;
    let tried = 0;
    let chosen: { attempt: number; winRate: number } | null = null;
    for (let attempt = 0; attempt < MAX_FAIR_DAY_ATTEMPTS && !chosen; attempt++) {
      const candidate = summitAttempt(content, challenge, seed, attempt);
      if (!candidate.balance.passed) continue;
      tried++;
      const { winRate } = simulateDay(
        candidate.puzzle,
        date,
        'heuristic',
        options.battles,
        content,
      );
      if (winRate >= options.floor && winRate <= options.ceiling) chosen = { attempt, winRate };
      else if (!closest || Math.abs(winRate - 0.5) < Math.abs(closest.winRate - 0.5)) {
        closest = { attempt, winRate };
      }
    }
    const pick = chosen ?? closest ?? { attempt: 0, winRate: 0 };
    entries.push({
      date,
      key,
      attempt: pick.attempt,
      winRate: pick.winRate,
      fallback: !chosen,
      candidatesTried: tried,
    });
  }
  return entries;
}

export interface BalanceGate {
  /** Bot whose win rate is judged. */
  bot: BalanceBot;
  floor: number;
  ceiling: number;
  /** Largest share of dates allowed outside [floor, ceiling]. */
  maxOutlierShare: number;
}

export const DEFAULT_GATE: BalanceGate = {
  bot: 'heuristic',
  floor: 0.15,
  ceiling: 0.85,
  maxOutlierShare: 0.05,
};

/**
 * Bands per difficulty tier (informational: CI gates medium, the fair-day
 * band). Tiers reuse the medium pins, so their spread is wider. Easy must
 * stay comfortably winnable; hard may dip well below medium but must not be
 * hopeless: the competent bot has to win at least one battle in fifty. First
 * S13 run on Red: hard mean 34.9%, eight days at one win in forty.
 */
export const TIER_GATES: Readonly<Record<SummitTier, BalanceGate>> = {
  easy: { bot: 'heuristic', floor: 0.3, ceiling: 1, maxOutlierShare: 0.1 },
  medium: DEFAULT_GATE,
  hard: { bot: 'heuristic', floor: 0.02, ceiling: 0.95, maxOutlierShare: 0.1 },
};

export interface GateResult {
  pass: boolean;
  dates: number;
  outliers: BalanceRow[];
  outlierShare: number;
  gate: BalanceGate;
}

export function balanceGate(
  rows: readonly BalanceRow[],
  gate: BalanceGate = DEFAULT_GATE,
): GateResult {
  const judged = rows.filter((r) => r.bot === gate.bot);
  const outliers = judged.filter((r) => r.winRate < gate.floor || r.winRate > gate.ceiling);
  const outlierShare = judged.length ? outliers.length / judged.length : 0;
  return {
    pass: outlierShare <= gate.maxOutlierShare,
    dates: judged.length,
    outliers,
    outlierShare,
    gate,
  };
}

export function balanceCsv(rows: readonly BalanceRow[]): string {
  const header = 'date,bot,battles,won,lost,draw,win_rate,avg_turns,team';
  const lines = rows.map((r) =>
    [
      r.date,
      r.bot,
      r.battles,
      r.won,
      r.lost,
      r.draw,
      r.winRate.toFixed(3),
      r.avgTurns.toFixed(1),
      r.team,
    ].join(','),
  );
  return [header, ...lines].join('\n') + '\n';
}
