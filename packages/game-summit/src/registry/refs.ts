/**
 * Zod-free primitives used at runtime (module, generate worker, web). The
 * zod schemas in schemas.ts are for the compiler, tooling and tests, so the
 * browser bundle does not pay for zod.
 */
import type { Modifier } from '@encore/battle-engine';
import type { ModifierConfig } from './schemas.js';

export const RULESET_IDS = [
  'gen1',
  'gen2',
  'gen3',
  'gen4',
  'gen5',
  'gen6',
  'gen7',
  'gen8',
  'gen9',
] as const;
export type RulesetId = (typeof RULESET_IDS)[number];

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isIsoDate(value: string): boolean {
  const match = ISO_DATE.exec(value);
  if (!match) return false;
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

/** `id@version`, e.g. `gen3-classic@1`. */
export const CONTENT_REF = /^([a-z0-9]+(?:-[a-z0-9]+)*)@([1-9]\d*)$/;

export interface ContentRef {
  id: string;
  version: number;
}

export function parseContentRef(ref: string): ContentRef {
  const match = CONTENT_REF.exec(ref);
  if (!match) throw new Error(`Expected a pinned reference like "red@1", got "${ref}"`);
  return { id: match[1]!, version: Number(match[2]) };
}

/** Compile-time proof that challenge modifiers are engine modifiers. */
/** Modifiers Summit applies itself (team building), never passed to the engine. */
export const SUMMIT_ONLY_MODIFIERS: ReadonlySet<string> = new Set(['randomFoe']);

export function toEngineModifier(modifier: ModifierConfig): Modifier {
  if (SUMMIT_ONLY_MODIFIERS.has(modifier.kind)) {
    throw new Error(`"${modifier.kind}" is a Summit modifier, not an engine rule`);
  }
  return modifier as Modifier;
}

/** The engine's share of a challenge's modifiers (Summit-only ones removed). */
export function engineModifiers(modifiers: readonly ModifierConfig[]): Modifier[] {
  return modifiers.filter((m) => !SUMMIT_ONLY_MODIFIERS.has(m.kind)).map(toEngineModifier);
}
