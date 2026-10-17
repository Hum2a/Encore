import { compareAnimals, type KinshipPlayState, type KinshipPuzzle } from '@encore/game-kinship';
import { describe, expect, it } from 'vitest';
import {
  animalClass,
  blendPar,
  coachMessage,
  commitLocalPar,
  displayedPar,
  formatParLine,
  kinshipPlayContext,
  ladderLine,
  practiceClasses,
  readRecentGroups,
  recentGroupNote,
  recordRecentGroup,
  rememberGuess,
  sameRankCopy,
  shareLadder,
  shortestMissedBranch,
  suggestByCommonName,
  wrongBranchId,
  type KeyValueStore,
} from './kinship-day.js';
import {
  formatSpeciesLabel,
  readKinshipNameStyle,
  writeKinshipNameStyle,
} from './kinship-name-pref.js';
import {
  buildKinshipTree,
  cameraForFrame,
  collapseDistantClades,
  focusKeepIds,
  type KinshipTreeNode,
} from './kinship-tree-layout.js';

const puzzle: KinshipPuzzle = {
  version: 1,
  taxonomyVersion: 1,
  targetId: '5219404',
  difficulty: 'easy',
  maxGuesses: 20,
};

function state(guessIds: string[], gaveUp = false): KinshipPlayState {
  return {
    puzzle,
    guesses: guessIds.map((id) => compareAnimals(id, puzzle.targetId)),
    hints: [],
    status: gaveUp ? 'lost' : 'playing',
    gaveUp,
  };
}

function memory(): KeyValueStore {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
  };
}

describe('kinship day helpers', () => {
  it('ranks common-name typeahead ahead of scientific-only hits', () => {
    const matches = suggestByCommonName('lion', 8);
    expect(matches[0]?.name).toBe('Lion');
    expect(suggestByCommonName('', 8)).toEqual([]);
  });

  it('lists practice classes already present in the data', () => {
    const labels = practiceClasses().map((entry) => entry.label);
    expect(labels).toContain('Mammal');
    expect(labels).toContain('Bird');
    expect(animalClass('5219404')?.label).toBe('Mammal');
    expect(animalClass('2289671')?.label).toBe('Cephalopod');
  });

  it('phrases distance in the existing rank language', () => {
    expect(sameRankCopy('order', false)).toBe('same order');
    expect(sameRankCopy('class', false)).toBe('same class');
    expect(sameRankCopy('genus', true)).toBe('same species');
  });

  it('names the shortest missed branch after give-up', () => {
    const missed = shortestMissedBranch(state(['2435270'], true));
    expect(missed).toEqual({ id: '2435194', name: 'Panthera', rank: 'genus' });
    expect(shortestMissedBranch(state(['5219404'], true))).toBeNull();
  });

  it('builds a rank ladder that hides species names until spoilers are on', () => {
    const rows = shareLadder(state(['5219416']));
    expect(rows[0]?.phrase).toBe('same genus');
    expect(ladderLine(rows[0]!, false)).toBe('1. same genus');
    expect(ladderLine(rows[0]!, false)).not.toContain('Tiger');
    expect(ladderLine(rows[0]!, true)).toContain('Tiger');
    expect(ladderLine(rows[0]!, true, 'scientific')).toContain('Panthera tigris');
  });

  it('remembers recent guesses in the provided session store', () => {
    const store = memory();
    const first = rememberGuess(
      { id: '5219416', name: 'Tiger', scientificName: 'Panthera tigris' },
      store,
    );
    const second = rememberGuess(
      { id: '2435270', name: 'Cheetah', scientificName: 'Acinonyx jubatus' },
      store,
    );
    expect(second.map((item) => item.id)).toEqual(['2435270', '5219416']);
    expect(first).toHaveLength(1);
  });

  it('notes a recent daily group without counting the same day', () => {
    const store = memory();
    recordRecentGroup({ date: '2026-10-02', groupId: '359', groupName: 'Mammal' }, store);
    expect(recentGroupNote('359', '2026-10-16', readRecentGroups(store))).toBe(
      'You played this group recently.',
    );
    expect(recentGroupNote('359', '2026-10-02', readRecentGroups(store))).toBeNull();
    expect(recentGroupNote('359', '2026-12-01', readRecentGroups(store))).toBeNull();
  });

  it('keeps a local par from blending twice for the same result', () => {
    const store = memory();
    expect(blendPar(6, 4)).toBe(5);
    expect(commitLocalPar('easy', 4, '5219404:4', store)).toBe(5);
    expect(commitLocalPar('easy', 4, '5219404:4', store)).toBe(5);
    expect(displayedPar('easy', 4, 'won', '5219404:4', store)).toBe(5);
    expect(formatParLine(4, 5, 'easy')).toBe('4 guesses. Par for easy: 5.');
  });

  it('explains the revealed rank and reads the play context from the path', () => {
    expect(coachMessage('genus', 'Panthera')).toContain('genus');
    expect(coachMessage('genus', 'Panthera')).toContain('Panthera');
    expect(kinshipPlayContext('/kinship/practice')).toEqual({ mode: 'practice', date: null });
    expect(kinshipPlayContext('/kinship/archive/2026-10-16')).toEqual({
      mode: 'archive',
      date: '2026-10-16',
    });
    expect(wrongBranchId([{ animalId: '1', correct: false }])).toBe('1');
    expect(wrongBranchId([{ animalId: '1', correct: true }])).toBeNull();
  });

  it('formats common and scientific labels', () => {
    expect(formatSpeciesLabel('Lion', 'Panthera leo', 'common')).toEqual({
      primary: 'Lion',
      secondary: 'Panthera leo',
    });
    expect(formatSpeciesLabel('Lion', 'Panthera leo', 'scientific').primary).toBe('Panthera leo');
    writeKinshipNameStyle('scientific');
    expect(readKinshipNameStyle()).toBe('scientific');
    writeKinshipNameStyle('common');
    expect(readKinshipNameStyle()).toBe('common');
  });

  it('collapses distant clades and frames the shared branch', () => {
    const play = state(['2289671', '1341976', '2435270']);
    const root = buildKinshipTree(play);
    expect(root).not.toBeNull();
    const anchor = play.guesses.at(-1)!.sharedTaxonId;
    const keep = focusKeepIds(root!, anchor);
    const collapsed = collapseDistantClades(root!, keep);
    const names: string[] = [];
    const collect = (node: KinshipTreeNode) => {
      names.push(node.name);
      node.children.forEach(collect);
    };
    collect(collapsed);
    expect(names).toContain('2 other branches');
    expect(names).toContain('Cheetah');
    expect(names).toContain('Mystery animal');
    expect(keep.has('2435270')).toBe(true);
    const camera = cameraForFrame(
      { width: 200, height: 100 },
      { minX: 0, minY: 0, maxX: 100, maxY: 50 },
    );
    expect(camera.scale).toBeCloseTo(100 / 114, 5);
    expect(camera.x).toBeCloseTo(100 - 50 * camera.scale, 5);
  });
});
