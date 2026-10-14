/**
 * Node-only: `npm run summit:fuzz`. Random pool teams against the flagship
 * trainer, played by a random-legal bot and a greedy bot. Every battle must
 * finish without throwing, within the turn cap, with HP in range, exactly
 * one result line, and zero unknown protocol kinds through the translator.
 */
import type { Action, Snapshot } from '@encore/battle-engine';
import { BattleRuntime } from '@encore/battle-engine/runtime';
import { makeRng, practiceSeed, type Rng } from '@encore/engine-core';
import { battleSetup } from '../battle-setup.js';
import { encodeSummit } from '../encode.js';
import { generateSummit, puzzleContext } from '../generate.js';
import { summitContent, type ContentRegistry } from '../registry/content.js';
import { getRuleset } from '../registry/ruleset.js';
import type { CompiledSet } from '../registry/schemas.js';
import { createTranslator } from '../text/translate.js';
import { typeEffectiveness } from '../type-chart.js';
import { TURN_CAP } from '../types.js';

export type FuzzBot = 'random' | 'greedy';

export interface FuzzOptions {
  battles: number;
  /** First battle index (battles are numbered so runs can be split across workers). */
  start?: number;
  challengeId?: string;
  content?: ContentRegistry;
}

export interface FuzzFailure {
  index: number;
  bot: FuzzBot;
  encoded?: string;
  error: string;
}

export interface FuzzReport {
  battles: number;
  outcomes: { won: number; lost: number; tie: number };
  turns: { total: number; max: number };
  actions: number;
  unknownKinds: Record<string, number>;
  failures: FuzzFailure[];
}

export function emptyReport(): FuzzReport {
  return {
    battles: 0,
    outcomes: { won: 0, lost: 0, tie: 0 },
    turns: { total: 0, max: 0 },
    actions: 0,
    unknownKinds: {},
    failures: [],
  };
}

export function mergeReports(a: FuzzReport, b: FuzzReport): FuzzReport {
  const unknownKinds = { ...a.unknownKinds };
  for (const [kind, n] of Object.entries(b.unknownKinds))
    unknownKinds[kind] = (unknownKinds[kind] ?? 0) + n;
  return {
    battles: a.battles + b.battles,
    outcomes: {
      won: a.outcomes.won + b.outcomes.won,
      lost: a.outcomes.lost + b.outcomes.lost,
      tie: a.outcomes.tie + b.outcomes.tie,
    },
    turns: { total: a.turns.total + b.turns.total, max: Math.max(a.turns.max, b.turns.max) },
    actions: a.actions + b.actions,
    unknownKinds,
    failures: [...a.failures, ...b.failures],
  };
}

/** Uniform over legal moves; when not forced, switches 10% of the time. */
function randomBot(state: Snapshot, rng: Rng): Action {
  const moves = state.moves.map((m, idx) => ({ m, idx })).filter((x) => !x.m.disabled);
  if (state.needSwitch || moves.length === 0)
    return { type: 'switch', idx: rng.pick(state.switches) };
  if (state.canSwitch && rng.next() < 0.1) return { type: 'switch', idx: rng.pick(state.switches) };
  return { type: 'move', idx: rng.pick(moves).idx };
}

/** Best power x STAB x effectiveness x accuracy into the active foe. */
function greedyBot(
  state: Snapshot,
  rng: Rng,
  team: readonly CompiledSet[],
  foes: readonly CompiledSet[],
  generation: number,
): Action {
  const foe = foes[state.ra];
  const score = (
    set: CompiledSet,
    move: { type: string; power: number; accuracy: number | true },
  ) =>
    move.power *
    (set.types.includes(move.type) ? 1.5 : 1) *
    (foe ? typeEffectiveness(generation, move.type, foe.types) : 1) *
    (move.accuracy === true ? 1 : move.accuracy / 100);
  if (state.needSwitch || state.moves.every((m) => m.disabled)) {
    const best = [...state.switches].sort(
      (a, b) =>
        Math.max(0, ...team[b]!.moves.map((m) => score(team[b]!, m))) -
          Math.max(0, ...team[a]!.moves.map((m) => score(team[a]!, m))) || a - b,
    )[0];
    return { type: 'switch', idx: best ?? rng.pick(state.switches) };
  }
  const active = team[state.pa]!;
  const options = state.moves
    .map((m, idx) => ({ idx, value: m.disabled ? -1 : score(active, m) }))
    .filter((o) => o.value >= 0);
  if (options.every((o) => o.value === 0) || rng.next() < 0.1) {
    return { type: 'move', idx: rng.pick(options).idx };
  }
  return { type: 'move', idx: options.sort((a, b) => b.value - a.value || a.idx - b.idx)[0]!.idx };
}

