import type { FrozenArtifact } from '../registry/schemas.js';
import { stableStringify, toJsonFile } from './canonical.js';

export function artifactFileName(
  artifact: Pick<FrozenArtifact, 'kind' | 'id' | 'version'>,
): string {
  return `${artifact.kind}-${artifact.id}-v${artifact.version}.json`;
}

export interface FreezePlan {
  /** New versions to write: file name -> body. */
  writes: Array<{ file: string; body: string; artifact: FrozenArtifact }>;
  /** Already frozen with identical content (no-op). */
  unchanged: string[];
  /** Frozen with different content: the source must bump its version. */
  conflicts: string[];
}

/**
 * Decide what a compile would write. Frozen versions are immutable: equal
 * content (compared canonically, so formatting is irrelevant) is a no-op and
 * different content is a conflict that requires a new version.
 */
export function planFreeze(
  artifacts: readonly FrozenArtifact[],
  existing: ReadonlyMap<string, string>,
): FreezePlan {
  const plan: FreezePlan = { writes: [], unchanged: [], conflicts: [] };
  for (const artifact of artifacts) {
    const file = artifactFileName(artifact);
    const current = existing.get(file);
    if (current === undefined) {
      plan.writes.push({ file, body: toJsonFile(artifact), artifact });
      continue;
    }
    let same = false;
    try {
      same = stableStringify(JSON.parse(current)) === stableStringify(artifact);
    } catch {
      same = false;
    }
    if (same) {
      plan.unchanged.push(file);
    } else {
      plan.conflicts.push(
        `${artifact.kind} "${artifact.id}" v${artifact.version} is already frozen in ` +
          `src/generated/${file} and the source has changed. Frozen versions are immutable: ` +
          `bump the version to ${artifact.version + 1} (and add a schedule cut-over for challenges).`,
      );
    }
  }
  return plan;
}
