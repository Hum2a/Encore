import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { PasswordField } from '../components/password-field.js';
import { resetPassword } from '../lib/auth.js';

export function AuthReset() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get('token') ?? '';
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState<'idle' | 'busy' | 'error'>('idle');
  const [error, setError] = useState<string | null>(
    params.get('error') ? 'Invalid or expired reset link.' : token ? null : 'Missing reset token.',
  );

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!token) return;
    setStatus('busy');
    setError(null);
    try {
      await resetPassword(password, token);
      navigate('/auth', { replace: true });
    } catch (err) {
      setStatus('error');
      setError(err instanceof Error ? err.message : 'Could not reset password');
    }
  }

  return (
    <div className="auth-page">
      <Link to="/auth" className="auth-page__back encore-focus-ring encore-enter--soft">
        ← Sign in
      </Link>
      <h1 className="auth-page__title encore-enter--brand">Choose a new password</h1>
      {!token || (params.get('error') && status === 'idle') ? (
        <p className="auth-page__error encore-enter" role="alert">
          {error}
        </p>
      ) : (
        <form
          className="auth-page__form encore-enter encore-enter-delay-2"
          onSubmit={(e) => void onSubmit(e)}
        >
          <PasswordField
            id="reset-password"
            label="New password"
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
            {status === 'busy' ? 'Saving…' : 'Update password'}
          </button>
        </form>
      )}
    </div>
  );
}
