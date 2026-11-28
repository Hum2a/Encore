import { z } from 'zod';

/** Lifecycle of a named early-access experiment. */
export type BetaFlagStatus = 'beta' | 'public' | 'retired';

export type BetaFlagDef = {
  readonly id: string;
  readonly description: string;
  readonly status: BetaFlagStatus;
};

/**
 * Named early-access experiments (cohort-wide).
 * - `beta`: visible only to explicit beta testers
 * - `public`: shipped to everyone (stop gating; remove call sites when convenient)
 * - `retired`: removed / abandoned
 *
 * Add a flag here, then gate UI/API with `hasBetaFlag`. Membership is separate
 * (`users.is_beta_tester`); staff roles do not imply access.
 */
export const BETA_FLAGS: readonly BetaFlagDef[] = [
  {
    id: 'catalog.lattice',
    description: 'Lattice early access (6×6 digit grid)',
    status: 'beta',
  },
  {
    id: 'catalog.glyph',
    description: 'Glyph letter-mark family (classic, Duo, Trio)',
    status: 'public',
  },
  {
    id: 'catalog.polar',
    description: 'Polar early access (balanced two-value grid)',
    status: 'beta',
  },
  {
    id: 'catalog.crest',
    description: 'Crest early access (placement grid)',
    status: 'beta',
  },
  {
    id: 'catalog.rung',
    description: 'Rung early access (word ladder)',
    status: 'beta',
  },
  {
    id: 'catalog.needle',
    description: 'Needle early access (category guess)',
    status: 'beta',
  },
  {
    id: 'catalog.meld',
    description: 'Meld number merge',
    status: 'public',
  },
  {
    id: 'catalog.summit',
    description: 'Summit Pokémon battle daily',
    status: 'public',
  },
];

export const betaFlagIdSchema = z.string().min(1).max(128);
export type BetaFlagId = z.infer<typeof betaFlagIdSchema>;

/** Flag ids currently in early access. */
export function activeBetaFlags(flags: readonly BetaFlagDef[] = BETA_FLAGS): string[] {
  return flags.filter((f) => f.status === 'beta').map((f) => f.id);
}

/** Membership + active registry entry. */
export function hasBetaFlag(
  isBetaTester: boolean,
  flagId: string,
  flags: readonly BetaFlagDef[] = BETA_FLAGS,
): boolean {
  if (!isBetaTester) return false;
  return activeBetaFlags(flags).includes(flagId);
}

/** Capability list for `/v1/auth/me` (`betaFlags`). */
export function betaFlagsForTester(
  isBetaTester: boolean,
  flags: readonly BetaFlagDef[] = BETA_FLAGS,
): string[] {
  return isBetaTester ? activeBetaFlags(flags) : [];
}
