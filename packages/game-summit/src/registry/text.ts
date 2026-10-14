import { TEXT_SNAPSHOTS } from '../generated/index.js';
import type { TextKind, TextSnapshot } from './schemas.js';

/** Own description text, separate from content so generation does not bundle it. */
export interface TextRegistry {
  text(ruleset: string): TextSnapshot | null;
  /** Description of a species, ability, item or move id, or null. */
  describe(ruleset: string, kind: TextKind, id: string): string | null;
}

export function createTextRegistry(snapshots: readonly unknown[]): TextRegistry {
  const all = snapshots as readonly TextSnapshot[];
  const registry: TextRegistry = {
    text: (ruleset) => all.find((t) => t.ruleset === ruleset) ?? null,
    describe: (ruleset, kind, id) => registry.text(ruleset)?.[kind][id] ?? null,
  };
  return registry;
}

/** Description text shipped with this build. */
export const summitText: TextRegistry = /* @__PURE__ */ createTextRegistry(TEXT_SNAPSHOTS);
