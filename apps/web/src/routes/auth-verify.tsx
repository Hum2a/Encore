import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { claimSession, markSignedIn, verifyEmail } from '../lib/auth.js';
import { ensureSession } from '../lib/session.js';

export function AuthVerify() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const email = params.get('email');
    const token = params.get('token');
    if (!email || !token) {
      setError('Missing email or token in the link.');
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        await ensureSession().catch(() => undefined);
        await verifyEmail(email, token);
        await claimSession();
        markSignedIn(email);
        if (!cancelled) navigate('/', { replace: true });
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Verification failed');
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [navigate, params]);

  return (
    <div className="auth-page">
      <Link to="/" className="auth-page__back encore-focus-ring encore-enter--soft">
        ← Encore
      </Link>
      <h1 className="auth-page__title encore-enter--brand">Signing in…</h1>
      {error ? (
        <>
          <p className="auth-page__error encore-enter encore-enter-delay-1" role="alert">
            {error}
          </p>
          <Link to="/auth" className="auth-page__link encore-enter encore-enter-delay-2">
            Request a new link
          </Link>
        </>
      ) : (
        <p className="auth-page__status encore-enter encore-enter-delay-1" role="status">
          Verifying your magic link and saving guest progress…
        </p>
      )}
    </div>
  );
}
