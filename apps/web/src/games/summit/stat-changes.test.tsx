import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { BattlerView } from '@encore/battle-engine';
import { StatChanges } from './stat-changes.js';

const mon: BattlerView = {
  slot: 0,
  name: 'Pikachu',
  species: 'Pikachu',
  hp: 100,
  maxhp: 100,
  status: '',
  fainted: false,
  boosts: {},
  item: '',
  ability: '',
};
describe('visible stat changes', () => {
  it('shows positive and negative stages with their different multipliers', () => {
    const html = renderToStaticMarkup(
      <StatChanges
        label="Pikachu"
        mon={{ ...mon, boosts: { atk: 2, spe: -2, accuracy: -1, def: 0 } }}
      />,
    );
    expect(html).toContain('Attack +2 (2x)');
    expect(html).toContain('Speed -2 (0.5x)');
    expect(html).toContain('Accuracy -1 (0.75x)');
    expect(html).not.toContain('Defence');
  });
  it('explains neutral stages', () => {
    expect(renderToStaticMarkup(<StatChanges label="Pikachu" mon={mon} />)).toContain(
      'All stat stages are neutral',
    );
  });
});
