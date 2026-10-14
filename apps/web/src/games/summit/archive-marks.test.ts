import { describe, expect, it } from 'vitest';
import { monthGrid, shiftMonth, summitArchiveMarks } from './archive-marks.js';

const save = (phase: string, outcome: string | null = null, forfeited = false) => ({
  puzzle: {},
  playState: { phase, outcome, forfeited },
  difficulty: 'medium',
  elapsedMs: 0,
});

describe('summitArchiveMarks', () => {
  it('marks results, unfinished battles and voids per day', () => {
    const marks = summitArchiveMarks('summit', [
      { key: 'summit:daily:2026-11-01:medium', value: save('over', 'won') },
      { key: 'summit:daily:2026-11-02:medium', value: save('battle') },
      { key: 'summit:archive:2026-11-03', value: save('over', 'lost', true) },
      { key: 'summit:daily:2026-11-04:medium', value: save('over', 'void') },
      { key: 'summit:daily:2026-11-05:medium', value: save('lead') },
      { key: 'summit:practice', value: save('over', 'won') },
      { key: 'summit-other:daily:2026-11-01:medium', value: save('over', 'lost') },
      { key: 'stitch:archive:2026-11-01', value: save('over', 'won') },
    ]);
    expect(Object.fromEntries(marks)).toEqual({
      '2026-11-01': { status: 'won', official: true, forfeited: false },
      '2026-11-02': { status: 'unfinished', official: true, forfeited: false },
      '2026-11-03': { status: 'lost', official: false, forfeited: true },
      '2026-11-04': { status: 'void', official: true, forfeited: false },
    });
  });

  it('prefers the official daily over an archive replay of the same day', () => {
    const rows = [
      { key: 'summit:daily:2026-11-01:medium', value: save('over', 'lost') },
      { key: 'summit:archive:2026-11-01', value: save('over', 'won') },
    ];
    for (const order of [rows, [...rows].reverse()]) {
      expect(summitArchiveMarks('summit', order).get('2026-11-01')).toMatchObject({
        status: 'lost',
        official: true,
      });
    }
  });
});

describe('monthGrid', () => {
  it('lays out Monday-first weeks', () => {
    const weeks = monthGrid('2026-11');
    // 1 November 2026 is a Sunday.
    expect(weeks[0]).toEqual([null, null, null, null, null, null, '2026-11-01']);
    expect(weeks.flat().filter(Boolean)).toHaveLength(30);
    expect(weeks.every((week) => week.length === 7)).toBe(true);
  });
});

describe('shiftMonth', () => {
  it('crosses year boundaries', () => {
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
  });
});
