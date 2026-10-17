/** Pure copy and helpers for account and auth quality-of-life. No secrets. */

export const LAST_AUTH_METHOD_KEY = 'encore:last-auth-method';

export type AuthMethod = 'password' | 'magic' | 'google';

export const PASSWORD_METER_NOTE =
  'This meter scores length and variety on this device. A breach check runs on the server when you submit. No extra password rules.';

export const CLAIM_ONCE_WARNING =
  'Claiming guest progress runs once for this browser and cannot be repeated.';

export const GENERATE_MORE_UNLOCKS =
  'Generate more unlocks endless random catalogue puzzles, including before the curated set is cleared. Daily puzzles and the curated catalogue stay free.';

export const SIGNED_OUT_PREMIUM =
  'Sign in to explore Premium. Daily puzzles and the curated catalogue stay free. Current pricing and trial eligibility are confirmed before checkout.';

export const BILLING_PORTAL_ERROR = 'We could not open the billing page. Try again.';

export const EXPORT_FILE_CONTENTS = [
  'Profile: name and email',
  'Sessions and linked sign-in methods',
  'Plays and streaks',
  'Catalogue progress and in-progress board keys',
  'Summit battles and badges',
  'Email history and analytics',
] as const;

export const DELETE_GRACE_CHECKLIST = [
  'You can contact support during the grace period.',
  'You stay signed out while deletion is pending.',
  'Plays and streaks stay on the account until the grace period ends.',
  'Support can still restore the account during the grace period.',
] as const;

const AUTH_METHODS: readonly AuthMethod[] = ['password', 'magic', 'google'];

export function parseLastAuthMethod(raw: string | null | undefined): AuthMethod | null {
  if (!raw) return null;
  return AUTH_METHODS.includes(raw as AuthMethod) ? (raw as AuthMethod) : null;
}

type MethodStorage = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
};

export function readLastAuthMethod(storage: Pick<MethodStorage, 'getItem'>): AuthMethod | null {
  try {
    return parseLastAuthMethod(storage.getItem(LAST_AUTH_METHOD_KEY));
  } catch {
    return null;
  }
}

export function writeLastAuthMethod(storage: MethodStorage, method: AuthMethod): void {
  try {
    storage.setItem(LAST_AUTH_METHOD_KEY, method);
  } catch {
    /* private mode */
  }
}

export function lastAuthMethodCopy(method: AuthMethod): string {
  const label = method === 'password' ? 'password' : method === 'magic' ? 'a magic link' : 'Google';
  return `Last sign-in on this browser used ${label}.`;
}

export function magicInboxCopy(email: string): string {
  const inbox = email.trim();
  if (!inbox) {
    return 'Check the inbox you typed for a sign-in link from magic@encore.casa. It expires in 15 minutes.';
  }
  return `Check ${inbox} for a sign-in link from magic@encore.casa. Use that same inbox. It expires in 15 minutes.`;
}

export function magicResendLabel(cooldownSec: number, busy: boolean): string {
  if (busy) return 'Sending…';
  if (cooldownSec > 0) return `Resend available in ${cooldownSec}s`;
  return 'Resend magic link';
}

/** Replace a lockout error with a wait notice. Other messages pass through unchanged. */
export function lockoutWaitCopy(message: string): string | null {
  if (/too many attempts/i.test(message)) return 'Wait a few minutes, then try again.';
  return null;
}

export function publicAuthFailure(message: string, fallback: string): string {
  return lockoutWaitCopy(message) ?? (message.trim() || fallback);
}

export function trialDaysRemaining(trialEndsAt: string, nowMs: number): number | null {
  const end = Date.parse(trialEndsAt);
  if (Number.isNaN(end)) return null;
  const ms = end - nowMs;
  if (ms <= 0) return 0;
  return Math.ceil(ms / 86_400_000);
}

export function trialRemainingLabel(days: number): string {
  if (days <= 0) return 'Trial ends today.';
  if (days === 1) return '1 day left in your trial.';
  return `${days} days left in your trial.`;
}

export function formatLastSeen(raw: unknown): string {
  if (raw == null || raw === '') return 'Last seen -';
  const d = new Date(String(raw));
  if (Number.isNaN(d.getTime())) return 'Last seen -';
  return `Last seen ${d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}`;
}

export function lastSyncedCopy(iso: string | null): string {
  if (!iso) return 'Not synced from this browser yet.';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Not synced from this browser yet.';
  return `Last synced ${d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}.`;
}

export function deviceLabelFromUserAgent(ua: string | null | undefined): string {
  if (!ua?.trim()) return 'Unknown device';
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /Chrome\//.test(ua)
      ? 'Chrome'
      : /Firefox\//.test(ua)
        ? 'Firefox'
        : /Safari\//.test(ua)
          ? 'Safari'
          : 'Browser';
  const os = /Windows/.test(ua)
    ? 'Windows'
    : /Mac OS|Macintosh/.test(ua)
      ? 'Mac'
      : /Android/.test(ua)
        ? 'Android'
        : /iPhone|iPad/.test(ua)
          ? 'iOS'
          : /Linux/.test(ua)
            ? 'Linux'
            : 'this device';
  return `${browser} on ${os}`;
}

export function revokeDeviceConfirm(label: string): string {
  return `Revoke ${label}? That signs this device out.`;
}

export type SessionDeviceRow = {
  id: string;
  userAgent?: string | null;
  updatedAt?: string | null;
  createdAt?: string | null;
};

/** Stored user agents are truncated to 160 characters. */
export function userAgentsMatch(stored: string | null | undefined, navigatorUa: string): boolean {
  if (!stored?.trim() || !navigatorUa) return false;
  const nav = navigatorUa.slice(0, 160);
  return stored === navigatorUa || stored === nav || navigatorUa.startsWith(stored);
}

/** Newest session whose user agent matches this browser. */
export function thisDeviceSessionId(
  sessions: readonly SessionDeviceRow[],
  navigatorUa: string,
): string | null {
  let best: { id: string; t: number } | null = null;
  for (const session of sessions) {
    if (!userAgentsMatch(session.userAgent, navigatorUa)) continue;
    const parsed = Date.parse(String(session.updatedAt ?? session.createdAt ?? ''));
    const t = Number.isNaN(parsed) ? 0 : parsed;
    if (!best || t >= best.t) best = { id: session.id, t };
  }
  return best?.id ?? null;
}
