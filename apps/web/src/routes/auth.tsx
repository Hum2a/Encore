import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { signInWithEmail } from '../lib/auth.js';
import { ensureSession } from '../lib/session.js';

export function AuthSignIn() {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setStatus('sending');
    setError(null);
    try {
      await ensureSession().catch(() => undefined);
      await signInWithEmail(email.trim());
      setStatus('sent');
    } catch (err) {
      setStatus('error');
      setError(err instanceof Error ? err.message : 'Could not send link');
    }
  }

  return (
    <div className="auth-page">
      <Link to="/" className="auth-page__back encore-focus-ring encore-enter--soft">
        ← Encore
      </Link>
      <h1 className="auth-page__title encore-enter--brand">Sign in</h1>
      <p className="auth-page__lead encore-enter encore-enter-delay-1">
        Guests can play anytime. Sign in with email to keep streaks and wins across devices.
      </p>
      {status === 'sent' ? (
        <p className="auth-page__status encore-enter encore-enter-delay-2" role="status">
          Check your inbox for a sign-in link. It expires in 15 minutes.
        </p>
      ) : (
        <form
          className="auth-page__form encore-enter encore-enter-delay-2"
          onSubmit={(e) => void onSubmit(e)}
        >
          <label htmlFor="auth-email">Email</label>
          <input
            id="auth-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={status === 'sending'}
          />
          {error && (
            <p className="auth-page__error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="encore-focus-ring" disabled={status === 'sending'}>
            {status === 'sending' ? 'Sending…' : 'Email me a link'}
          </button>
        </form>
      )}
    </div>
  );
}
