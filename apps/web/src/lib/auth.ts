import { track } from './analytics.js';
import {
  publicAuthError,
  publicMagicError,
  publicResetError,
  publicSignInError,
  publicSignUpError,
} from './auth-errors.js';
import { authPreflight, reportLoginResult } from './auth-preflight.js';
import { apiUrl } from './session.js';
import { authClient, type AuthUser } from './auth-client.js';
import { safeNextPath } from './safe-next.js';

export type { AuthUser };

function spaOrigin(): string {
  if (typeof window !== 'undefined') return window.location.origin;
  return 'http://localhost:5173';
}

function callbackWithNext(basePath: string, next?: string | null): string {
  const n = safeNextPath(next, '/');
  const url = new URL(basePath, spaOrigin());
  if (n !== '/') url.searchParams.set('next', n);
  return url.toString();
}

export async function getAuthUser(): Promise<AuthUser | null> {
  try {
    const res = await fetch(`${apiUrl}/v1/auth/me`, { credentials: 'include' });
    if (res.ok) {
      const body = (await res.json()) as { user?: AuthUser | null };
      if (body.user) return body.user;
    }
  } catch {
    /* fall through */
  }

  const { data, error } = await authClient.getSession();
  if (error || !data?.user) return null;
  const u = data.user;
  return {
    id: u.id,
    email: u.email,
    emailVerified: Boolean(u.emailVerified),
    name: u.name ?? '',
    role: (u as { role?: AuthUser['role'] }).role ?? 'user',
  };
}

export type AuthMeta = {
  accountsEnabled: boolean;
  turnstileSiteKey: string | null;
  googleEnabled: boolean;
  isBetaTester: boolean;
  betaFlags: string[];
};

const emptyAuthMeta: AuthMeta = {
  accountsEnabled: false,
  turnstileSiteKey: null,
  googleEnabled: false,
  isBetaTester: false,
  betaFlags: [],
};

export async function fetchAuthMeta(): Promise<AuthMeta> {
  try {
    const res = await fetch(`${apiUrl}/v1/auth/me`, { credentials: 'include' });
    if (!res.ok) return emptyAuthMeta;
    const body = (await res.json()) as {
      accountsEnabled?: boolean;
      turnstileSiteKey?: string | null;
      googleEnabled?: boolean;
      isBetaTester?: boolean;
      betaFlags?: string[];
    };
    return {
      accountsEnabled: Boolean(body.accountsEnabled),
      turnstileSiteKey: body.turnstileSiteKey ?? null,
      googleEnabled: Boolean(body.googleEnabled),
      isBetaTester: Boolean(body.isBetaTester),
      betaFlags: Array.isArray(body.betaFlags)
        ? body.betaFlags.filter((f): f is string => typeof f === 'string')
        : [],
    };
  } catch {
    return emptyAuthMeta;
  }
}

/** Membership + named flags from `/v1/auth/me`. */
export async function fetchBetaAccess(): Promise<{
  isBetaTester: boolean;
  betaFlags: string[];
}> {
  const meta = await fetchAuthMeta();
  return { isBetaTester: meta.isBetaTester, betaFlags: meta.betaFlags };
}

export async function signInWithPassword(
  email: string,
  password: string,
  opts?: { turnstileToken?: string | undefined; next?: string | null },
): Promise<void> {
  await authPreflight({
    action: 'sign-in',
    email,
    turnstileToken: opts?.turnstileToken,
  });
  const { error } = await authClient.signIn.email({
    email,
    password,
    callbackURL: callbackWithNext('/', opts?.next),
  });
  if (error) {
    await reportLoginResult(email, false);
    track('auth.signin_fail');
    throw new Error(publicSignInError());
  }
  await reportLoginResult(email, true);
  track('auth.signin');
}

