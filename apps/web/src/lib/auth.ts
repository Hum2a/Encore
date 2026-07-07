import { apiUrl } from './session.js';

export async function signInWithEmail(email: string): Promise<void> {
  const res = await fetch(`${apiUrl}/v1/auth/sign-in/email`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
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

export async function claimSession(): Promise<{ userId: string; migratedPlays: number }> {
  const res = await fetch(`${apiUrl}/v1/auth/claim`, {
    method: 'POST',
    credentials: 'include',
  });
  if (!res.ok) throw new Error(`Claim failed: ${res.status}`);
  return res.json() as Promise<{ userId: string; migratedPlays: number }>;
}
