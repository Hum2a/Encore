import { dailySeed } from '@encore/engine-core';
import { describe, expect, it } from 'vitest';
import { craftBattle } from './__fixtures__/records.js';
import { battleSetup } from './battle-setup.js';
import { battlePuzzle } from './draft.js';
import { encodeSummit } from './encode.js';
import { generateSummit, puzzleContext } from './generate.js';
import { isPrefix, toJournal, validateJournalShape } from './journal.js';
import { battlePayload } from './platform.js';
import { summitContent } from './registry/content.js';
import { decodeReplayLink, encodeReplayLink } from './replay-link.js';
import { createSummitModule } from './summit-module.js';
import type { SummitMove, SummitPlayState } from './types.js';
import { verifyBattleSubmission } from './verify.js';

const ID = 'summit-draft';
const DATE = '2026-11-03';
const mod = createSummitModule(ID);
const { puzzle } = generateSummit(summitContent, ID, dailySeed(ID, DATE, 'medium'), DATE);
const PICKS = [11, 0, 5, 7, 2, 9];
const run = (...moves: SummitMove[]) =>
  moves.reduce<SummitPlayState>((state, move) => {
    const next = mod.applyMove(state, move);
    if (!next.valid) throw new Error(next.reason);
    return next.state;
  }, mod.init(puzzle));

describe('draft days', () => {
  it('offers twelve distinct species and keeps six', () => {
    expect(puzzle.teamSetIds).toHaveLength(12);
    expect(mod.decode(mod.encode(puzzle))).toEqual(puzzle);
    const state = mod.init(puzzle);
    expect(state.draftPick).toBe(6);
    expect(mod.applyMove(state, { type: 'start' })).toMatchObject({
      valid: false,
      reason: 'draft-first',
    });
    expect(mod.applyMove(state, { type: 'lead', idx: 0 }).valid).toBe(false);
  });

  it('validates the picks, then fights with the drafted six in pick order', () => {
    const state = mod.init(puzzle);
    for (const bad of [
      [0, 1, 2],
      [0, 0, 1, 2, 3, 4],
      [0, 1, 2, 3, 4, 12],
    ]) {
      expect(mod.applyMove(state, { type: 'draft', picks: bad }).valid).toBe(false);
    }
    const drafted = run({ type: 'draft', picks: PICKS }, { type: 'lead', idx: 2 });
    const battle = battlePuzzle(drafted);
    expect(battle.teamSetIds).toEqual(PICKS.map((i) => puzzle.teamSetIds[i]));
    expect(puzzleContext(summitContent, battle).team).toHaveLength(6);
    expect(battleSetup(battle, drafted.lead).p1).toMatchObject({ lead: 2 });
    // The draft can change until the battle starts, then it is locked.
    const redrafted = mod.applyMove(drafted, { type: 'draft', picks: [0, 1, 2, 3, 4, 5] });
    expect(redrafted.valid).toBe(true);
    const started = run({ type: 'draft', picks: PICKS }, { type: 'start' });
    expect(mod.applyMove(started, { type: 'draft', picks: [0, 1, 2, 3, 4, 5] }).valid).toBe(false);
  });

  it('journals the draft and verifies it on the server', () => {
    let state = run({ type: 'draft', picks: PICKS }, { type: 'lead', idx: 1 }, { type: 'start' });
    for (const record of craftBattle({
      turn: 8,
      outcome: 'won',
      rFainted: [0, 1, 2, 3, 4, 5],
      pFainted: [0],
      pHp: 0.6,
    })) {
      state = mod.applyMove(state, { type: 'turn', record }).state;
    }
    const journal = toJournal(state);
    expect(journal.draft).toEqual(PICKS);
    expect(validateJournalShape(journal).ok).toBe(true);
    expect(isPrefix({ ...journal, actions: [], hashes: [], outcome: null }, journal)).toBe(true);
    expect(isPrefix({ ...journal, draft: [0, 1, 2, 3, 4, 5] }, journal)).toBe(false);

    const sub = battlePayload(state)!;
    const verify = (submission = sub) =>
      verifyBattleSubmission({ gameId: ID, mode: 'daily', date: DATE, submission });
    const ok = verify();
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.battle.teamSetIds).toEqual(PICKS.map((i) => puzzle.teamSetIds[i]));
      expect(ok.battle.leadSetId).toBe(puzzle.teamSetIds[PICKS[1]!]);
    }
    const noDraft: Partial<typeof sub.journal> = { ...sub.journal };
    delete noDraft.draft;
    expect(verify({ ...sub, journal: noDraft })).toMatchObject({ ok: false });
    expect(verify({ ...sub, journal: { ...sub.journal, draft: [0, 1, 2] } })).toMatchObject({
      ok: false,
    });
  });

  it('keeps the draft in replay links', () => {
    let state = run({ type: 'draft', picks: PICKS }, { type: 'start' });
    for (const record of craftBattle({ turn: 3, outcome: 'lost', pFainted: [0, 1, 2, 3, 4, 5] })) {
      state = mod.applyMove(state, { type: 'turn', record }).state;
    }
    const token = encodeReplayLink(state)!;
    const decoded = decodeReplayLink(token, ID);
    expect(decoded).toMatchObject({ ok: true, link: { drafted: PICKS, lead: 0 } });
    expect(encodeSummit(decoded.ok ? decoded.link.puzzle : puzzle)).toBe(encodeSummit(puzzle));
  });

  it('ordinary days reject a draft', () => {
    const daily = createSummitModule('summit');
    const state = daily.init(
      generateSummit(summitContent, 'summit', dailySeed('summit', DATE, 'medium'), DATE).puzzle,
    );
    expect(state.draftPick).toBeUndefined();
    expect(daily.applyMove(state, { type: 'draft', picks: [0] }).valid).toBe(false);
  });
});
