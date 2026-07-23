import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { afterAuthSuccess } from '../lib/auth.js';
import { track } from '../lib/analytics.js';

/** Landing after magic-link callback when BA redirects into the SPA. */
export function AuthMagic() {
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const user = await afterAuthSuccess();
        if (cancelled) return;
        if (user) {
          track('auth.magic_ok');
          navigate('/', { replace: true });
          return;
        }
        setError('Could not complete sign-in. Request a new magic link.');
      } catch {
        if (!cancelled) setError('Could not complete sign-in. Request a new magic link.');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [navigate]);

  return (
    <div className="auth-page">
      <Link to="/" className="auth-page__back encore-focus-ring encore-enter--soft">
        ← Encore
      </Link>
      <h1 className="auth-page__title encore-enter--brand">Signing in…</h1>
      <p className="auth-page__lead encore-enter encore-enter-delay-1">
        {error ?? 'Finishing your magic link sign-in.'}
      </p>
      {error ? (
        <p className="auth-page__footer">
          <Link to="/auth">Back to sign in</Link>
        </p>
      ) : null}
    </div>
  );
}
