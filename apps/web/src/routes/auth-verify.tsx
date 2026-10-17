import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { BrandHomeLink } from '../components/brand-home-link.js';
import { afterAuthSuccess, getAuthUser } from '../lib/auth.js';
import { writeLastAuthMethod } from './account-day.js';
import { track } from '../lib/analytics.js';
import { ensureSession } from '../lib/session.js';

/**
 * Landing after email verification / BA redirect.
 * Better Auth completes verify on the API; this page claims guest progress and routes home.
 */
export function AuthVerify() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (params.get('error')) {
      setError(
        params.get('error') === 'invalid_token'
          ? 'Invalid or expired link.'
          : 'Verification failed.',
      );
      track('auth.verify_fail', { error: params.get('error') });
      return;
    }
    track('auth.verify_start');

    let cancelled = false;
    (async () => {
      try {
        await ensureSession().catch(() => undefined);
        const user = await afterAuthSuccess();
        if (!user) {
          // Wait briefly for cookie settle after BA redirect
          await new Promise((r) => setTimeout(r, 400));
          const again = await getAuthUser();
          if (!again) {
            if (!cancelled)
              setError('Not signed in yet. Open the link from your email again, or sign in.');
            return;
          }
        }
        writeLastAuthMethod(window.localStorage, 'password');
        track('auth.verify_ok');
        if (!cancelled) navigate('/', { replace: true });
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Verification failed');
          track('auth.verify_fail');
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [navigate, params]);

  return (
    <div className="auth-page">
      <BrandHomeLink back className="auth-page__back encore-focus-ring encore-enter--soft" />
      <h1 className="auth-page__title encore-enter--brand">
        {error ? 'Could not verify' : 'Confirming…'}
      </h1>
      {error ? (
        <>
          <p className="auth-page__error encore-enter encore-enter-delay-1" role="alert">
            {error}
          </p>
          <Link to="/auth" className="auth-page__link encore-enter encore-enter-delay-2">
            Back to sign in
          </Link>
        </>
      ) : (
        <p className="auth-page__status encore-enter encore-enter-delay-1" role="status">
          Finishing account confirmation and saving guest progress…
        </p>
      )}
    </div>
  );
}
