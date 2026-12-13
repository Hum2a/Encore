import type { CompiledSet } from '@encore/game-summit';

const STORAGE_KEY = 'encore:summit:sandbox-teams:v1';

export interface SavedSandboxTeam {
  id: string;
  name: string;
  poolRef: string;
  setIds: string[];
  /** Built or pasted sets for the saved pool, referenced by setIds (local only, never synced). */
  custom: CompiledSet[];
  savedAt: string;
}

function readAll(): SavedSandboxTeam[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (row): row is SavedSandboxTeam =>
        Boolean(row) &&
        typeof row === 'object' &&
        typeof (row as SavedSandboxTeam).id === 'string' &&
        typeof (row as SavedSandboxTeam).name === 'string' &&
        Array.isArray((row as SavedSandboxTeam).setIds) &&
        (row as SavedSandboxTeam).setIds.length === 6,
    );
  } catch {
    return [];
  }
}

function writeAll(teams: SavedSandboxTeam[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(teams));
}

export function listSandboxTeams(): SavedSandboxTeam[] {
  return readAll().sort((a, b) => b.savedAt.localeCompare(a.savedAt));
}

export function saveSandboxTeam(entry: Omit<SavedSandboxTeam, 'id' | 'savedAt'>): SavedSandboxTeam {
  const team: SavedSandboxTeam = {
    ...entry,
    id: crypto.randomUUID(),
    savedAt: new Date().toISOString(),
  };
  writeAll([team, ...readAll()]);
  return team;
}

export function deleteSandboxTeam(id: string): void {
  writeAll(readAll().filter((t) => t.id !== id));
}

/** SU24: a second local copy of a saved six. */
export function duplicateSandboxTeam(id: string): SavedSandboxTeam | null {
  const source = readAll().find((team) => team.id === id);
  if (!source) return null;
  return saveSandboxTeam({
    name: `${source.name} copy`,
    poolRef: source.poolRef,
    setIds: [...source.setIds],
    custom: source.custom.map((set) => ({ ...set })),
  });
}
