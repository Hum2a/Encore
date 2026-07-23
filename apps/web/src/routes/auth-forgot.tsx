import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { requestPasswordReset } from '../lib/auth.js';

export function AuthForgot() {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'busy' | 'sent' | 'error'>('idle');
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setStatus('busy');
    setError(null);
    try {
      await requestPasswordReset(email.trim());
      setStatus('sent');
    } catch (err) {
      setStatus('error');
      setError(err instanceof Error ? err.message : 'Could not send reset email');
    }
  }

  return (
    <div className="auth-page">
      <Link to="/auth" className="auth-page__back encore-focus-ring encore-enter--soft">
        ← Sign in
      </Link>
      <h1 className="auth-page__title encore-enter--brand">Forgot password</h1>
      <p className="auth-page__lead encore-enter encore-enter-delay-1">
        We&apos;ll email a reset link from reset@encore.casa if that account exists.
      </p>
      {status === 'sent' ? (
        <p className="auth-page__status encore-enter" role="status">
          If an account matches, check your inbox for a reset link.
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
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={status === 'busy'}
          />
          {error && (
            <p className="auth-page__error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="encore-focus-ring" disabled={status === 'busy'}>
            {status === 'busy' ? 'Sending…' : 'Send reset link'}
          </button>
        </form>
      )}
    </div>
  );
}
