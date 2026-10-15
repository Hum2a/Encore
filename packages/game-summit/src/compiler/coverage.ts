import { z } from 'zod';

export const COVERAGE_KINDS = ['ability', 'item', 'move'] as const;
export type CoverageKind = (typeof COVERAGE_KINDS)[number];

/**
 * `src/mechanics-coverage.json`: every ability, item and move used by content
 * needs an entry. `pending` means no mechanics fixture yet (section 15);
 * S5 flips `pendingSeverity` to `error`.
 *
 * Coverage is per generation (v2): mechanics differ between generations, so
 * a Gen 1 or Gen 4 move needs its own fixture in that ruleset. Gen 3 (the
 * launch ruleset) keeps unprefixed keys (`move:thunderbolt`); other rulesets
 * prefix theirs (`gen1/move:thunderbolt`).
 */
export const coverageFileSchema = z
  .object({
    pendingSeverity: z.enum(['warning', 'error']),
    entries: z.record(
      z.string().regex(/^(?:gen[1-9]\/)?(ability|item|move):[a-z0-9]+$/),
      z.enum(['pending', 'covered']),
    ),
  })
  .strict();
export type CoverageFile = z.infer<typeof coverageFileSchema>;

/** The launch ruleset, whose coverage keys carry no prefix. */
export const UNPREFIXED_COVERAGE_RULESET = 'gen3';

export function coverageKey(kind: CoverageKind, id: string, ruleset = 'gen3'): string {
  const key = `${kind}:${id}`;
  return ruleset === UNPREFIXED_COVERAGE_RULESET ? key : `${ruleset}/${key}`;
}

export interface CoverageReport {
  errors: string[];
  warnings: string[];
  /** Keys with no entry at all. */
  missing: string[];
}

export function checkCoverage(
  used: ReadonlyMap<string, readonly string[]>,
  coverage: CoverageFile,
): CoverageReport {
  const report: CoverageReport = { errors: [], warnings: [], missing: [] };
  const pending: string[] = [];
  for (const [key, users] of [...used].sort(([a], [b]) => (a < b ? -1 : 1))) {
    const status = coverage.entries[key];
    const where = users.slice(0, 3).join(', ') + (users.length > 3 ? ` +${users.length - 3}` : '');
    if (status === undefined) {
      report.missing.push(key);
      report.errors.push(
        `Coverage gate: ${key} (used by ${where}) has no entry in src/mechanics-coverage.json. ` +
          `Add a mechanics fixture, or run summit:content -- --seed-coverage to add it as pending.`,
      );
    } else if (status === 'pending') {
      pending.push(key);
    }
  }
  if (pending.length) {
    const shown =
      pending.slice(0, 8).join(', ') + (pending.length > 8 ? `, +${pending.length - 8} more` : '');
    const message = `Coverage gate: ${pending.length} id(s) still pending a mechanics fixture (${shown})`;
    if (coverage.pendingSeverity === 'error') report.errors.push(message);
    else report.warnings.push(message);
  }
  return report;
}

/** Add missing keys as `pending`, keeping existing entries; keys sorted. */
export function seedCoverage(coverage: CoverageFile, keys: Iterable<string>): CoverageFile {
  const entries: Record<string, 'pending' | 'covered'> = { ...coverage.entries };
  for (const key of keys) entries[key] ??= 'pending';
  const sorted = Object.fromEntries(Object.entries(entries).sort(([a], [b]) => (a < b ? -1 : 1)));
  return { pendingSeverity: coverage.pendingSeverity, entries: sorted };
}
