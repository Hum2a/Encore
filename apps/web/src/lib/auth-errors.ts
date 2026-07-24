/** Generic public-facing auth errors (anti-enumeration). */
export function publicAuthError(
  _err: unknown,
  fallback = 'Something went wrong. Try again.',
): string {
  return fallback;
}

export function publicSignInError(): string {
  return 'Invalid email or password.';
}

export function publicSignUpError(): string {
  return 'Could not create account. Try a different email or try again later.';
}

export function publicMagicError(): string {
  return 'If that email can receive mail, a link is on its way.';
}

export function publicResetError(): string {
  return 'If that email can receive mail, a reset link is on its way.';
}
