function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function signValue(value: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(value));
  return toBase64Url(new Uint8Array(sig));
}

export async function verifySignedValue(
  raw: string | undefined,
  secret: string,
): Promise<string | null> {
  if (!raw) return null;
  const [value, sig] = raw.split('.');
  if (!value || !sig) return null;
  const expected = await signValue(value, secret);
  return sig === expected ? value : null;
}

export async function hashToken(token: string, secret: string): Promise<string> {
  return signValue(token, secret);
}
