#!/usr/bin/env node
/**
 * Records the UI states for the Summit fixtures gallery (/summit/dev/fixtures)
 * from real seeded battles: launch content, the real engine, a random-legal
 * player. Each fixture keeps the puzzle, the snapshot before and after one
 * step, and that step's protocol, so the gallery renders exactly what a
 * battle would show without running one. A few states that launch content
 * cannot produce on demand are marked `synthetic` (an edit of a recorded one).
 *
 *   npm run summit:ui-fixtures
 */
import { writeFileSync } from 'node:fs';
import { BattleRuntime } from '@encore/battle-engine/runtime';
import { makeRng, practiceSeed } from '@encore/engine-core';
import { battleSetup, encodeSummit, generateSummit, summitContent } from '@encore/game-summit';
import { fromRoot } from './lib/paths.mjs';

const OUT = fromRoot('apps/web/src/games/summit/dev/ui-fixtures.json');
const MAX_BATTLES = 4000;

/** id -> { label, test(step) }. First matching step wins. */
const WANT = {
  'battle-start': { label: 'Battle start', initial: true },
  'status-par': { label: 'Paralysed', test: (s) => hasStatus(s.after, 'par') },
  'status-slp': { label: 'Asleep', test: (s) => hasStatus(s.after, 'slp') },
  'status-frz': { label: 'Frozen', test: (s) => hasStatus(s.after, 'frz') },
  'status-brn': { label: 'Burned', test: (s) => hasStatus(s.after, 'brn') },
  'status-psn': { label: 'Poisoned', test: (s) => hasStatus(s.after, 'psn') },
  'status-tox': { label: 'Badly poisoned', test: (s) => hasStatus(s.after, 'tox') },
  crit: { label: 'Critical hit', test: (s) => s.protocol.some((l) => l.startsWith('|-crit|')) },
  'super-effective': {
    label: 'Super effective',
    test: (s) => s.protocol.some((l) => l.startsWith('|-supereffective|')),
  },
  immune: { label: 'Immune', test: (s) => s.protocol.some((l) => l.startsWith('|-immune|')) },
  'weather-sand': {
    label: 'Sandstorm',
    test: (s) => s.protocol.some((l) => l.startsWith('|-weather|Sandstorm')),
  },
  'weather-rain': {
    label: 'Rain',
    test: (s) => s.protocol.some((l) => l === '|-weather|RainDance'),
  },
  'forced-switch': { label: 'Forced switch', test: (s) => s.after.needSwitch },
  won: { label: 'Won', test: (s) => s.after.outcome === 'won' },
  lost: { label: 'Lost', test: (s) => s.after.outcome === 'lost' },
  draw: { label: 'Draw', test: (s) => s.after.outcome === 'tie' },
};

function hasStatus(state, status) {
  return state.p[state.pa]?.status === status || state.r[state.ra]?.status === status;
}

function pick(state, rng) {
  const moves = state.moves.map((m, idx) => ({ m, idx })).filter((x) => !x.m.disabled);
  if (state.needSwitch || moves.length === 0)
    return { type: 'switch', idx: rng.pick(state.switches) };
  if (state.canSwitch && rng.next() < 0.08)
    return { type: 'switch', idx: rng.pick(state.switches) };
  return { type: 'move', idx: rng.pick(moves).idx };
}

const found = new Map();
let leadPuzzle = null;
for (let i = 0; i < MAX_BATTLES && found.size < Object.keys(WANT).length; i++) {
  const { puzzle } = generateSummit(summitContent, 'summit', practiceSeed('summit', `ui-${i}`));
  leadPuzzle ??= puzzle;
  const lead = i % 6;
  const runtime = new BattleRuntime(battleSetup(puzzle, lead));
  const rng = makeRng(`ui-bot-${i}`);
  const base = { encoded: encodeSummit(puzzle), lead, battle: i };
  try {
    const initial = runtime.initial();
    if (!found.has('battle-start')) {
      found.set('battle-start', {
        ...base,
        step: 0,
        before: null,
        after: initial.state,
        protocol: initial.protocol,
      });
    }
    let state = initial.state;
    for (let step = 1; state.outcome === 'playing' && step < 600; step++) {
      const result = runtime.choose(pick(state, rng));
      const record = {
        ...base,
        step,
        before: state,
        after: result.state,
        protocol: result.protocol,
      };
      for (const [id, want] of Object.entries(WANT)) {
        if (!want.initial && !found.has(id) && want.test(record)) found.set(id, record);
      }
      state = result.state;
    }
  } finally {
    runtime.destroy();
  }
}

const missing = Object.keys(WANT).filter((id) => !found.has(id));
if (missing.length) {
  console.error(`Not found in ${MAX_BATTLES} battles: ${missing.join(', ')}`);
  process.exit(1);
}

const fixtures = [
  {
    id: 'lead-pick',
    label: 'Lead pick',
    phase: 'lead',
    encoded: encodeSummit(leadPuzzle),
    lead: 0,
  },
  ...Object.entries(WANT).map(([id, want]) => {
    const r = found.get(id);
    const over = ['won', 'lost', 'draw'].includes(id);
    return { id, label: want.label, phase: over ? 'over' : 'battle', ...r };
  }),
];

// Synthetic edits of recorded states (marked as such in the gallery).
const start = found.get('battle-start');
const struggle = structuredClone(start);
struggle.after.moves = [
  {
    id: 'struggle',
    name: 'Struggle',
    pp: 1,
    maxpp: 1,
    disabled: false,
    type: '???',
    category: 'Physical',
    power: 50,
    accuracy: true,
  },
];
fixtures.push({
  id: 'struggle',
  label: 'Struggle only',
  phase: 'battle',
  synthetic: 'moves replaced with Struggle',
  ...struggle,
});
const longNames = structuredClone(start);
for (const sideKey of ['p', 'r']) {
  for (const mon of longNames.after[sideKey])
    mon.name = `${mon.species}theverylongname`.slice(0, 18);
}
fixtures.push({
  id: 'long-names',
  label: 'Long names',
  phase: 'battle',
  synthetic: '18-character nicknames',
  ...longNames,
});
const midBattle = found.get('super-effective');
fixtures.push({
  id: 'void',
  label: 'Voided',
  phase: 'over',
  outcome: 'void',
  synthetic: 'voided after a replay mismatch',
  ...midBattle,
});
fixtures.push({ id: 'all-types', label: 'All 18 types', phase: 'types' });

writeFileSync(OUT, `${JSON.stringify({ version: 1, fixtures }, null, 2)}\n`);
console.log(`summit:ui-fixtures - wrote ${fixtures.length} fixtures to ${OUT}`);
