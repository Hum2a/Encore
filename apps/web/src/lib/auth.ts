import { track } from './analytics.js';
import { apiUrl } from './session.js';
import { authClient, type AuthUser } from './auth-client.js';

export type { AuthUser };

function spaOrigin(): string {
  if (typeof window !== 'undefined') return window.location.origin;
  return 'http://localhost:5173';
}

export async function getAuthUser(): Promise<AuthUser | null> {
  // Prefer Encore /me so role + bootstrap elevation are authoritative.
  try {
    const res = await fetch(`${apiUrl}/v1/auth/me`, { credentials: 'include' });
    if (res.ok) {
      const body = (await res.json()) as { user?: AuthUser | null };
      if (body.user) return body.user;
    }
  } catch {
    // fall through to BA session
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

export async function signInWithPassword(email: string, password: string): Promise<void> {
  const { error } = await authClient.signIn.email({
    email,
    password,
    callbackURL: `${spaOrigin()}/`,
  });
  if (error) {
    track('auth.signin_fail', { reason: error.message });
    throw new Error(error.message || 'Sign-in failed');
  }
  track('auth.signin');
}

export async function signUpWithPassword(
  email: string,
  password: string,
  name?: string,
): Promise<void> {
  const { error } = await authClient.signUp.email({
    email,
    password,
    name: name?.trim() || email.split('@')[0] || 'Player',
    callbackURL: `${spaOrigin()}/auth/verify`,
  });
  if (error) throw new Error(error.message || 'Sign-up failed');
  track('auth.signup');
}

/** Resend the email-verification link (self-service). */
export async function resendVerificationEmail(email: string): Promise<void> {
  const { error } = await authClient.sendVerificationEmail({
    email,
    callbackURL: `${spaOrigin()}/auth/verify`,
  });
  if (error) throw new Error(error.message || 'Could not resend verification email');
}

export async function signInWithMagicLink(email: string): Promise<void> {
  const { error } = await authClient.signIn.magicLink({
    email,
    callbackURL: `${spaOrigin()}/auth/magic`,
  });
  if (error) throw new Error(error.message || 'Could not send magic link');
  track('auth.magic_request');
}

export async function requestPasswordReset(email: string): Promise<void> {
  const { error } = await authClient.requestPasswordReset({
    email,
    redirectTo: `${spaOrigin()}/auth/reset`,
  });
  if (error) throw new Error(error.message || 'Could not send reset email');
  track('auth.reset_request');
}

export async function resetPassword(newPassword: string, token: string): Promise<void> {
  const { error } = await authClient.resetPassword({
    newPassword,
    token,
  });
  if (error) throw new Error(error.message || 'Could not reset password');
  track('auth.reset_ok');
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

/** After auth succeeds, migrate guest plays onto the account. */
export async function afterAuthSuccess(): Promise<AuthUser | null> {
  const user = await getAuthUser();
  if (!user) return null;
  try {
    await claimSession();
    track('auth.claim', { userId: user.id });
  } catch {
    // claim may fail if no guest session — ignore
  }
  return user;
}
