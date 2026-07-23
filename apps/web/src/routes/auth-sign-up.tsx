import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { PasswordField } from '../components/password-field.js';
import { signUpWithPassword } from '../lib/auth.js';
import { ensureSession } from '../lib/session.js';

export function AuthSignUp() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [status, setStatus] = useState<'idle' | 'busy' | 'sent' | 'error'>('idle');
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setStatus('busy');
    setError(null);
    try {
      await ensureSession().catch(() => undefined);
      await signUpWithPassword(email.trim(), password, name.trim() || undefined);
      setStatus('sent');
    } catch (err) {
      setStatus('error');
      setError(err instanceof Error ? err.message : 'Sign-up failed');
    }
  }

  return (
    <div className="auth-page">
      <Link to="/" className="auth-page__back encore-focus-ring encore-enter--soft">
        ← Encore
      </Link>
      <h1 className="auth-page__title encore-enter--brand">Create account</h1>
      <p className="auth-page__lead encore-enter encore-enter-delay-1">
        Confirm your email (from verify@encore.casa) before signing in with a password. Magic link
        also works once the account exists.
      </p>
      {status === 'sent' ? (
        <p className="auth-page__status encore-enter" role="status">
          Check your inbox to confirm your account, then{' '}
          <Link to="/auth">sign in</Link>.
        </p>
      ) : (
        <form
          className="auth-page__form encore-enter encore-enter-delay-2"
          onSubmit={(e) => void onSubmit(e)}
        >
          <label htmlFor="signup-name">Display name</label>
          <input
            id="signup-name"
            type="text"
            autoComplete="nickname"
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={status === 'busy'}
          />
          <label htmlFor="signup-email">Email</label>
          <input
            id="signup-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={status === 'busy'}
          />
          <PasswordField
            id="signup-password"
            label="Password"
            required
            minLength={8}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={status === 'busy'}
          />
          {error && (
            <p className="auth-page__error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="encore-focus-ring" disabled={status === 'busy'}>
            {status === 'busy' ? 'Creating…' : 'Create account'}
          </button>
        </form>
      )}
      <p className="auth-page__footer encore-enter encore-enter-delay-3">
        Already have an account? <Link to="/auth">Sign in</Link>
      </p>
    </div>
  );
}
