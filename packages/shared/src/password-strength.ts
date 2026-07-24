/** Aligned with API password-policy shape checks. */
export const PASSWORD_MIN_LEN = 8;
export const PASSWORD_MAX_LEN = 128;

export type PasswordStrengthLevel = 'empty' | 'too_short' | 'weak' | 'fair' | 'good' | 'strong';

export type PasswordStrength = {
  level: PasswordStrengthLevel;
  /** 0–4 filled segments for the meter bar. */
  score: number;
  label: string;
};

const LEVEL_META: Record<
  Exclude<PasswordStrengthLevel, 'empty'>,
  { score: number; label: string }
> = {
  too_short: { score: 1, label: 'Too short' },
  weak: { score: 1, label: 'Weak' },
  fair: { score: 2, label: 'Fair' },
  good: { score: 3, label: 'Good' },
  strong: { score: 4, label: 'Strong' },
};

function hasRepeatedRun(password: string): boolean {
  return /(.)\1{3,}/.test(password);
}

function isSingleCharset(password: string): boolean {
  return (
    /^\d+$/.test(password) ||
    /^[a-z]+$/i.test(password) ||
    /^[^a-z0-9]+$/i.test(password)
  );
}

/**
 * Lightweight client strength score (not a substitute for server HIBP / policy).
 */
export function scorePasswordStrength(password: string): PasswordStrength {
  if (!password) {
    return { level: 'empty', score: 0, label: '' };
  }
  if (password.length < PASSWORD_MIN_LEN) {
    return { level: 'too_short', ...LEVEL_META.too_short };
  }

  let points = 1; // meets minimum length
  if (password.length >= 12) points += 1;
  if (password.length >= 16) points += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) points += 1;
  if (/\d/.test(password)) points += 1;
  if (/[^A-Za-z0-9]/.test(password)) points += 1;

  let level: Exclude<PasswordStrengthLevel, 'empty' | 'too_short'> = 'fair';
  if (points <= 2) level = 'weak';
  else if (points === 3) level = 'fair';
  else if (points === 4) level = 'good';
  else level = 'strong';

  // Cap obvious low-entropy patterns even when long enough.
  if (hasRepeatedRun(password) || isSingleCharset(password)) {
    if (level === 'strong' || level === 'good') level = 'fair';
    else if (level === 'fair') level = 'weak';
  }

  if (password.length > PASSWORD_MAX_LEN) {
    return { level: 'weak', ...LEVEL_META.weak };
  }

  return { level, ...LEVEL_META[level] };
}
