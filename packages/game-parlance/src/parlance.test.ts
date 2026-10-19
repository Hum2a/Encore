import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { dailySeed, practiceSeed } from '@encore/engine-core';
import {
  PARLANCE_NODES,
  ISOLATE_HINT,
  LANGUAGES,
  PARLANCE_BAND_COUNTS,
  getLanguage,
  getParlanceNode,
  nodeLineage,
  resolveLanguageName,
  searchLanguages,
  compareLanguages,
  revealedLineage,
  visibleTree,
  parseParlanceCatalogueToken,
  initPlay,
  applyMove,
  nextHint,
  validateSavedPlay,
  encode,
  decode,
  parlanceGameModule,
  layoutParlanceTree,
  parlanceShareText,
  type ParlancePuzzle,
} from './index.js';
const language = (code: string) => resolveLanguageName(code)!;
const puzzle = (code = 'eng'): ParlancePuzzle => ({
  version: 1,
  contentVersion: 1,
  targetId: language(code).id,
  difficulty: language(code).difficulty,
  maxGuesses: 20,
});
const guess = (state: ReturnType<typeof initPlay>, code: string) =>
  applyMove(state, { type: 'guess', languageId: language(code).id }).state;
describe('Parlance published edition', () => {
  it('freezes the classification, target order, aliases and bands', () => {
    expect(LANGUAGES).toHaveLength(238);
    expect(createHash('sha256').update(JSON.stringify(PARLANCE_NODES)).digest('hex')).toBe(
      '75acb1ed3a4ba7511cafd16d4e0a1547f9fc687eff4fcc5436cf04166c01d76a',
    );
    expect(new Set(PARLANCE_NODES.map((n) => n.id)).size).toBe(PARLANCE_NODES.length);
    for (const node of PARLANCE_NODES) {
      expect(Object.isFrozen(node)).toBe(true);
      expect(nodeLineage(node.id)[0]).toBe('world-languages');
      if (node.parentId) expect(getParlanceNode(node.parentId).kind).toBe('group');
    }
    expect(
      PARLANCE_BAND_COUNTS.easy + PARLANCE_BAND_COUNTS.medium + PARLANCE_BAND_COUNTS.hard,
    ).toBe(238);
  });
  it('uses documented family descent rather than scripts or geography', () => {
    const shared = (a: string, b: string) =>
      getParlanceNode(compareLanguages(language(a).id, language(b).id).sharedNodeId).name;
    expect(shared('eng', 'deu')).toBe('West Germanic');
    expect(shared('eng', 'hin')).toBe('Classical Indo-European');
    expect(shared('spa', 'por')).not.toBe('World languages');
    expect(shared('tur', 'jpn')).toBe('World languages');
    expect(shared('jpn', 'kor')).toBe('World languages');
    expect(shared('hin', 'tam')).toBe('World languages');
    expect(shared('arb', 'pes')).toBe('World languages');
    expect(shared('cmn', 'yue')).not.toBe('World languages');
  });
  it('keeps isolates independent and distinguishes families from the navigation root', () => {
    const basque = language('eus');
    expect(basque.isolate).toBe(true);
    expect(basque.lineage).toEqual(['world-languages', basque.id]);
    expect(compareLanguages(basque.id, language('spa').id).sharedNodeId).toBe('world-languages');
    const initial = initPlay(puzzle('eus'));
    expect(nextHint(initial)).toBe(ISOLATE_HINT);
    const hinted = applyMove(initial, { type: 'hint' }).state;
    expect(hinted.hints).toEqual([ISOLATE_HINT]);
    expect(nextHint(hinted)).toBeNull();
    expect(validateSavedPlay(initial.puzzle, hinted)).toBe(true);
    expect(visibleTree(hinted).map((n) => n.id)).toEqual(['world-languages']);
    expect(
      validateSavedPlay(puzzle('eng'), { ...initPlay(puzzle('eng')), hints: [ISOLATE_HINT] }),
    ).toBe(false);
  });
  it('searches English, accents, autonyms and ISO codes without collapsing scripts', () => {
    for (const [query, code] of [
      ['Français', 'fra'],
      ['日本語', 'jpn'],
      ['العربية', 'arb'],
      ['हिन्दी', 'hin'],
      ['Māori', 'mri'],
      ['francais', 'fra'],
      ['Euskara', 'eus'],
      ['Cantonese', 'yue'],
      ['eng', 'eng'],
    ])
      expect(resolveLanguageName(query)?.id).toBe(language(code!).id);
    expect(searchLanguages('日')[0]?.id).toBe(language('jpn').id);
    expect(resolveLanguageName('Chinese')).toBeNull();
    expect(resolveLanguageName('not a language')).toBeNull();
    expect(searchLanguages('')).toEqual([]);
    expect(searchLanguages('English', 0)).toEqual([]);
    expect(searchLanguages('English', NaN)).toEqual([]);
  });
  it('generates deterministically in every band and round-trips its frozen encoding', () => {
    for (const difficulty of ['easy', 'medium', 'hard'] as const) {
      for (let day = 1; day <= 30; day++) {
        const opts = {
          seed: dailySeed('parlance', '2026-10-' + String(day).padStart(2, '0'), difficulty),
          difficulty,
        };
        const a = parlanceGameModule.generate(opts),
          b = parlanceGameModule.generate(opts);
        expect(encode(a.puzzle)).toBe(encode(b.puzzle));
        expect(decode(encode(a.puzzle))).toEqual(a.puzzle);
        expect(getLanguage(a.puzzle.targetId).difficulty).toBe(difficulty);
        expect(parlanceGameModule.solve(a.puzzle, 2)).toHaveLength(1);
        expect(parlanceGameModule.isUnique(a.puzzle)).toBe(true);
      }
    }
    expect(() => decode('P2|1|easy|20|' + language('eng').id)).toThrow();
    expect(() => decode('P1|1|hard|20|' + language('eng').id)).toThrow();
    expect(() => decode('S1|1|easy|20|' + language('eng').id)).toThrow();
  });
  it('has one curated replay per language, validates bounds and keeps sequential ids', () => {
    const seen = new Set<string>();
    let id = 1;
    for (const difficulty of ['easy', 'medium', 'hard'] as const) {
      const pool = LANGUAGES.filter((l) => l.difficulty === difficulty);
      for (let index = 0; index < pool.length; index++) {
        const token = 'parlance-cat-v1-' + difficulty + '-' + String(index).padStart(4, '0');
        expect(parseParlanceCatalogueToken(token)?.puzzleId).toBe(id++);
        const p = parlanceGameModule.generate({
          seed: practiceSeed('parlance', token),
          difficulty,
        }).puzzle;
        expect(p.targetId).toBe(pool[index]!.id);
        seen.add(p.targetId);
      }
    }
    expect(seen.size).toBe(238);
    expect(parseParlanceCatalogueToken('parlance-cat-v1-easy-9999')).toBeNull();
    expect(() =>
      parlanceGameModule.generate({
        seed: 'parlance:practice:parlance-cat-v1-hard-0000',
        difficulty: 'easy',
      }),
    ).toThrow();
  });
  it('rejects unknown and repeated guesses, records hints, and locks terminal rounds', () => {
    let state = initPlay(puzzle());
    expect(applyMove(state, { type: 'guess', languageId: 'missing' }).valid).toBe(false);
    state = guess(state, 'spa');
    expect(applyMove(state, { type: 'guess', languageId: language('spa').id }).reason).toBe(
      'duplicate',
    );
    const h = nextHint(state)!;
    state = applyMove(state, { type: 'hint' }).state;
    expect(state.hints).toEqual([h]);
    expect(state.guesses).toHaveLength(1);
    state = guess(state, 'eng');
    expect(state.status).toBe('won');
    expect(applyMove(state, { type: 'give-up' }).valid).toBe(false);
    expect(applyMove(state, { type: 'guess', languageId: language('deu').id }).valid).toBe(false);
    expect(validateSavedPlay(state.puzzle, state)).toBe(true);
  });
  it('loses on guess twenty or explicit give-up', () => {
    let state = initPlay(puzzle());
    for (const l of LANGUAGES.filter((l) => l.id !== state.puzzle.targetId).slice(0, 20))
      state = applyMove(state, { type: 'guess', languageId: l.id }).state;
    expect(state.status).toBe('lost');
    expect(state.gaveUp).toBe(false);
    expect(validateSavedPlay(state.puzzle, state)).toBe(true);
    expect(applyMove(initPlay(puzzle()), { type: 'give-up' }).state.gaveUp).toBe(true);
  });
  it('rebuilds saved feedback and rejects forged states and impossible hints', () => {
    let state = guess(initPlay(puzzle()), 'spa');
    state = applyMove(state, { type: 'hint' }).state;
    state = guess(state, 'deu');
    expect(validateSavedPlay(state.puzzle, JSON.parse(JSON.stringify(state)))).toBe(true);
    expect(validateSavedPlay(state.puzzle, { ...state, status: 'won' })).toBe(false);
    expect(validateSavedPlay(state.puzzle, { ...state, hints: [state.puzzle.targetId] })).toBe(
      false,
    );
    expect(
      validateSavedPlay(state.puzzle, {
        ...state,
        guesses: state.guesses.map((g) => ({ ...g, sharedNodeId: 'world-languages' })),
      }),
    ).toBe(false);
    expect(validateSavedPlay(puzzle('spa'), state)).toBe(false);
  });
  it('shows complete guessed branches and never leaks an unrevealed answer path', () => {
    let state = initPlay(puzzle());
    expect(visibleTree(state).map((n) => n.id)).toEqual(['world-languages']);
    state = guess(state, 'jpn');
    state = guess(state, 'spa');
    const tree = layoutParlanceTree(state),
      ids = tree.nodes.map((n) => n.id);
    expect(ids).not.toContain(language('eng').id);
    for (const code of ['jpn', 'spa'])
      for (const id of language(code).lineage) expect(ids).toContain(id);
    expect(revealedLineage(state).at(-1)).toBe('clas1257');
    const mystery = tree.nodes.find((n) => n.mystery)!;
    expect(mystery.parentId).toBe('clas1257');
    expect(tree.connectors.some((e) => e.type === 'diverged')).toBe(true);
    expect(tree).toEqual(layoutParlanceTree(state));
    const ended = applyMove(state, { type: 'give-up' }).state;
    expect(
      layoutParlanceTree(ended).nodes.some((n) => n.target && n.id === language('eng').id),
    ).toBe(true);
  });
  it('keeps tree cards separated even after a wide mix of guesses', () => {
    let state = initPlay(puzzle());
    for (const l of LANGUAGES.slice(1, 20))
      state = applyMove(state, { type: 'guess', languageId: l.id }).state;
    const layout = layoutParlanceTree(state);
    for (const a of layout.nodes)
      for (const b of layout.nodes)
        if (a.id !== b.id && a.y === b.y)
          expect(a.x + a.width <= b.x || b.x + b.width <= a.x).toBe(true);
  });
  it('shares a spoiler-free branch ladder', () => {
    const state = guess(guess(initPlay(puzzle()), 'spa'), 'eng');
    const text = parlanceShareText(state, '2026-10-18');
    expect(text).toContain('Encore Parlance');
    expect(text).toContain('2/20');
    expect(text).not.toContain('English');
    expect(text).not.toContain('Spanish');
  });
});
