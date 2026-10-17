import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { BrandHomeLink } from '../components/brand-home-link.js';
import { PasswordField } from '../components/password-field.js';
import { TurnstileField } from '../components/turnstile-field.js';
import {
  afterAuthSuccess,
  fetchAuthMeta,
  resendVerificationEmail,
  signInWithGoogle,
  signInWithMagicLink,
  signInWithPassword,
} from '../lib/auth.js';
import { safeNextPath } from '../lib/safe-next.js';
import { ensureSession } from '../lib/session.js';
import {
  CLAIM_ONCE_WARNING,
  lastAuthMethodCopy,
  magicInboxCopy,
  magicResendLabel,
  publicAuthFailure,
  readLastAuthMethod,
  writeLastAuthMethod,
  type AuthMethod,
} from './account-day.js';

const MAGIC_RESEND_COOLDOWN_MS = 60_000;

type Tab = 'password' | 'magic';

export function AuthSignIn() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNextPath(params.get('next'), '/');
  const [tab, setTab] = useState<Tab>('password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState<'idle' | 'busy' | 'sent' | 'error'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState<string | undefined>();
  const [meta, setMeta] = useState<{
    accountsEnabled: boolean;
    turnstileSiteKey: string | null;
    googleEnabled: boolean;
  } | null>(null);
  const [resendMsg, setResendMsg] = useState<string | null>(null);
  const [lastMethod] = useState<AuthMethod | null>(() =>
    typeof window === 'undefined' ? null : readLastAuthMethod(window.localStorage),
  );
  const [magicCooldownUntil, setMagicCooldownUntil] = useState(0);
  const [magicNow, setMagicNow] = useState(() => Date.now());
  const [magicResendBusy, setMagicResendBusy] = useState(false);

  useEffect(() => {
    void fetchAuthMeta().then(setMeta);
  }, []);

  useEffect(() => {
    if (status !== 'sent' || magicCooldownUntil <= Date.now()) return;
    const id = window.setInterval(() => setMagicNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [status, magicCooldownUntil]);

  const magicCooldownSec = Math.max(0, Math.ceil((magicCooldownUntil - magicNow) / 1000));

  if (meta && !meta.accountsEnabled) {
    return <Navigate to="/" replace />;
  }

  async function onPassword(e: FormEvent) {
    e.preventDefault();
    setStatus('busy');
    setError(null);
    try {
      await ensureSession().catch(() => undefined);
      await signInWithPassword(email.trim(), password, { turnstileToken, next });
      writeLastAuthMethod(window.localStorage, 'password');
      await afterAuthSuccess();
      navigate(next, { replace: true });
    } catch (err) {
      setStatus('error');
      setError(publicAuthFailure(err instanceof Error ? err.message : '', 'Sign-in failed'));
    }
  }

  async function onMagic(e: FormEvent) {
    e.preventDefault();
    setStatus('busy');
    setError(null);
    try {
      await ensureSession().catch(() => undefined);
      await signInWithMagicLink(email.trim(), { turnstileToken, next });
      setStatus('sent');
      setMagicCooldownUntil(Date.now() + MAGIC_RESEND_COOLDOWN_MS);
      setMagicNow(Date.now());
    } catch (err) {
      setStatus('error');
      setError(publicAuthFailure(err instanceof Error ? err.message : '', 'Could not send link'));
    }
  }

  async function onMagicResend() {
    if (magicCooldownSec > 0 || magicResendBusy) return;
    setMagicResendBusy(true);
    setError(null);
    try {
      await signInWithMagicLink(email.trim(), { turnstileToken, next });
      setMagicCooldownUntil(Date.now() + MAGIC_RESEND_COOLDOWN_MS);
      setMagicNow(Date.now());
    } catch (err) {
      setError(publicAuthFailure(err instanceof Error ? err.message : '', 'Could not send link'));
    } finally {
      setMagicResendBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <BrandHomeLink back className="auth-page__back encore-focus-ring encore-enter--soft" />
      <h1 className="auth-page__title encore-enter--brand">Sign in</h1>
      <p className="auth-page__lead encore-enter encore-enter-delay-1">
        Guests can play anytime. Sign in to keep streaks, catalogue clears, and in-progress boards
        across devices.
      </p>
      <p className="auth-page__status">{CLAIM_ONCE_WARNING}</p>
      {lastMethod ? (
        <p className="auth-page__status" role="status">
          {lastAuthMethodCopy(lastMethod)}
        </p>
      ) : null}

      {meta?.googleEnabled ? (
        <button
          type="button"
          className="auth-page__secondary encore-focus-ring encore-enter"
          onClick={() => void signInWithGoogle(next)}
        >
          Continue with Google
        </button>
      ) : null}

      <div
        className="auth-tabs encore-enter encore-enter-delay-1"
        role="tablist"
        aria-label="Sign-in method"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'password'}
          className={`auth-tabs__tab${tab === 'password' ? ' auth-tabs__tab--active' : ''}`}
          onClick={() => {
            setTab('password');
            setStatus('idle');
            setError(null);
          }}
        >
          Password
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'magic'}
          className={`auth-tabs__tab${tab === 'magic' ? ' auth-tabs__tab--active' : ''}`}
          onClick={() => {
            setTab('magic');
            setStatus('idle');
            setError(null);
          }}
        >
          Magic link
        </button>
      </div>

      {tab === 'magic' && status === 'sent' ? (
        <div className="auth-page__sent encore-enter">
          <p className="auth-page__status" role="status">
            {magicInboxCopy(email)}
          </p>
          {error && (
            <p className="auth-page__error" role="alert">
              {error}
            </p>
          )}
          <TurnstileField siteKey={meta?.turnstileSiteKey} onToken={setTurnstileToken} />
          <button
            type="button"
            className="auth-page__secondary encore-focus-ring"
            disabled={magicCooldownSec > 0 || magicResendBusy}
            onClick={() => void onMagicResend()}
          >
            {magicResendLabel(magicCooldownSec, magicResendBusy)}
          </button>
        </div>
      ) : tab === 'password' ? (
        <form
          className="auth-page__form encore-enter encore-enter-delay-2"
          onSubmit={(e) => void onPassword(e)}
        >
          <label htmlFor="auth-email">Email</label>
          <input
            id="auth-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={status === 'busy'}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'auth-password-error' : undefined}
          />
          <PasswordField
            id="auth-password"
            label="Password"
            required
            minLength={8}
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={status === 'busy'}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'auth-password-error' : undefined}
          />
          <TurnstileField siteKey={meta?.turnstileSiteKey} onToken={setTurnstileToken} />
          {error && (
            <p id="auth-password-error" className="auth-page__error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="encore-focus-ring" disabled={status === 'busy'}>
            {status === 'busy' ? 'Signing in…' : 'Sign in'}
          </button>
          <button
            type="button"
            className="auth-page__secondary encore-focus-ring"
            disabled={!email.trim() || status === 'busy'}
            onClick={() =>
              void resendVerificationEmail(email.trim())
                .then(() =>
                  setResendMsg('If the account needs verification, a new email was sent.'),
                )
                .catch((ex: Error) => setError(publicAuthFailure(ex.message, 'Could not resend')))
            }
          >
            Resend verification email
          </button>
          {resendMsg && (
            <p className="auth-page__status" role="status">
              {resendMsg}
            </p>
          )}
        </form>
      ) : (
        <form
          className="auth-page__form encore-enter encore-enter-delay-2"
          onSubmit={(e) => void onMagic(e)}
        >
          <label htmlFor="auth-magic-email">Email</label>
          <input
            id="auth-magic-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={status === 'busy'}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'auth-magic-error' : undefined}
          />
          <TurnstileField siteKey={meta?.turnstileSiteKey} onToken={setTurnstileToken} />
          {error && (
            <p id="auth-magic-error" className="auth-page__error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="encore-focus-ring" disabled={status === 'busy'}>
            {status === 'busy' ? 'Sending…' : 'Email me a link'}
          </button>
        </form>
      )}

      <p className="auth-page__footer encore-enter encore-enter-delay-3">
        <Link to="/auth/sign-up">Create an account</Link>
        {' · '}
        <Link to="/auth/forgot">Forgot password</Link>
        {' · '}
        <Link to="/privacy">Privacy</Link>
      </p>
    </div>
  );
}
