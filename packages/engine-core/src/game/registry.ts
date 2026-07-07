import type { AnyGameModule } from './types.js';

const registry = new Map<string, AnyGameModule>();

export function registerGame(module: AnyGameModule): void {
  if (registry.has(module.id)) {
    throw new Error(`Game already registered: ${module.id}`);
  }
  registry.set(module.id, module);
}

export function getGame(id: string): AnyGameModule {
  const module = registry.get(id);
  if (!module) throw new Error(`Unknown game: ${id}`);
  return module;
}

export function listGames(): readonly AnyGameModule[] {
  return [...registry.values()].sort((a, b) => a.id.localeCompare(b.id));
}

export function clearGames(): void {
  registry.clear();
}
