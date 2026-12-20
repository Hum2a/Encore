import type { CompiledSet } from '@encore/game-summit';
import { describe, expect, it } from 'vitest';
import { draftCoverageSummary } from './coverage-summary.js';

const mon = (
  species: string,
  types: string[],
  moves: Array<{ type: string; power?: number; category?: string }>,
): CompiledSet =>
  ({
    id: species.toLowerCase(),
    species,
    types,
    ability: { id: 'noability', name: 'None' },
    item: null,
    moves: moves.map((m, i) => ({
      id: `${species}-${i}`,
      name: `${m.type} move`,
      type: m.type,
      category: m.category ?? 'Physical',
      power: m.power ?? 80,
      accuracy: 100,
      pp: 15,
    })),
    stats: { hp: 100, atk: 100, def: 100, spa: 100, spd: 100, spe: 100 },
    baseStats: { hp: 100, atk: 100, def: 100, spa: 100, spd: 100, spe: 100 },
    bst: 600,
    level: 100,
    tags: [],
  }) as unknown as CompiledSet;

describe('draftCoverageSummary', () => {
  it('returns an empty summary for an empty team', () => {
    expect(draftCoverageSummary([], 3)).toEqual({
      defensiveHoles: [],
      coverageGaps: [],
      lines: [],
    });
  });

  it('flags shared defensive holes on a mono-weak six', () => {
    // Six pure Grass types share a Fire weakness.
    const team = Array.from({ length: 6 }, (_, i) =>
      mon(`Grass${i}`, ['Grass'], [{ type: 'Grass' }]),
    );
    const summary = draftCoverageSummary(team, 3);
    expect(summary.defensiveHoles).toContain('Fire');
    expect(summary.lines[0]).toMatch(/Shared weakness/);
  });

  it('reports a calm line when coverage is even', () => {
    const team = [
      mon(
        'Swampert',
        ['Water', 'Ground'],
        [{ type: 'Water' }, { type: 'Ground' }, { type: 'Ice' }],
      ),
      mon(
        'Salamence',
        ['Dragon', 'Flying'],
        [{ type: 'Dragon' }, { type: 'Flying' }, { type: 'Fire' }],
      ),
      mon(
        'Metagross',
        ['Steel', 'Psychic'],
        [{ type: 'Steel' }, { type: 'Psychic' }, { type: 'Ground' }],
      ),
      mon(
        'Gengar',
        ['Ghost', 'Poison'],
        [{ type: 'Ghost' }, { type: 'Poison' }, { type: 'Electric' }],
      ),
      mon('Tyranitar', ['Rock', 'Dark'], [{ type: 'Rock' }, { type: 'Dark' }, { type: 'Fire' }]),
      mon('Milotic', ['Water'], [{ type: 'Water' }, { type: 'Ice' }, { type: 'Electric' }]),
    ];
    const summary = draftCoverageSummary(team, 3);
    expect(summary.lines.length).toBeGreaterThan(0);
  });
});
