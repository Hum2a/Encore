import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { BrandHomeLink } from '../components/brand-home-link.js';
import { PasswordField } from '../components/password-field.js';
import { TurnstileField } from '../components/turnstile-field.js';
import { fetchAuthMeta, resendVerificationEmail, signUpWithPassword } from '../lib/auth.js';
import { ensureSession } from '../lib/session.js';
import { PASSWORD_METER_NOTE, publicAuthFailure } from './account-day.js';

const RESEND_COOLDOWN_MS = 60_000;

export function AuthSignUp() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [name, setName] = useState('');
  const [status, setStatus] = useState<'idle' | 'busy' | 'sent' | 'error'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [resendBusy, setResendBusy] = useState(false);
  const [resendMsg, setResendMsg] = useState<string | null>(null);
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [turnstileToken, setTurnstileToken] = useState<string | undefined>();
  const [meta, setMeta] = useState<{
    accountsEnabled: boolean;
    turnstileSiteKey: string | null;
  } | null>(null);

  useEffect(() => {
    void fetchAuthMeta().then(setMeta);
  }, []);

  useEffect(() => {
    if (status !== 'sent' || cooldownUntil <= Date.now()) return;
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [status, cooldownUntil]);

  const cooldownSec = Math.max(0, Math.ceil((cooldownUntil - now) / 1000));
  const canResend = status === 'sent' && cooldownSec === 0 && !resendBusy;

  if (meta && !meta.accountsEnabled) return <Navigate to="/" replace />;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setStatus('busy');
    setError(null);
    setResendMsg(null);
    if (password !== confirm) {
      setStatus('error');
      setError('Passwords do not match');
      return;
    }
    try {
      await ensureSession().catch(() => undefined);
      const trimmed = email.trim();
      await signUpWithPassword(trimmed, password, name.trim() || undefined, { turnstileToken });
      setEmail(trimmed);
      setStatus('sent');
      setCooldownUntil(Date.now() + RESEND_COOLDOWN_MS);
      setNow(Date.now());
    } catch (err) {
      setStatus('error');
      setError(publicAuthFailure(err instanceof Error ? err.message : '', 'Sign-up failed'));
    }
  }

  async function onResend() {
    if (!canResend) return;
    setResendBusy(true);
    setResendMsg(null);
    setError(null);
    try {
      await resendVerificationEmail(email.trim());
      setResendMsg('Verification email sent again. Check your inbox (and spam).');
      setCooldownUntil(Date.now() + RESEND_COOLDOWN_MS);
      setNow(Date.now());
    } catch (err) {
      setError(
        publicAuthFailure(
          err instanceof Error ? err.message : '',
          'Could not resend verification email',
        ),
      );
    } finally {
      setResendBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <BrandHomeLink back className="auth-page__back encore-focus-ring encore-enter--soft" />
      <h1 className="auth-page__title encore-enter--brand">Create account</h1>
      <p className="auth-page__lead encore-enter encore-enter-delay-1">
        Confirm your email (from verify@encore.casa) before signing in with a password. Magic link
        also works once the account exists.
      </p>
      {status === 'sent' ? (
        <div className="auth-page__sent encore-enter">
          <p className="auth-page__status" role="status">
            Check your inbox to confirm your account, then <Link to="/auth">sign in</Link>.
          </p>
          {resendMsg && (
            <p className="auth-page__status" role="status">
              {resendMsg}
            </p>
          )}
          {error && (
            <p className="auth-page__error" role="alert">
              {error}
            </p>
          )}
          <button
            type="button"
            className="auth-page__secondary encore-focus-ring"
            disabled={!canResend}
            onClick={() => void onResend()}
          >
            {resendBusy
              ? 'Sending…'
              : cooldownSec > 0
                ? `Resend available in ${cooldownSec}s`
                : 'Resend verification email'}
          </button>
        </div>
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
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'signup-error' : undefined}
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
            showStrength
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'signup-error' : undefined}
          />
          <p className="auth-page__status">{PASSWORD_METER_NOTE}</p>
          <PasswordField
            id="signup-confirm"
            label="Confirm password"
            required
            minLength={8}
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            disabled={status === 'busy'}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'signup-error' : undefined}
          />
          <TurnstileField siteKey={meta?.turnstileSiteKey} onToken={setTurnstileToken} />
          {error && (
            <p id="signup-error" className="auth-page__error" role="alert">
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
        {' · '}
        <Link to="/privacy">Privacy</Link>
      </p>
    </div>
  );
}