function checkSnapshot(state: Snapshot): string | null {
  for (const mon of [...state.p, ...state.r]) {
    if (!Number.isInteger(mon.hp) || mon.hp < 0 || mon.hp > mon.maxhp) {
      return `${mon.species} HP ${mon.hp}/${mon.maxhp} out of range`;
    }
    if (mon.fainted !== (mon.hp === 0)) return `${mon.species} fainted flag disagrees with HP`;
  }
  return null;
}

export function runFuzz(options: FuzzOptions): FuzzReport {
  const content = options.content ?? summitContent;
  const challengeId = options.challengeId ?? 'summit';
  const start = options.start ?? 0;
  const report = emptyReport();

  for (let index = start; index < start + options.battles; index++) {
    const bot: FuzzBot = index % 2 === 0 ? 'random' : 'greedy';
    let encoded: string | undefined;
    let runtime: BattleRuntime | undefined;
    try {
      const { puzzle } = generateSummit(
        content,
        challengeId,
        practiceSeed(challengeId, `fuzz-${index}`),
      );
      encoded = encodeSummit(puzzle);
      const { team, trainer, challenge } = puzzleContext(content, puzzle);
      const generation = getRuleset(challenge.ruleset).generation;
      const setup = battleSetup(puzzle, index % team.length, content);
      runtime = new BattleRuntime(setup);
      const translator = createTranslator({
        trainerName: trainer.name,
        onUnknown: (kind) => {
          report.unknownKinds[kind] = (report.unknownKinds[kind] ?? 0) + 1;
        },
      });
      const initial = runtime.initial();
      const log = [...initial.protocol];
      translator.translate(initial.protocol);
      let state = initial.state;
      const rng = makeRng(`fuzz-bot-${index}`);
      let actions = 0;
      while (state.outcome === 'playing') {
        if (actions++ > 3 * TURN_CAP) throw new Error('battle did not end');
        const action =
          bot === 'random'
            ? randomBot(state, rng)
            : greedyBot(state, rng, team, trainer.team, generation);
        const result = runtime.choose(action);
        log.push(...result.protocol);
        translator.translate(result.protocol);
        const problem = checkSnapshot(result.state);
        if (problem) throw new Error(problem);
        state = result.state;
      }
      const results = log.filter((l) => l.startsWith('|win|') || l === '|tie');
      if (results.length !== 1) throw new Error(`expected one result line, saw ${results.length}`);
      if (state.turn > TURN_CAP) throw new Error(`turn ${state.turn} is past the cap`);
      const expected =
        results[0] === '|tie' ? 'tie' : results[0] === '|win|Player' ? 'won' : 'lost';
      if (expected !== state.outcome)
        throw new Error(`outcome ${state.outcome} but log says ${expected}`);
      report.outcomes[state.outcome as 'won' | 'lost' | 'tie']++;
      report.turns.total += state.turn;
      report.turns.max = Math.max(report.turns.max, state.turn);
      report.actions += actions;
    } catch (error) {
      report.failures.push({
        index,
        bot,
        ...(encoded ? { encoded } : {}),
        error: (error as Error).message,
      });
    } finally {
      runtime?.destroy();
      report.battles++;
    }
  }
  return report;
}
