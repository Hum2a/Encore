import { describe, expect, it } from 'vitest';
import { listPlayerGamesByFamily } from '../games/registry.js';
import { cardTint, orderBattleCards } from './battle-cards.js';

describe('home battle cards', () => {
  const entries = listPlayerGamesByFamily('pokemon-battle');

  it('puts the challenges on today first, then by their next day', () => {
    // 2026-11-10 (a Tuesday): week 1 of the rotations (Steven, Little Cup), Red, the draft
    // daily and the Tuesday Sinnoh throwback. The expansion is in beta preview
    // until its first scheduled date, so its challenges are also on today.
    const order = orderBattleCards(entries, '2026-11-10');
    const onToday = order.filter((c) => c.next === '2026-11-10').map((c) => c.entry.id);
    expect(onToday).toEqual([
      'summit',
      'summit-diantha',
      'summit-draft',
      'summit-iris',
      'summit-karen',
      'summit-kukui',
      'summit-leon',
      'summit-little-cup',
      'summit-nemona',
      'summit-sinnoh',
      'summit-steven',
      'summit-steven-draft',
      'summit-wallace-rain',
    ]);
    const later = order.slice(onToday.length).map((c) => c.next ?? '');
    expect(later).toEqual([...later].sort());
    expect(order).toHaveLength(entries.length);
  });

  it('uses the content tint, or a stable pastel from the id', () => {
    expect(cardTint({ id: 'summit', tint: '#fde2e1' })).toBe('#fde2e1');
    const a = cardTint({ id: 'summit-new', tint: null });
    expect(a).toMatch(/^#[0-9a-f]{6}$/);
    expect(cardTint({ id: 'summit-new', tint: null })).toBe(a);
  });
});