export async function signUpWithPassword(
  email: string,
  password: string,
  name?: string,
  opts?: { turnstileToken?: string | undefined },
): Promise<void> {
  await authPreflight({
    action: 'sign-up',
    email,
    password,
    turnstileToken: opts?.turnstileToken,
  });
  const { error } = await authClient.signUp.email({
    email,
    password,
    name: name?.trim() || email.split('@')[0] || 'Player',
    callbackURL: `${spaOrigin()}/auth/verify`,
  });
  if (error) throw new Error(publicSignUpError());
  track('auth.signup');
}

export async function resendVerificationEmail(email: string): Promise<void> {
  const { error } = await authClient.sendVerificationEmail({
    email,
    callbackURL: `${spaOrigin()}/auth/verify`,
  });
  if (error) throw new Error(publicAuthError(error, 'Could not resend verification email'));
}

export async function signInWithMagicLink(
  email: string,
  opts?: { turnstileToken?: string | undefined; next?: string | null },
): Promise<void> {
  await authPreflight({
    action: 'magic',
    email,
    turnstileToken: opts?.turnstileToken,
  });
  const { error } = await authClient.signIn.magicLink({
    email,
    callbackURL: callbackWithNext('/auth/magic', opts?.next),
  });
  if (error) throw new Error(publicMagicError());
  track('auth.magic_request');
}

export async function requestPasswordReset(
  email: string,
  opts?: { turnstileToken?: string | undefined },
): Promise<void> {
  await authPreflight({
    action: 'reset',
    email,
    turnstileToken: opts?.turnstileToken,
  });
  const { error } = await authClient.requestPasswordReset({
    email,
    redirectTo: `${spaOrigin()}/auth/reset`,
  });
  if (error) throw new Error(publicResetError());
  track('auth.reset_request');
}

export async function resetPassword(
  newPassword: string,
  token: string,
  opts?: { turnstileToken?: string | undefined },
): Promise<void> {
  await authPreflight({
    action: 'reset',
    password: newPassword,
    turnstileToken: opts?.turnstileToken,
  });
  const { error } = await authClient.resetPassword({
    newPassword,
    token,
  });
  if (error) throw new Error(publicAuthError(error, 'Could not reset password'));
  track('auth.reset_ok');
}

export async function signInWithGoogle(next?: string | null): Promise<void> {
  await authClient.signIn.social({
    provider: 'google',
    callbackURL: callbackWithNext('/', next),
  });
}

export async function claimSession(): Promise<{
  userId: string;
  migratedPlays: number;
  migratedStreaks: number;
}> {
  const res = await fetch(`${apiUrl}/v1/auth/claim`, {
    method: 'POST',
    credentials: 'include',
  });
  if (!res.ok) throw new Error(`Claim failed: ${res.status}`);
  return res.json() as Promise<{
    userId: string;
    migratedPlays: number;
    migratedStreaks: number;
  }>;
}

export async function signOut(): Promise<void> {
  await authClient.signOut();
  await fetch(`${apiUrl}/v1/auth/sign-out`, {
    method: 'POST',
    credentials: 'include',
  }).catch(() => undefined);
}

export async function afterAuthSuccess(): Promise<AuthUser | null> {
  const user = await getAuthUser();
  if (!user) return null;
  try {
    localStorage.setItem('encore:last-user-id', user.id);
  } catch {
    /* ignore */
  }
  try {
    await claimSession();
    track('auth.claim', { userId: user.id });
  } catch {
    /* ignore */
  }
  try {
    const {
      mergeCatalogueProgressForUser,
      STITCH_CATALOGUE_VERSION,
      WEAVE_CATALOGUE_VERSION,
      QUILT_CATALOGUE_VERSION,
    } = await import('./catalogue-progress.js');
    await mergeCatalogueProgressForUser('stitch', STITCH_CATALOGUE_VERSION, user.id);
    await mergeCatalogueProgressForUser('weave', WEAVE_CATALOGUE_VERSION, user.id);
    await mergeCatalogueProgressForUser('quilt', QUILT_CATALOGUE_VERSION, user.id);
  } catch {
    /* ignore */
  }
  return user;
}

export async function accountFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${apiUrl}/v1/account${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error || `Account API ${res.status}`);
  }
  return res.json() as Promise<T>;
}
