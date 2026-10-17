import type { MoveView } from '@encore/battle-engine';
import { puzzleContext, summitContent, summitGameModule } from '@encore/game-summit';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BattleView } from './battle-view.js';

const memory = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => memory.get(k) ?? null,
  setItem: (k: string, v: string) => void memory.set(k, String(v)),
  removeItem: (k: string) => void memory.delete(k),
  clear: () => memory.clear(),
});

const { MoveMenu } = await import('./slots/move-menu.js');
const { SwitchSheet } = await import('./slots/switch-sheet.js');
const { BattleScreen } = await import('./battle-screen.js');
const { SummitSkinProvider } = await import('./slots/index.js');
const { effectivenessChipLabel, moveHasStab } = await import('./slots/labels.js');

// @ts-expect-error React act testing environment flag for jsdom
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const moves: MoveView[] = [
  {
    id: 'thunderbolt',
    name: 'Thunderbolt',
    pp: 15,
    maxpp: 15,
    disabled: false,
    type: 'Electric',
    category: 'Special',
    power: 90,
    accuracy: 100,
  },
];

const view: BattleView = {
  p: [
    {
      slot: 0,
      species: 'Pikachu',
      name: 'Pikachu',
      hp: 100,
      maxhp: 100,
      status: 'par',
      fainted: false,
      boosts: { spe: 1 },
      item: '',
      ability: '',
    },
    {
      slot: 1,
      species: 'Snorlax',
      name: 'Snorlax',
      hp: 0,
      maxhp: 200,
      status: '',
      fainted: true,
      boosts: {},
      item: '',
      ability: '',
    },
  ],
  r: [
    {
      slot: 0,
      species: 'Squirtle',
      name: 'Squirtle',
      hp: 80,
      maxhp: 100,
      status: '',
      fainted: false,
      boosts: {},
      item: '',
      ability: '',
    },
  ],
  pa: 0,
  ra: 0,
  weather: 'RainDance',
  conditions: { p: ['Reflect'], r: ['Spikes'] },
  turn: 3,
};

let root: Root;
let container: HTMLDivElement;

beforeEach(() => {
  memory.clear();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe('move menu chips (B05, B11)', () => {
  it('shows STAB, effectiveness and compact damage on the button', () => {
    const html = document.createElement('div');
    const r = createRoot(html);
    act(() =>
      r.render(
        <MoveMenu
          moves={moves}
          focused={0}
          onFocusMove={() => {}}
          onChoose={() => {}}
          userTypes={['Electric', 'Normal']}
          effectiveness={() => 2}
          damageRange={() => ({ min: 40, max: 55 })}
        />,
      ),
    );
    expect(html.textContent).toContain('STAB');
    expect(html.textContent).toContain('2x');
    expect(html.textContent).toContain('est. 40-55%');
    act(() => r.unmount());
  });

  it('labels STAB and effectiveness multipliers', () => {
    expect(moveHasStab('Electric', ['Electric'])).toBe(true);
    expect(effectivenessChipLabel(2)).toBe('2x');
    expect(effectivenessChipLabel(1)).toBeNull();
  });
});

describe('SwitchSheet forced UX (B08)', () => {
  it('marks fainted rows and focuses the first healthy allowed slot', async () => {
    vi.useFakeTimers();
    await act(async () =>
      root.render(
        <SwitchSheet
          open
          forced
          allowed={[1]}
          party={[
            {
              slot: 0,
              species: 'Pikachu',
              name: 'Pikachu',
              hp: 0,
              maxhp: 100,
              status: '',
              fainted: true,
              active: false,
              types: ['Electric'],
            },
            {
              slot: 1,
              species: 'Snorlax',
              name: 'Snorlax',
              hp: 120,
              maxhp: 200,
              status: '',
              fainted: false,
              active: false,
              types: ['Normal'],
            },
          ]}
          onPick={() => {}}
          onClose={() => {}}
        />,
      ),
    );
    expect(container.querySelector('.summit-switch__row--fainted')).toBeTruthy();
    const focused = document.activeElement as HTMLElement | null;
    expect(focused?.dataset.slot).toBe('1');
    vi.useRealTimers();
  });
});

describe('BattleScreen field and speed (B12, B13)', () => {
  it('renders sticky field chips and a speed note after active slots change', async () => {
    vi.useFakeTimers();
    const { puzzle } = summitGameModule.generate({
      seed: 'wave2-battledeep',
      difficulty: 'medium',
    });
    const context = puzzleContext(summitContent, puzzle);
    const team = context.team;
    const foeTeam = context.trainer.team;
    await act(async () =>
      root.render(
        <SummitSkinProvider>
          <BattleScreen
            view={view}
            location={{
              stage: 'meadow',
              palette: {
                sky: '#a',
                horizon: '#b',
                ground: '#c',
                accent: '#d',
                ink: '#e',
              },
              overlays: [],
            }}
            trainerName="Red"
            team={team}
            foeTeam={foeTeam}
            seen={new Set([0])}
            generation={3}
            message={{ text: '', announcement: '', assertive: false, pending: 0 }}
            moves={moves}
            disabled={false}
            canSwitch
          />
        </SummitSkinProvider>,
      ),
    );
    expect(container.textContent).toContain('Rain');
    expect(container.textContent).toContain('Your Reflect');
    expect(container.textContent).toContain('Pikachu PAR');

    await act(async () =>
      root.render(
        <SummitSkinProvider>
          <BattleScreen
            view={{
              ...view,
              pa: 1,
              turn: 4,
              p: view.p.map((mon) =>
                mon.slot === 1 ? { ...mon, fainted: false, hp: 150, maxhp: 200 } : mon,
              ),
            }}
            location={{
              stage: 'meadow',
              palette: {
                sky: '#a',
                horizon: '#b',
                ground: '#c',
                accent: '#d',
                ink: '#e',
              },
              overlays: [],
            }}
            trainerName="Red"
            team={team}
            foeTeam={foeTeam}
            seen={new Set([0])}
            generation={3}
            message={{ text: '', announcement: '', assertive: false, pending: 0 }}
            moves={moves}
            disabled={false}
            canSwitch
          />
        </SummitSkinProvider>,
      ),
    );
    expect(container.textContent).toMatch(/outspeed/i);
    vi.useRealTimers();
  });
});
