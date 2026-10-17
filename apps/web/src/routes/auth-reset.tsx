import { useEffect, useState, type FormEvent } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { BrandHomeLink } from '../components/brand-home-link.js';
import { PasswordField } from '../components/password-field.js';
import { TurnstileField } from '../components/turnstile-field.js';
import { fetchAuthMeta, resetPassword } from '../lib/auth.js';
import { PASSWORD_METER_NOTE, publicAuthFailure } from './account-day.js';

export function AuthReset() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const [token, setToken] = useState(() => params.get('token') ?? '');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [status, setStatus] = useState<'idle' | 'busy' | 'error'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState<string | undefined>();
  const [meta, setMeta] = useState<{
    accountsEnabled: boolean;
    turnstileSiteKey: string | null;
  } | null>(null);

  useEffect(() => {
    void fetchAuthMeta().then(setMeta);
  }, []);

  useEffect(() => {
    const t = params.get('token');
    if (!t) return;
    setToken(t);
    const next = new URLSearchParams(params);
    next.delete('token');
    setParams(next, { replace: true });
  }, [params, setParams]);

  if (meta && !meta.accountsEnabled) return <Navigate to="/" replace />;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!token) {
      setError('Missing reset token. Open the link from your email again.');
      setStatus('error');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match');
      setStatus('error');
      return;
    }
    setStatus('busy');
    setError(null);
    try {
      await resetPassword(password, token, { turnstileToken });
      navigate('/auth', { replace: true });
    } catch (err) {
      setStatus('error');
      setError(publicAuthFailure(err instanceof Error ? err.message : '', 'Reset failed'));
    }
  }

  return (
    <div className="auth-page">
      <BrandHomeLink back className="auth-page__back encore-focus-ring encore-enter--soft" />
      <h1 className="auth-page__title encore-enter--brand">Choose a new password</h1>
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
          showStrength
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? 'reset-error' : undefined}
        />
        <p className="auth-page__status">{PASSWORD_METER_NOTE}</p>
        <PasswordField
          id="reset-confirm"
          label="Confirm password"
          required
          minLength={8}
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          disabled={status === 'busy'}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? 'reset-error' : undefined}
        />
        <TurnstileField siteKey={meta?.turnstileSiteKey} onToken={setTurnstileToken} />
        {error && (
          <p id="reset-error" className="auth-page__error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="encore-focus-ring" disabled={status === 'busy'}>
          {status === 'busy' ? 'Saving…' : 'Update password'}
        </button>
      </form>
    </div>
  );
}
