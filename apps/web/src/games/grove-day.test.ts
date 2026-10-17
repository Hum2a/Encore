import { comparePlants, type GrovePlayState, type GrovePuzzle } from '@encore/game-grove';
import { describe, expect, it } from 'vitest';
import {
  plantClass,
  blendPar,
  coachMessage,
  commitLocalPar,
  displayedPar,
  formatParLine,
  grovePlayContext,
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
} from './grove-day.js';
import {
  formatSpeciesLabel,
  readGroveNameStyle,
  writeGroveNameStyle,
} from './grove-name-pref.js';
import {
  buildGroveTree,
  cameraForFrame,
  collapseDistantClades,
  focusKeepIds,
  type GroveTreeNode,
} from './grove-tree-layout.js';

const puzzle: GrovePuzzle = {
  version: 1,
  taxonomyVersion: 1,
  targetId: '2930137',
  difficulty: 'easy',
  maxGuesses: 20,
};

function state(guessIds: string[], gaveUp = false): GrovePlayState {
  return {
    puzzle,
    guesses: guessIds.map((id) => comparePlants(id, puzzle.targetId)),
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

describe('grove day helpers', () => {
  it('ranks common-name typeahead ahead of scientific-only hits', () => {
    const matches = suggestByCommonName('tom', 8);
    expect(matches[0]?.name).toBe('Tomato');
    expect(suggestByCommonName('', 8)).toEqual([]);
  });

  it('lists practice classes already present in the data', () => {
    const labels = practiceClasses().map((entry) => entry.label);
    expect(labels).toContain('Dicot');
    expect(labels).toContain('Conifer');
    expect(plantClass('2930137')?.label).toBe('Dicot');
    expect(plantClass('5285637')?.label).toBe('Conifer');
  });

  it('phrases distance in the existing rank language', () => {
    expect(sameRankCopy('order', false)).toBe('same order');
    expect(sameRankCopy('class', false)).toBe('same class');
    expect(sameRankCopy('genus', true)).toBe('same species');
  });

  it('names the shortest missed branch after give-up', () => {
    const missed = shortestMissedBranch(state(['9206251'], true));
    expect(missed).toEqual({ id: '1176', name: 'Solanales', rank: 'order' });
    expect(shortestMissedBranch(state(['2930137'], true))).toBeNull();
  });

  it('builds a rank ladder that hides species names until spoilers are on', () => {
    const rows = shareLadder(state(['2930262']));
    expect(rows[0]?.phrase).toBe('same genus');
    expect(ladderLine(rows[0]!, false)).toBe('1. same genus');
    expect(ladderLine(rows[0]!, false)).not.toContain('Potato');
    expect(ladderLine(rows[0]!, true)).toContain('Potato');
    expect(ladderLine(rows[0]!, true, 'scientific')).toContain('Solanum tuberosum');
  });

  it('remembers recent guesses in the provided session store', () => {
    const store = memory();
    const first = rememberGuess(
      { id: '2930262', name: 'Potato', scientificName: 'Solanum tuberosum' },
      store,
    );
    const second = rememberGuess(
      { id: '9206251', name: 'Sunflower', scientificName: 'Helianthus annuus' },
      store,
    );
    expect(second.map((item) => item.id)).toEqual(['9206251', '2930262']);
    expect(first).toHaveLength(1);
  });

  it('notes a recent daily group without counting the same day', () => {
    const store = memory();
    recordRecentGroup({ date: '2026-10-02', groupId: '220', groupName: 'Dicot' }, store);
    expect(recentGroupNote('220', '2026-10-16', readRecentGroups(store))).toBe(
      'You played this group recently.',
    );
    expect(recentGroupNote('220', '2026-10-02', readRecentGroups(store))).toBeNull();
    expect(recentGroupNote('220', '2026-12-01', readRecentGroups(store))).toBeNull();
  });

  it('keeps a local par from blending twice for the same result', () => {
    const store = memory();
    expect(blendPar(6, 4)).toBe(5);
    expect(commitLocalPar('easy', 4, '2930137:4', store)).toBe(5);
    expect(commitLocalPar('easy', 4, '2930137:4', store)).toBe(5);
    expect(displayedPar('easy', 4, 'won', '2930137:4', store)).toBe(5);
    expect(formatParLine(4, 5, 'easy')).toBe('4 guesses. Par for easy: 5.');
  });

  it('explains the revealed rank and reads the play context from the path', () => {
    expect(coachMessage('genus', 'Solanum')).toContain('genus');
    expect(coachMessage('genus', 'Solanum')).toContain('Solanum');
    expect(coachMessage('genus', 'Solanum')).toContain('mystery plant');
    expect(grovePlayContext('/grove/practice')).toEqual({ mode: 'practice', date: null });
    expect(grovePlayContext('/grove/archive/2026-10-16')).toEqual({
      mode: 'archive',
      date: '2026-10-16',
    });
    expect(wrongBranchId([{ plantId: '1', correct: false }])).toBe('1');
    expect(wrongBranchId([{ plantId: '1', correct: true }])).toBeNull();
  });

  it('formats common and scientific labels', () => {
    expect(formatSpeciesLabel('Tomato', 'Solanum lycopersicum', 'common')).toEqual({
      primary: 'Tomato',
      secondary: 'Solanum lycopersicum',
    });
    expect(formatSpeciesLabel('Tomato', 'Solanum lycopersicum', 'scientific').primary).toBe(
      'Solanum lycopersicum',
    );
    writeGroveNameStyle('scientific');
    expect(readGroveNameStyle()).toBe('scientific');
    writeGroveNameStyle('common');
    expect(readGroveNameStyle()).toBe('common');
  });

  it('collapses distant clades and frames the shared branch', () => {
    const play = state(['2688570', '5285637', '2930262']);
    const root = buildGroveTree(play);
    expect(root).not.toBeNull();
    const anchor = play.guesses.at(-1)!.sharedTaxonId;
    const keep = focusKeepIds(root!, anchor);
    const collapsed = collapseDistantClades(root!, keep);
    const names: string[] = [];
    const collect = (node: GroveTreeNode) => {
      names.push(node.name);
      node.children.forEach(collect);
    };
    collect(collapsed);
    expect(names).toContain('Potato');
    expect(names).toContain('Mystery plant');
    expect(keep.has('2930262')).toBe(true);
    const camera = cameraForFrame(
      { width: 200, height: 100 },
      { minX: 0, minY: 0, maxX: 100, maxY: 50 },
    );
    expect(camera.scale).toBeCloseTo(100 / 114, 5);
    expect(camera.x).toBeCloseTo(100 - 50 * camera.scale, 5);
  });
});
