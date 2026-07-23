import { apiUrl } from './session.js';

export async function authPreflight(input: {
  action: string;
  email?: string | undefined;
  password?: string | undefined;
  turnstileToken?: string | undefined;
}): Promise<void> {
  const res = await fetch(`${apiUrl}/v1/auth/preflight`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error || 'Could not continue');
  }
}

export async function reportLoginResult(email: string, ok: boolean): Promise<void> {
  await fetch(`${apiUrl}/v1/auth/login-result`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, ok }),
  }).catch(() => undefined);
}
