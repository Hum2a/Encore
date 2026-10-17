import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cartText,
  mergeCart,
  readWorkspace,
  WORKSPACE_KEY,
  type CartSet,
} from './set-builder-workspace.js';

const set = (showdown: string, key = '1'): CartSet => ({
  key,
  species: 'Glalie',
  showdown,
  setId: '',
  tags: '',
  weight: '',
});
beforeEach(() => {
  const values = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  });
});
describe('set builder workspace', () => {
  it('includes edited metadata when exporting the cart', () => {
    expect(
      cartText([
        {
          ...set('Glalie\n- Spikes'),
          setId: 'glalie-spikes',
          tags: 'spikes, utility',
          weight: '2',
        },
      ]),
    ).toBe('# id: glalie-spikes | tags: spikes, utility | weight: 2\nGlalie\n- Spikes');
  });
  it('skips duplicates within bulk imports and against the cart, retaining variants', () => {
    const result = mergeCart(
      [set('Glalie\n- Ice Beam')],
      [set(' Glalie \n- Ice Beam\n'), set('Glalie\n- Spikes', '2'), set('Glalie\n- Spikes', '3')],
    );
    expect(result).toMatchObject({ added: 1, skipped: 2 });
    expect(result.cart).toHaveLength(2);
  });
  it('restores valid work and safely ignores corrupt or incompatible storage', () => {
    localStorage.setItem(WORKSPACE_KEY, '{bad json');
    expect(readWorkspace()).toBeNull();
    localStorage.setItem(WORKSPACE_KEY, JSON.stringify({ ruleset: 'gen99', cart: [] }));
    expect(readWorkspace()).toBeNull();
    const saved = {
      ruleset: 'gen3',
      cart: [set('Glalie\n- Spikes')],
      source: 'draft',
      paste: 'import',
      poolId: 'example',
      poolVersion: '2',
      poolName: 'Example',
      note: '',
    };
    localStorage.setItem(WORKSPACE_KEY, JSON.stringify(saved));
    expect(readWorkspace()).toEqual(saved);
  });
});
