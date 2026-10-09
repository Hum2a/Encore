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

  useEffect(() => {
    void fetchAuthMeta().then(setMeta);
  }, []);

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
      await afterAuthSuccess();
      navigate(next, { replace: true });
    } catch (err) {
      setStatus('error');
      setError(err instanceof Error ? err.message : 'Sign-in failed');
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
    } catch (err) {
      setStatus('error');
      setError(err instanceof Error ? err.message : 'Could not send link');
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
        <p className="auth-page__status encore-enter" role="status">
          Check your inbox for a sign-in link from magic@encore.casa. It expires in 15 minutes.
        </p>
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
          />
          <TurnstileField siteKey={meta?.turnstileSiteKey} onToken={setTurnstileToken} />
          {error && (
            <p className="auth-page__error" role="alert">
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
                .catch((ex: Error) => setError(ex.message))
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
          />
          <TurnstileField siteKey={meta?.turnstileSiteKey} onToken={setTurnstileToken} />
          {error && (
            <p className="auth-page__error" role="alert">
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
