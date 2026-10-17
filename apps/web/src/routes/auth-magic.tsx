import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { BrandHomeLink } from '../components/brand-home-link.js';
import { afterAuthSuccess } from '../lib/auth.js';
import { writeLastAuthMethod } from './account-day.js';
import { track } from '../lib/analytics.js';
import { safeNextPath } from '../lib/safe-next.js';
import { ensureSession } from '../lib/session.js';

/** Landing after magic-link callback when BA redirects into the SPA. */
export function AuthMagic() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNextPath(params.get('next'), '/');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        await ensureSession().catch(() => undefined);
        let user = await afterAuthSuccess();
        if (!user) {
          await new Promise((r) => setTimeout(r, 400));
          user = await afterAuthSuccess();
        }
        if (cancelled) return;
        if (user) {
          writeLastAuthMethod(window.localStorage, 'magic');
          track('auth.magic_ok');
          navigate(next, { replace: true });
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
  }, [navigate, next]);

  return (
    <div className="auth-page">
      <BrandHomeLink back className="auth-page__back encore-focus-ring encore-enter--soft" />
      <h1 className="auth-page__title encore-enter--brand">Signing in…</h1>
      {error ? (
        <p className="auth-page__error encore-enter" role="alert">
          {error}
        </p>
      ) : (
        <p className="auth-page__lead encore-enter encore-enter-delay-1">
          Finishing your magic link sign-in.
        </p>
      )}
      {error ? (
        <p className="auth-page__footer">
          <Link to="/auth">Back to sign in</Link>
        </p>
      ) : null}
    </div>
  );
}
