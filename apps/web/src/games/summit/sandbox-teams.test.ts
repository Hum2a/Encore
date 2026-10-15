import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { deleteSandboxTeam, listSandboxTeams, saveSandboxTeam } from './sandbox-teams.js';

const KEY = 'encore:summit:sandbox-teams:v1';
const store = new Map<string, string>();

beforeEach(() => {
  store.clear();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('sandbox teams storage', () => {
  it('saves and lists teams locally', () => {
    expect(listSandboxTeams()).toEqual([]);
    const saved = saveSandboxTeam({
      name: 'Test squad',
      poolRef: 'gen3-classic@1',
      setIds: ['a', 'b', 'c', 'd', 'e', 'f'],
      custom: [],
    });
    expect(listSandboxTeams()).toHaveLength(1);
    expect(listSandboxTeams()[0]!.name).toBe('Test squad');
    deleteSandboxTeam(saved.id);
    expect(listSandboxTeams()).toEqual([]);
  });
});
