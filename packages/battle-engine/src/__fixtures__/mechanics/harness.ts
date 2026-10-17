/**
 * Mechanics fixture harness (test-only). A definition is a tiny scripted
 * battle plus the protocol it must produce. Because accuracy, crits and
 * secondary effects are random, the generator searches deterministic seed
 * candidates for one where the mechanic shows up, then pins that seed in
 * goldens.json; the test replays the pinned seed and checks every recorded
 * line and the full log hash.
 */
import { makeRng } from '@encore/engine-core';
import { logHash } from '../../hash.js';
import { BattleRuntime } from '../../runtime.js';
import { showdownSeedFrom } from '../../seed.js';
import type { Action, BattleSet, BattleSetup, Snapshot, Weather } from '../../types.js';

export interface FixtureSides {
  p1: BattleSet[];
  p2: BattleSet[];
  options?: { startingWeather?: Weather };
}

export interface FixtureRun {
  /** Protocol per step: [0] is the initial log, [n] the log of action n. */
  steps: string[][];
  /** Every line in order. */
  log: string[];
  /** Snapshot after each action. */
  snapshots: Snapshot[];
}

export interface MechanicsDefinition {
  id: string;
  /** Simulator ruleset (default gen3, the launch ruleset). */
  ruleset?: 'gen1' | 'gen2' | 'gen3' | 'gen4' | 'gen5' | 'gen6' | 'gen7' | 'gen8' | 'gen9';
  /** mechanics-coverage keys this fixture proves, e.g. `ability:levitate`. */
  covers: string[];
  note: string;
  sides: FixtureSides;
  actions: Action[];
  /** Patterns that must match lines of the log, in this order. */
  expect: RegExp[];
  /** Patterns no line may match. */
  absent?: RegExp[];
  /** Same seed, different sides (for example without the ability). */
  variant?: FixtureSides;
  /** Extra assertion; returns an error message or null. */
  check?: (main: FixtureRun, variant?: FixtureRun) => string | null;
}

export interface MechanicsGolden {
  seed: [number, number, number, number];
  aiSeed: string;
  covers: string[];
  matched: string[];
  logHash: number;
  variantHash?: number;
  steps: string[][];
}

export function setupFor(
  sides: FixtureSides,
  seed: [number, number, number, number],
  aiSeed: string,
  ruleset: MechanicsDefinition['ruleset'] = 'gen3',
): BattleSetup {
  return {
    format: `${ruleset}customgame`,
    seed,
    p1: { name: 'Player', team: sides.p1, lead: 0 },
    p2: { name: 'Opponent', team: sides.p2, lead: 0, ai: { profile: 'random', seed: aiSeed } },
    ...(sides.options ? { options: sides.options } : {}),
  };
}

/** Run the actions; throws if an action is illegal (the seed is then rejected). */
export function runFixture(setup: BattleSetup, actions: readonly Action[]): FixtureRun {
  const runtime = new BattleRuntime(setup);
  try {
    const steps = [runtime.initial().protocol];
    const snapshots: Snapshot[] = [];
    for (const action of actions) {
      if (runtime.state().outcome !== 'playing') break;
      const result = runtime.choose(action);
      steps.push(result.protocol);
      snapshots.push(result.state);
    }
    return { steps, log: steps.flat(), snapshots };
  } finally {
    runtime.destroy();
  }
}

/** Lines matched by the patterns in order, or null if any pattern is not found. */
export function matchInOrder(log: readonly string[], patterns: readonly RegExp[]): string[] | null {
  const matched: string[] = [];
  let from = 0;
  for (const pattern of patterns) {
    const index = log.findIndex((line, i) => i >= from && pattern.test(line));
    if (index === -1) return null;
    matched.push(log[index]!);
    from = index + 1;
  }
  return matched;
}

export function verify(
  definition: MechanicsDefinition,
  main: FixtureRun,
  variant?: FixtureRun,
): { matched: string[] } | { error: string } {
  const matched = matchInOrder(main.log, definition.expect);
  if (!matched) return { error: 'expected lines not found in order' };
  const forbidden = definition.absent?.flatMap((p) => main.log.filter((line) => p.test(line)));
  if (forbidden?.length) return { error: `forbidden line: ${forbidden[0]}` };
  const problem = definition.check?.(main, variant);
  if (problem) return { error: problem };
  return { matched };
}

