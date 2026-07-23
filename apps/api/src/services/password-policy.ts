const MAX_LEN = 128;
const MIN_LEN = 8;

export type PasswordPolicyResult = { ok: true } | { ok: false; error: string };

export function validatePasswordShape(password: string): PasswordPolicyResult {
  if (password.length < MIN_LEN) return { ok: false, error: 'Password is too short' };
  if (password.length > MAX_LEN) return { ok: false, error: 'Password is too long' };
  return { ok: true };
}

/** Have I Been Pwned k-anonymity range API. */
export async function isPasswordBreached(password: string): Promise<boolean> {
  const enc = new TextEncoder();
  const digest = await crypto.subtle.digest('SHA-1', enc.encode(password));
  const hex = [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
  const prefix = hex.slice(0, 5);
  const suffix = hex.slice(5);
  const res = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`, {
    headers: { 'Add-Padding': 'true' },
  });
  if (!res.ok) return false; // fail open on HIBP outage (still have shape checks)
  const text = await res.text();
  return text.split(/\r?\n/).some((line) => line.startsWith(`${suffix}:`));
}

export async function assertPasswordAllowed(password: string): Promise<PasswordPolicyResult> {
  const shape = validatePasswordShape(password);
  if (!shape.ok) return shape;
  if (await isPasswordBreached(password)) {
    return { ok: false, error: 'Choose a password that has not appeared in a data breach' };
  }
  return { ok: true };
}
