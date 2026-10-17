import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BrandHomeLink } from '../components/brand-home-link.js';
import { PasswordField } from '../components/password-field.js';
import { accountFetch, getAuthUser, signOut, type AuthUser } from '../lib/auth.js';
import { fetchEntitlement, openBillingPortal, startPremiumCheckout } from '../lib/billing-api.js';
import { fetchLeaderboardProfile, updateLeaderboardProfile } from '../lib/leaderboard-api.js';
import { getLastProgressSyncAt } from '../lib/progress-sync.js';
import type { BillingEntitlement, LeaderboardProfile } from '@encore/shared';
import {
  BILLING_PORTAL_ERROR,
  DELETE_GRACE_CHECKLIST,
  EXPORT_FILE_CONTENTS,
  GENERATE_MORE_UNLOCKS,
  PASSWORD_METER_NOTE,
  deviceLabelFromUserAgent,
  formatLastSeen,
  lastSyncedCopy,
  revokeDeviceConfirm,
  thisDeviceSessionId,
  trialDaysRemaining,
  trialRemainingLabel,
  type SessionDeviceRow,
} from './account-day.js';
import './account-day.css';

function sessionRows(sessions: Record<string, unknown>[]): SessionDeviceRow[] {
  return sessions.map((s) => ({
    id: String(s.id),
    userAgent: typeof s.userAgent === 'string' ? s.userAgent : null,
    updatedAt: s.updatedAt == null ? null : String(s.updatedAt),
    createdAt: s.createdAt == null ? null : String(s.createdAt),
  }));
}

function trialCardCopy(trialEndsAt: string): string {
  const days = trialDaysRemaining(trialEndsAt, Date.now());
  const until = new Date(trialEndsAt).toLocaleDateString();
  if (days == null) return `Trial active until ${until}.`;
  return `${trialRemainingLabel(days)} Until ${until}.`;
}

function avatarLetter(user: AuthUser): string {
  const fromName = user.name?.trim()?.[0];
  if (fromName) return fromName.toUpperCase();
  return (user.email?.[0] ?? '?').toUpperCase();
}

