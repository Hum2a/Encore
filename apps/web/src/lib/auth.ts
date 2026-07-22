import { apiUrl } from './session.js';

export async function signInWithEmail(email: string): Promise<void> {
  const res = await fetch(`${apiUrl}/v1/auth/sign-in/email`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  if (res.status === 403) throw new Error('Accounts are not enabled');
  if (res.status === 429) throw new Error('Too many requests — try again shortly');
  if (!res.ok) throw new Error(`Sign-in failed: ${res.status}`);
}

export async function verifyEmail(email: string, token: string): Promise<void> {
  const res = await fetch(`${apiUrl}/v1/auth/verify-email`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, token }),
  });
  if (!res.ok) throw new Error(`Verify failed: ${res.status}`);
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
  const res = await fetch(`${apiUrl}/v1/auth/sign-out`, {
    method: 'POST',
    credentials: 'include',
  });
  if (!res.ok) throw new Error(`Sign-out failed: ${res.status}`);
}

const ACCOUNT_FLAG = 'encore:account';

export function markSignedIn(email: string): void {
  try {
    localStorage.setItem(ACCOUNT_FLAG, email);
  } catch {
    // ignore
  }
}

export function clearSignedIn(): void {
  try {
    localStorage.removeItem(ACCOUNT_FLAG);
  } catch {
    // ignore
  }
}

export function getSignedInEmail(): string | null {
  try {
    return localStorage.getItem(ACCOUNT_FLAG);
  } catch {
    return null;
  }
}