function candidate(
  id: string,
  attempt: number,
): { seed: [number, number, number, number]; ai: string } {
  const rng = makeRng(`mechanics:${id}:${attempt}`);
  const seed = showdownSeedFrom(rng.fork('battle'));
  return { seed, ai: showdownSeedFrom(rng.fork('ai')).join(':') };
}

/** Search seed candidates until the definition holds. */
export function searchGolden(definition: MechanicsDefinition, attempts = 600): MechanicsGolden {
  let lastError = '';
  let lastLog: string[] = [];
  for (let attempt = 0; attempt < attempts; attempt++) {
    const { seed, ai } = candidate(definition.id, attempt);
    try {
      const main = runFixture(
        setupFor(definition.sides, seed, ai, definition.ruleset),
        definition.actions,
      );
      const variant = definition.variant
        ? runFixture(setupFor(definition.variant, seed, ai, definition.ruleset), definition.actions)
        : undefined;
      const result = verify(definition, main, variant);
      if ('error' in result) {
        lastError = result.error;
        lastLog = main.log;
        continue;
      }
      return {
        seed,
        aiSeed: ai,
        covers: definition.covers,
        matched: result.matched,
        logHash: logHash(main.log),
        ...(variant ? { variantHash: logHash(variant.log) } : {}),
        steps: main.steps,
      };
    } catch (error) {
      lastError = (error as Error).message;
    }
  }
  throw new Error(
    `No seed found for mechanics fixture "${definition.id}" (${lastError}). Last log:\n${lastLog.join('\n')}`,
  );
}

// ---------------------------------------------------------------------------
// Helpers for checks

const IDENT = /^(p[12])a: (.+)$/;

/** HP changes per Pokémon, tracked through switch, drag, -damage and -heal lines. */
export function hpEvents(
  log: readonly string[],
): Array<{ who: string; kind: 'damage' | 'heal'; amount: number; from: string; status: string }> {
  const hp = new Map<string, number>();
  const events: Array<{
    who: string;
    kind: 'damage' | 'heal';
    amount: number;
    from: string;
    status: string;
  }> = [];
  for (const line of log) {
    const parts = line.split('|');
    const command = parts[1];
    if (command === 'switch' || command === 'drag') {
      const who = parts[2]!;
      hp.set(who, Number(parts[4]!.split('/')[0]));
    } else if (command === '-damage' || command === '-heal') {
      const who = parts[2]!;
      if (!IDENT.test(who)) continue;
      const [value, status = ''] = parts[3]!.split(' ');
      const now = Number(value!.split('/')[0]);
      const before = hp.get(who) ?? now;
      hp.set(who, now);
      const from =
        parts
          .slice(4)
          .find((p) => p.startsWith('[from]'))
          ?.slice(7) ?? '';
      events.push({
        who,
        kind: command === '-damage' ? 'damage' : 'heal',
        amount: Math.abs(before - now),
        from,
        status,
      });
    }
  }
  return events;
}

/** Direct-hit damage (no `[from]`) dealt to a Pokémon, in order. */
export function hits(run: FixtureRun, who: string): number[] {
  return hpEvents(run.log)
    .filter((e) => e.who === who && e.kind === 'damage' && !e.from)
    .map((e) => e.amount);
}

export function heals(run: FixtureRun, who: string, from?: string): number[] {
  return hpEvents(run.log)
    .filter((e) => e.who === who && e.kind === 'heal' && (from === undefined || e.from === from))
    .map((e) => e.amount);
}

/** Actors of `|move|` lines in one step. */
export function moveOrder(run: FixtureRun, step: number): string[] {
  return (run.steps[step] ?? [])
    .filter((line) => line.startsWith('|move|'))
    .map((line) => line.split('|')[2]!);
}

export function ratio(a: number | undefined, b: number | undefined): number {
  return a === undefined || b === undefined || b === 0 ? NaN : a / b;
}
