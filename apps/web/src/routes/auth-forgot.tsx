import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { BrandHomeLink } from '../components/brand-home-link.js';
import { TurnstileField } from '../components/turnstile-field.js';
import { fetchAuthMeta, requestPasswordReset } from '../lib/auth.js';
import { publicAuthFailure } from './account-day.js';

export function AuthForgot() {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'busy' | 'sent' | 'error'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState<string | undefined>();
  const [meta, setMeta] = useState<{
    accountsEnabled: boolean;
    turnstileSiteKey: string | null;
  } | null>(null);

  useEffect(() => {
    void fetchAuthMeta().then(setMeta);
  }, []);

  if (meta && !meta.accountsEnabled) return <Navigate to="/" replace />;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setStatus('busy');
    setError(null);
    try {
      await requestPasswordReset(email.trim(), { turnstileToken });
      setStatus('sent');
    } catch (err) {
      setStatus('error');
      setError(publicAuthFailure(err instanceof Error ? err.message : '', 'Request failed'));
    }
  }

  return (
    <div className="auth-page">
      <BrandHomeLink back className="auth-page__back encore-focus-ring encore-enter--soft" />
      <h1 className="auth-page__title encore-enter--brand">Reset password</h1>
      {status === 'sent' ? (
        <p className="auth-page__status encore-enter encore-enter-delay-1" role="status">
          If that email can receive mail, a reset link is on its way.
        </p>
      ) : (
        <form
          className="auth-page__form encore-enter encore-enter-delay-2"
          onSubmit={(e) => void onSubmit(e)}
        >
          <label htmlFor="forgot-email">Email</label>
          <input
            id="forgot-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={status === 'busy'}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'forgot-error' : undefined}
          />
          <TurnstileField siteKey={meta?.turnstileSiteKey} onToken={setTurnstileToken} />
          {error && (
            <p id="forgot-error" className="auth-page__error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="encore-focus-ring" disabled={status === 'busy'}>
            {status === 'busy' ? 'Sending…' : 'Email reset link'}
          </button>
        </form>
      )}
      <p className="auth-page__footer encore-enter encore-enter-delay-3">
        <Link to="/auth">Back to sign in</Link>
      </p>
    </div>
  );
}