export function AccountPage() {
  const navigate = useNavigate();
  const [user, setUser] = useState<AuthUser | null | undefined>(undefined);
  const [name, setName] = useState('');
  const [sessions, setSessions] = useState<Record<string, unknown>[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [currentPassword, setCurrentPassword] = useState('');
  const [totpPassword, setTotpPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [twoFactorBusy, setTwoFactorBusy] = useState(false);
  const [lbProfile, setLbProfile] = useState<LeaderboardProfile | null>(null);
  const [lbName, setLbName] = useState('');
  const [lbOptIn, setLbOptIn] = useState(false);
  const [entitlement, setEntitlement] = useState<BillingEntitlement | null>(null);
  const [billingBusy, setBillingBusy] = useState(false);
  const [portalError, setPortalError] = useState<string | null>(null);
  const [syncBusy, setSyncBusy] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [navigatorUa, setNavigatorUa] = useState('');

  useEffect(() => {
    void getAuthUser()
      .then((u) => {
        setUser(u);
        if (!u) navigate('/auth?next=/account', { replace: true });
        else setName(u.name);
      })
      .catch(() => navigate('/auth?next=/account', { replace: true }));
    void accountFetch<{ sessions: Record<string, unknown>[] }>('/sessions')
      .then((r) => setSessions(r.sessions))
      .catch(() => undefined);
    void fetchLeaderboardProfile()
      .then((p) => {
        setLbProfile(p);
        setLbName(p.displayName);
        setLbOptIn(p.optIn);
      })
      .catch(() => undefined);
    void fetchEntitlement()
      .then(setEntitlement)
      .catch(() => undefined);
    setLastSyncedAt(getLastProgressSyncAt());
    setNavigatorUa(navigator.userAgent);
  }, [navigate]);

  if (user === undefined) {
    return (
      <div className="account-page">
        <p className="account-page__loading encore-enter--soft" role="status">
          Loading account…
        </p>
      </div>
    );
  }
  if (!user) return null;

  async function onSaveName(e: FormEvent) {
    e.preventDefault();
    setErr(null);
    try {
      await accountFetch('/profile', { method: 'PATCH', body: JSON.stringify({ name }) });
      setUser((prev) => (prev ? { ...prev, name } : prev));
      setMsg('Display name updated');
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Update failed');
    }
  }

  async function onPassword(e: FormEvent) {
    e.preventDefault();
    setErr(null);
    if (newPassword !== confirmPassword) {
      setErr('Passwords do not match');
      return;
    }
    try {
      await accountFetch('/password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setMsg('Password changed');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Password change failed');
    }
  }

  async function onEmail(e: FormEvent) {
    e.preventDefault();
    setErr(null);
    try {
      await accountFetch('/email-change', {
        method: 'POST',
        body: JSON.stringify({ newEmail }),
      });
      setMsg('Check your inbox to confirm the new email');
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Email change failed');
    }
  }

  function openPortal() {
    setBillingBusy(true);
    setPortalError(null);
    void openBillingPortal()
      .then((url) => {
        window.location.href = url;
      })
      .catch(() => {
        setPortalError(BILLING_PORTAL_ERROR);
        setBillingBusy(false);
      });
  }

  async function onLeaderboard(e: FormEvent) {
    e.preventDefault();
    setErr(null);
    try {
      const profile = await updateLeaderboardProfile({
        displayName: lbName,
        optIn: lbOptIn,
      });
      setLbProfile(profile);
      setLbName(profile.displayName);
      setLbOptIn(profile.optIn);
      setMsg(profile.optIn ? 'Leaderboard profile saved' : 'Opted out - rankings removed');
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Leaderboard update failed');
    }
  }

  const thisDeviceId = thisDeviceSessionId(sessionRows(sessions), navigatorUa);

  return (
    <div className="account-page">
      <header className="account-page__hero encore-enter">
        <div className="account-page__hero-top">
          <BrandHomeLink back className="account-page__back encore-focus-ring" />
          <button
            type="button"
            className="account-page__signout encore-focus-ring"
            onClick={() =>
              void signOut()
                .then(() => navigate('/'))
                .catch((ex: Error) => setErr(ex.message))
            }
          >
            Sign out
          </button>
        </div>
        <div className="account-page__identity">
          <div className="account-page__avatar" aria-hidden="true">
            {avatarLetter(user)}
          </div>
          <div className="account-page__identity-text">
            <h1 className="account-page__title">{user.name?.trim() || 'Account'}</h1>
            <p className="account-page__email">
              {user.email}
              {user.emailVerified ? (
                <span className="account-page__badge">Verified</span>
              ) : (
                <span className="account-page__badge account-page__badge--warn">Unverified</span>
              )}
            </p>
          </div>
        </div>
      </header>

      {entitlement?.billingEnabled ? (
        <section
          className="account-card encore-enter encore-enter-delay-1"
          aria-labelledby="billing-heading"
        >
          <h2 id="billing-heading" className="account-card__title">
            Premium
          </h2>
          <p className="account-card__lede">
            {entitlement.entitled
              ? entitlement.status === 'trialing' && entitlement.trialEndsAt
                ? trialCardCopy(entitlement.trialEndsAt)
                : 'Encore Premium is active.'
              : `7 days free, then £1.99/month. ${GENERATE_MORE_UNLOCKS}`}
          </p>
          {portalError ? (
            <div className="account-day-portal">
              <p className="account-day-note" role="alert">
                {portalError}
              </p>
              <button
                type="button"
                className="account-card__btn encore-focus-ring"
                disabled={billingBusy}
                onClick={() => openPortal()}
              >
                Try again
              </button>
            </div>
          ) : null}
          <div className="account-card__actions">
            {entitlement.entitled ? (
              <button
                type="button"
                className="account-card__btn encore-focus-ring"
                disabled={billingBusy}
                onClick={() => openPortal()}
              >
                Manage subscription
              </button>
            ) : (
              <button
                type="button"
                className="account-card__btn encore-focus-ring"
                disabled={billingBusy}
                onClick={() => {
                  setBillingBusy(true);
                  void startPremiumCheckout()
                    .then((url) => {
                      window.location.href = url;
                    })
                    .catch((ex: Error) => {
                      setErr(ex.message);
                      setBillingBusy(false);
                    });
                }}
              >
                Start free trial
              </button>
            )}
            <Link to="/premium" className="account-card__link encore-focus-ring">
              Learn more
            </Link>
          </div>
        </section>
      ) : null}

      {(msg || err) && (
        <div
          className={`account-page__toast encore-enter encore-enter-delay-1${err ? ' account-page__toast--error' : ''}`}
          role={err ? 'alert' : 'status'}
        >
          <p>{err ?? msg}</p>
          <button
            type="button"
            className="account-page__toast-dismiss encore-focus-ring"
            aria-label="Dismiss"
            onClick={() => {
              setMsg(null);
              setErr(null);
            }}
          >
            ×
          </button>
        </div>
      )}

      <nav
        className="account-page__nav encore-enter encore-enter-delay-1"
        aria-label="Account sections"
      >
        <a className="account-chip encore-focus-ring" href="#profile">
          Profile
        </a>
        <a className="account-chip encore-focus-ring" href="#leaderboard">
          Leaderboard
        </a>
        <a className="account-chip encore-focus-ring" href="#security">
          Security
        </a>
        <a className="account-chip encore-focus-ring" href="#sessions">
          Sessions
        </a>
        <a className="account-chip encore-focus-ring" href="#protect">
          Protect
        </a>
        <a className="account-chip encore-focus-ring" href="#data">
          Your data
        </a>
        <Link className="account-chip encore-focus-ring" to="/whats-new">
          What's New
        </Link>
        <Link className="account-chip encore-focus-ring" to="/privacy">
          Privacy
        </Link>
        <Link className="account-chip encore-focus-ring" to="/terms">
          Terms
        </Link>
      </nav>

      <div className="account-page__grid">
        <section id="profile" className="account-card encore-enter encore-enter-delay-2">
          <h2 className="account-card__title">Profile</h2>
          <p className="account-card__lede">How you appear across Encore.</p>
          <form className="account-card__form" onSubmit={(e) => void onSaveName(e)}>
            <label htmlFor="acct-name">Display name</label>
            <input
              id="acct-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              autoComplete="nickname"
            />
            <div className="account-card__actions">
              <button type="submit" className="account-btn account-btn--primary encore-focus-ring">
                Save name
              </button>
            </div>
          </form>
          <aside className="account-day-home" aria-label="Display name preview">
            <p className="account-day-home__kicker">Home preview</p>
            <p className="account-day-home__name">{name.trim() || 'Player'}</p>
            <p className="account-day-home__meta">Account</p>
          </aside>
          <form className="account-card__form" onSubmit={(e) => void onEmail(e)}>
            <label htmlFor="acct-email">New email</label>
            <input
              id="acct-email"
              type="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              required
              autoComplete="email"
              placeholder={user.email}
            />
            <div className="account-card__actions">
              <button type="submit" className="account-btn encore-focus-ring">
                Send confirmation
              </button>
            </div>
          </form>
        </section>

        <section id="leaderboard" className="account-card encore-enter encore-enter-delay-2">
          <h2 className="account-card__title">Leaderboard</h2>
          <p className="account-card__lede">
            Opt in to appear on Global and Friends boards for daily puzzles. Practice never ranks.
          </p>
          <form className="account-card__form" onSubmit={(e) => void onLeaderboard(e)}>
            <label htmlFor="lb-display">Public display name</label>
            <input
              id="lb-display"
              value={lbName}
              onChange={(e) => setLbName(e.target.value)}
              maxLength={40}
              placeholder="Player"
              autoComplete="nickname"
            />
            <label className="account-card__check" htmlFor="lb-optin">
              <input
                id="lb-optin"
                type="checkbox"
                checked={lbOptIn}
                onChange={(e) => setLbOptIn(e.target.checked)}
              />
              Show me on leaderboards
            </label>
            {lbProfile?.optedAt ? (
              <p className="account-card__empty">
                Opted in {new Date(lbProfile.optedAt).toLocaleDateString()}
              </p>
            ) : null}
            <div className="account-card__actions">
              <button type="submit" className="account-btn account-btn--primary encore-focus-ring">
                Save leaderboard
              </button>
              <Link to="/stitch/leaderboard" className="account-btn encore-focus-ring">
                View boards
              </Link>
            </div>
          </form>
        </section>

        <section id="security" className="account-card encore-enter encore-enter-delay-3">
          <h2 className="account-card__title">Security</h2>
          <p className="account-card__lede">Update your password. Use a unique passphrase.</p>
          <form className="account-card__form" onSubmit={(e) => void onPassword(e)}>
            <PasswordField
              id="acct-cur"
              label="Current password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
              autoComplete="current-password"
            />
            <PasswordField
              id="acct-new"
              label="New password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              minLength={8}
              autoComplete="new-password"
              showStrength
            />
            <p className="account-day-note">{PASSWORD_METER_NOTE}</p>
            <PasswordField
              id="acct-confirm"
              label="Confirm new password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              minLength={8}
              autoComplete="new-password"
            />
            <div className="account-card__actions">
              <button type="submit" className="account-btn account-btn--primary encore-focus-ring">
                Update password
              </button>
            </div>
          </form>
        </section>

        <section id="sessions" className="account-card encore-enter encore-enter-delay-4">
          <h2 className="account-card__title">Sessions</h2>
          <p className="account-card__lede">Devices signed into your account.</p>
          {sessions.length === 0 ? (
            <p className="account-card__empty encore-empty">No active sessions listed.</p>
          ) : (
            <ul className="account-sessions">
              {sessions.map((s) => {
                const row: SessionDeviceRow = {
                  id: String(s.id),
                  userAgent: typeof s.userAgent === 'string' ? s.userAgent : null,
                  updatedAt: s.updatedAt == null ? null : String(s.updatedAt),
                  createdAt: s.createdAt == null ? null : String(s.createdAt),
                };
                const label = deviceLabelFromUserAgent(row.userAgent);
                const here = thisDeviceId === row.id;
                return (
                  <li key={row.id} className="account-session">
                    <div className="account-session__meta">
                      <span className="account-session__id">
                        {label}
                        {here ? <span className="account-day-badge">This device</span> : null}
                      </span>
                      <span className="account-session__time">
                        {formatLastSeen(s.updatedAt ?? s.createdAt)}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="account-btn account-btn--ghost encore-focus-ring"
                      onClick={() => {
                        if (!window.confirm(revokeDeviceConfirm(label))) return;
                        void accountFetch(`/sessions/${row.id}`, { method: 'DELETE' })
                          .then(() => setSessions((prev) => prev.filter((x) => x.id !== s.id)))
                          .catch((ex: Error) => setErr(ex.message));
                      }}
                    >
                      Revoke
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <div className="account-card__actions">
            <button
              type="button"
              className="account-btn account-btn--secondary encore-focus-ring"
              onClick={() =>
                void accountFetch('/sessions/revoke-all', { method: 'POST' })
                  .then(() => setSessions([]))
                  .then(() => setMsg('All sessions revoked - sign in again'))
                  .catch((ex: Error) => setErr(ex.message))
              }
            >
              Revoke all sessions
            </button>
          </div>
        </section>

        <section id="protect" className="account-card encore-enter encore-enter-delay-5">
          <h2 className="account-card__title">Protect account</h2>
          <p className="account-card__lede">
            Optional TOTP authenticator or a device passkey for stronger sign-in.
          </p>
          <div className="account-card__form">
            <PasswordField
              id="acct-totp-pw"
              label="Current password (for TOTP)"
              value={totpPassword}
              onChange={(e) => setTotpPassword(e.target.value)}
              autoComplete="current-password"
            />
            <div className="account-card__actions account-card__actions--stack">
              <button
                type="button"
                className="account-btn account-btn--primary encore-focus-ring"
                disabled={twoFactorBusy || !totpPassword}
                onClick={() => {
                  setTwoFactorBusy(true);
                  setErr(null);
                  void import('../lib/auth-client.js')
                    .then(({ authClient }) =>
                      authClient.twoFactor.enable({ password: totpPassword }),
                    )
                    .then((res) => {
                      if (res.error) throw new Error(res.error.message ?? '2FA enable failed');
                      setMsg('TOTP enabled - finish setup in your authenticator app');
                      setTotpPassword('');
                    })
                    .catch(() => setErr('Could not start 2FA - check current password'))
                    .finally(() => setTwoFactorBusy(false));
                }}
              >
                {twoFactorBusy ? 'Starting…' : 'Enable TOTP'}
              </button>
              <button
                type="button"
                className="account-btn encore-focus-ring"
                onClick={() => {
                  setErr(null);
                  void import('../lib/auth-client.js')
                    .then(({ authClient }) => authClient.passkey.addPasskey({ name: 'Encore' }))
                    .then((res) => {
                      if (res?.error) throw new Error(res.error.message ?? 'Passkey failed');
                      setMsg('Passkey registered on this device');
                    })
                    .catch(() => setErr('Could not register passkey on this device/browser'));
                }}
              >
                Add passkey
              </button>
            </div>
          </div>
        </section>

        <section
          id="data"
          className="account-card account-card--danger account-card--span encore-enter encore-enter-delay-6"
        >
          <h2 className="account-card__title">Your data</h2>
          <p className="account-card__lede">
            Sync catalogue clears and in-progress boards with your account, export a copy of your
            data, reset catalogue clears, or request deletion. See{' '}
            <Link to="/privacy">Privacy</Link> for how Encore handles analytics and retention.
          </p>
          <p className="account-day-note">{lastSyncedCopy(lastSyncedAt)}</p>
          <p className="account-day-note">The download includes:</p>
          <ul className="account-day-list">
            {EXPORT_FILE_CONTENTS.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <p className="account-day-note">During the grace period you can still:</p>
          <ul className="account-day-list">
            {DELETE_GRACE_CHECKLIST.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <div className="account-card__actions account-card__actions--row">
            <button
              type="button"
              className="account-btn account-btn--primary encore-focus-ring"
              disabled={syncBusy}
              onClick={() => {
                setErr(null);
                setSyncBusy(true);
                void (async () => {
                  try {
                    const { syncProgressWithServer } = await import('../lib/progress-sync.js');
                    await syncProgressWithServer(user.id);
                    setLastSyncedAt(getLastProgressSyncAt());
                    setMsg('Progress synced with your account');
                  } catch (ex) {
                    setErr(ex instanceof Error ? ex.message : 'Sync failed');
                  } finally {
                    setSyncBusy(false);
                  }
                })();
              }}
            >
              {syncBusy ? 'Syncing…' : 'Sync progress'}
            </button>
            <button
              type="button"
              className="account-btn encore-focus-ring"
              onClick={() =>
                void accountFetch<Record<string, unknown>>('/export')
                  .then((data) => {
                    const a = document.createElement('a');
                    a.href = URL.createObjectURL(
                      new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
                    );
                    a.download = 'encore-account-export.json';
                    a.click();
                    setMsg('Export downloaded');
                  })
                  .catch((ex: Error) => setErr(ex.message))
              }
            >
              Download my data
            </button>
            <button
              type="button"
              className="account-btn encore-focus-ring"
              onClick={() => {
                if (
                  !confirm(
                    'Reset catalogue progress?\n\nThis clears puzzle clears and bonus catalogue entries on your account and this device. In-progress boards and streaks are kept.',
                  )
                ) {
                  return;
                }
                void (async () => {
                  try {
                    const { resetCatalogueProgressLocal, resetCatalogueProgressRemote } =
                      await import('../lib/progress-sync.js');
                    await resetCatalogueProgressRemote();
                    await resetCatalogueProgressLocal(user.id);
                    setMsg('Catalogue progress reset');
                  } catch (ex) {
                    setErr(ex instanceof Error ? ex.message : 'Reset failed');
                  }
                })();
              }}
            >
              Reset catalogue progress
            </button>
            <button
              type="button"
              className="account-btn account-btn--danger encore-focus-ring"
              onClick={() => {
                if (
                  !confirm(
                    'Request account deletion? You can contact support during the grace period.',
                  )
                )
                  return;
                void accountFetch('/delete', { method: 'POST' })
                  .then(() => signOut())
                  .then(() => navigate('/'))
                  .catch((ex: Error) => setErr(ex.message));
              }}
            >
              Delete my account
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
