import { describe, expect, it } from 'vitest';
import { craftRecord } from './__fixtures__/records.js';
import {
  isPrefix,
  mergeJournals,
  toJournal,
  validateJournalShape,
  type SummitJournal,
} from './journal.js';
import { summitGameModule } from './summit-module.js';
import { MAX_JOURNAL_ACTIONS } from './types.js';

const { puzzle } = summitGameModule.generate({ seed: 'journal-test', difficulty: 'medium' });
const encoded = summitGameModule.encode(puzzle);

/** Journal with `n` move actions (action idx and hash derived from `variant`). */
function journal(n: number, overrides: Partial<SummitJournal> = {}, variant = 0): SummitJournal {
  return {
    v: 1,
    puzzle: encoded,
    lead: 0,
    started: n > 0,
    actions: Array.from({ length: n }, (_, i) => ({
      type: 'move' as const,
      idx: (i + variant) % 4,
    })),
    hashes: Array.from({ length: n }, (_, i) => (i + 1) * 100 + variant),
    outcome: null,
    forfeited: false,
    ...overrides,
  };
}

describe('toJournal', () => {
  it('keeps the encoded puzzle, lead, actions and hashes only', () => {
    let state = summitGameModule.init(puzzle);
    state = summitGameModule.applyMove(state, { type: 'lead', idx: 2 }).state;
    state = summitGameModule.applyMove(state, { type: 'start' }).state;
    state = summitGameModule.applyMove(state, {
      type: 'turn',
      record: craftRecord({ turn: 1, action: { type: 'switch', idx: 4 }, logHash: 77 }),
    }).state;
    state = summitGameModule.applyMove(state, { type: 'forfeit' }).state;
    expect(toJournal(state)).toEqual({
      v: 1,
      puzzle: encoded,
      lead: 2,
      started: true,
      actions: [{ type: 'switch', idx: 4 }],
      hashes: [77],
      outcome: 'lost',
      forfeited: true,
    });
    expect(validateJournalShape(toJournal(state)).ok).toBe(true);
  });
});

describe('validateJournalShape', () => {
  it.each([
    ['not an object', null, 'journal is not an object'],
    ['an unknown field', { ...journal(1), snapshot: {} }, 'unexpected field "snapshot"'],
    ['another version', { ...journal(1), v: 2 }, 'unsupported journal version'],
    ['a bad lead', journal(1, { lead: 6 }), 'bad lead'],
    ['mismatched hashes', journal(2, { hashes: [1] }), 'actions and hashes differ in length'],
    ['a bad action', journal(1, { actions: [{ type: 'move', idx: 4 }] }), 'bad action'],
    ['a forfeit action', journal(1, { actions: [{ type: 'forfeit' }] }), 'bad action'],
    ['a negative hash', journal(1, { hashes: [-1] }), 'bad hash'],
    ['actions before start', journal(1, { started: false }), 'actions before the battle started'],
    ['a bad outcome', journal(1, { outcome: 'tie' as never }), 'bad outcome'],
    [
      'a winning forfeit',
      journal(1, { outcome: 'won', forfeited: true }),
      'a forfeit must be a loss',
    ],
    ['a stray void reason', journal(1, { voidReason: 'x' }), 'bad void reason'],
    [
      'too many actions',
      journal(MAX_JOURNAL_ACTIONS + 1),
      `more than ${MAX_JOURNAL_ACTIONS} actions`,
    ],
  ])('rejects %s', (_label, value, error) => {
    expect(validateJournalShape(value)).toEqual({ ok: false, error });
  });

  it('accepts the 10k cap exactly', () => {
    expect(validateJournalShape(journal(MAX_JOURNAL_ACTIONS)).ok).toBe(true);
  });
});

describe('isPrefix', () => {
  it('follows actions, hashes, lead and the started flag', () => {
    expect(isPrefix(journal(3), journal(5))).toBe(true);
    expect(isPrefix(journal(5), journal(3))).toBe(false);
    expect(isPrefix(journal(3), journal(5, {}, 1))).toBe(false);
    expect(isPrefix(journal(3, { lead: 1 }), journal(5))).toBe(false);
    expect(isPrefix(journal(0, { lead: 4 }), journal(5))).toBe(true);
    expect(isPrefix(journal(3), journal(3, { puzzle: `${encoded}x` }))).toBe(false);
    expect(isPrefix(journal(3, { outcome: 'won' }), journal(5))).toBe(false);
    expect(isPrefix(journal(3), journal(3, { outcome: 'lost', forfeited: true }))).toBe(true);
  });
});

describe('mergeJournals (section 11 matrix)', () => {
  const merge = (local: SummitJournal | null, server: SummitJournal | null) => {
    const result = mergeJournals(local, server);
    return result && { source: result.source, voidLocal: result.voidLocal, reason: result.reason };
  };
  const done = (n: number, extra: Partial<SummitJournal> = {}, variant = 0) =>
    journal(n, { outcome: 'won', ...extra }, variant);

  it.each([
    ['nothing anywhere', null, null, null],
    ['local only', journal(3), null, { source: 'local', voidLocal: false, reason: 'only-local' }],
    [
      'server only',
      null,
      journal(3),
      { source: 'server', voidLocal: false, reason: 'only-server' },
    ],
    [
      'identical',
      journal(3),
      journal(3),
      { source: 'server', voidLocal: false, reason: 'identical' },
    ],
    [
      'server extends local',
      journal(3),
      journal(5),
      { source: 'server', voidLocal: false, reason: 'extension' },
    ],
    [
      'local extends server',
      journal(5),
      journal(3),
      { source: 'local', voidLocal: false, reason: 'extension' },
    ],
    [
      'local not started, server started',
      journal(0, { lead: 3 }),
      journal(2),
      { source: 'server', voidLocal: false, reason: 'extension' },
    ],
    [
      'local completed, server in-progress prefix',
      done(8),
      journal(4),
      { source: 'local', voidLocal: false, reason: 'completed' },
    ],
    [
      'server completed, local in-progress prefix',
      journal(4),
      done(8),
      { source: 'server', voidLocal: false, reason: 'completed' },
    ],
    [
      'local forfeited on the same actions the server has in progress',
      journal(4, { outcome: 'lost', forfeited: true }),
      journal(4),
      { source: 'local', voidLocal: false, reason: 'completed' },
    ],
    [
      'divergent actions (two devices)',
      journal(4),
      journal(4, {}, 1),
      { source: 'server', voidLocal: true, reason: 'divergent' },
    ],
    [
      'divergent leads',
      journal(4, { lead: 2 }),
      journal(4),
      { source: 'server', voidLocal: true, reason: 'divergent' },
    ],
    [
      'local completed but divergent from the server',
      done(8, {}, 1),
      journal(4),
      { source: 'server', voidLocal: true, reason: 'divergent' },
    ],
    [
      'both completed differently',
      journal(4, { outcome: 'lost', forfeited: true }),
      done(8),
      { source: 'server', voidLocal: true, reason: 'divergent' },
    ],
    [
      'different puzzles',
      journal(4),
      journal(4, { puzzle: `${encoded}x` }),
      { source: 'server', voidLocal: true, reason: 'divergent' },
    ],
  ])('%s', (_label, local, server, expected) => {
    expect(merge(local, server)).toEqual(expected);
  });
});
