import {
  createSummitModule,
  gauntletOpponents,
  puzzleContext,
  summitContent,
} from '@encore/game-summit';
import { dailySeed } from '@encore/engine-core';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Node 26's own localStorage global can shadow jsdom's.
const memory = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => memory.get(k) ?? null,
  setItem: (k: string, v: string) => void memory.set(k, String(v)),
  removeItem: (k: string) => void memory.delete(k),
  clear: () => memory.clear(),
});

const { GauntletBreak } = await import('./gauntlet-break.js');
const { SummitSkinProvider } = await import('./slots/index.js');
const { SummitTierPicker } = await import('../../routes/summit-tier-picker.js');

// @ts-expect-error React act testing environment flag for jsdom
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const mod = createSummitModule('summit-gauntlet');
const { puzzle } = mod.generate({
  seed: dailySeed('summit-gauntlet', '2026-12-05', 'medium'),
  difficulty: 'medium',
  date: '2026-12-05',
});
const lineup = gauntletOpponents(summitContent, puzzle)!;
const team = puzzleContext(summitContent, puzzle).team;

let root: Root;
let container: HTMLDivElement;
beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

const render = async (node: React.ReactNode) => {
  await act(async () => root.render(<SummitSkinProvider>{node}</SummitSkinProvider>));
};

describe('GauntletBreak', () => {
  it('shows the ladder, carried HP and only lets standing Pokémon lead', async () => {
    const onLead = vi.fn();
    const onStart = vi.fn();
    const carry = team.map((set, slot) => ({
      hp: slot === 0 ? 0 : Math.floor(set.stats.hp / 2),
      pp: set.moves.map((m) => m.pp),
    }));
    await render(
      <GauntletBreak
        opponents={lineup.opponents}
        stage={1}
        team={team}
        carry={carry}
        restore={25}
        revive={50}
        lead={1}
        disabled={false}
        onLead={onLead}
        onStart={onStart}
      />,
    );
    expect(container.textContent).toContain('Battle 2 of 5');
    expect(container.textContent).toContain('Lorelei is beaten. Next: Bruno.');
    expect(container.textContent).toContain('25% of its max HP back');
    expect(container.textContent).toContain('Fainted ones came back with 50%');
    const rungs = [...container.querySelectorAll('.summit-gauntlet__rung')].map(
      (r) => r.className.split('--')[1],
    );
    expect(rungs).toEqual(['done', 'next', 'later', 'later', 'later']);
    const mons = [...container.querySelectorAll<HTMLButtonElement>('.summit-gauntlet__mon')];
    expect(mons[0]!.disabled).toBe(true);
    expect(mons[0]!.textContent).toContain('Fainted');
    expect(mons[1]!.getAttribute('aria-pressed')).toBe('true');
    await act(async () => mons[2]!.click());
    expect(onLead).toHaveBeenCalledWith(2);
    const start = [...container.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Start battle 2'),
    )!;
    await act(async () => start.click());
    expect(onStart).toHaveBeenCalled();
  });

  it('calls the last battle the Champion', async () => {
    await render(
      <GauntletBreak
        opponents={lineup.opponents}
        stage={4}
        team={team}
        carry={[]}
        restore={0}
        revive={0}
        lead={0}
        disabled={false}
        onLead={() => {}}
        onStart={() => {}}
      />,
    );
    expect(container.textContent).toContain('Next, the Champion: Blue.');
  });
});

describe('SummitTierPicker', () => {
  it('offers the tiers as a radio group with a blurb', async () => {
    const onChange = vi.fn();
    await render(
      <SummitTierPicker value="hard" options={['easy', 'medium', 'hard']} onChange={onChange} />,
    );
    const radios = [...container.querySelectorAll<HTMLButtonElement>('[role="radio"]')];
    expect(radios.map((r) => [r.textContent, r.getAttribute('aria-checked')])).toEqual([
      ['Easy', 'false'],
      ['Medium', 'false'],
      ['Hard', 'true'],
    ]);
    expect(container.textContent).toContain('5 levels higher');
    await act(async () => radios[0]!.click());
    expect(onChange).toHaveBeenCalledWith('easy');
  });

  it('renders nothing for a single difficulty', async () => {
    await render(<SummitTierPicker value="medium" options={['medium']} onChange={() => {}} />);
    expect(container.querySelector('.summit-tiers')).toBeNull();
  });
});
