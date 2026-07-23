import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PasswordField } from '../components/password-field.js';
import { accountFetch, getAuthUser, signOut, type AuthUser } from '../lib/auth.js';
import { startSessionKeepalive } from '../lib/session-keepalive.js';

export function AccountPage() {
  const navigate = useNavigate();
  const [user, setUser] = useState<AuthUser | null | undefined>(undefined);
  const [name, setName] = useState('');
  const [sessions, setSessions] = useState<Record<string, unknown>[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [twoFactorBusy, setTwoFactorBusy] = useState(false);

  useEffect(() => {
    const stop = startSessionKeepalive();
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
    return stop;
  }, [navigate]);

  if (user === undefined) {
    return (
      <div className="auth-page">
        <p className="auth-page__status">Loading…</p>
      </div>
    );
  }
  if (!user) return null;

  async function onSaveName(e: FormEvent) {
    e.preventDefault();
    setErr(null);
    try {
      await accountFetch('/profile', { method: 'PATCH', body: JSON.stringify({ name }) });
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

  return (
    <div className="auth-page auth-page--wide">
      <Link to="/" className="auth-page__back encore-focus-ring">
        ← Encore
      </Link>
      <h1 className="auth-page__title">Account</h1>
      <p className="auth-page__lead">{user.email}</p>
      {msg && (
        <p className="auth-page__status" role="status">
          {msg}
        </p>
      )}
      {err && (
        <p className="auth-page__error" role="alert">
          {err}
        </p>
      )}

      <form className="auth-page__form" onSubmit={(e) => void onSaveName(e)}>
        <h2>Display name</h2>
        <label htmlFor="acct-name">Name</label>
        <input id="acct-name" value={name} onChange={(e) => setName(e.target.value)} required />
        <button type="submit" className="encore-focus-ring">
          Save name
        </button>
      </form>

      <form className="auth-page__form" onSubmit={(e) => void onPassword(e)}>
        <h2>Change password</h2>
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
        />
        <PasswordField
          id="acct-confirm"
          label="Confirm new password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          required
          minLength={8}
          autoComplete="new-password"
        />
        <button type="submit" className="encore-focus-ring">
          Update password
        </button>
      </form>

      <form className="auth-page__form" onSubmit={(e) => void onEmail(e)}>
        <h2>Change email</h2>
        <label htmlFor="acct-email">New email</label>
        <input
          id="acct-email"
          type="email"
          value={newEmail}
          onChange={(e) => setNewEmail(e.target.value)}
          required
        />
        <button type="submit" className="encore-focus-ring">
          Send confirmation
        </button>
      </form>

      <section className="auth-page__form">
        <h2>Sessions</h2>
        <ul className="admin-kpi-list">
          {sessions.map((s) => (
            <li key={String(s.id)}>
              <span className="admin-mono">{String(s.id).slice(0, 8)}</span> ·{' '}
              {String(s.updatedAt ?? s.createdAt)}
              <button
                type="button"
                className="encore-focus-ring"
                onClick={() =>
                  void accountFetch(`/sessions/${String(s.id)}`, { method: 'DELETE' })
                    .then(() => setSessions((prev) => prev.filter((x) => x.id !== s.id)))
                    .catch((ex: Error) => setErr(ex.message))
                }
              >
                Revoke
              </button>
            </li>
          ))}
        </ul>
        <button
          type="button"
          className="encore-focus-ring"
          onClick={() =>
            void accountFetch('/sessions/revoke-all', { method: 'POST' })
              .then(() => setSessions([]))
              .then(() => setMsg('All sessions revoked — sign in again'))
              .catch((ex: Error) => setErr(ex.message))
          }
        >
          Revoke all sessions
        </button>
      </section>

      <section className="auth-page__form">
        <h2>Two-factor &amp; passkeys (optional)</h2>
        <p className="auth-page__lead">
          Add a TOTP authenticator or a device passkey. Enter your current password above first when
          enabling TOTP.
        </p>
        <button
          type="button"
          className="encore-focus-ring"
          disabled={twoFactorBusy || !currentPassword}
          onClick={() => {
            setTwoFactorBusy(true);
            setErr(null);
            void import('../lib/auth-client.js')
              .then(({ authClient }) => authClient.twoFactor.enable({ password: currentPassword }))
              .then((res) => {
                if (res.error) throw new Error(res.error.message ?? '2FA enable failed');
                setMsg('Scan the authenticator QR / enter the secret from the API response UI');
              })
              .catch(() => setErr('Could not start 2FA — check current password'))
              .finally(() => setTwoFactorBusy(false));
          }}
        >
          {twoFactorBusy ? 'Starting…' : 'Enable TOTP'}
        </button>
        <button
          type="button"
          className="encore-focus-ring"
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
      </section>

      <section className="auth-page__form">
        <h2>Your data</h2>
        <button
          type="button"
          className="encore-focus-ring"
          onClick={() =>
            void accountFetch<Record<string, unknown>>('/export').then((data) => {
              const a = document.createElement('a');
              a.href = URL.createObjectURL(
                new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
              );
              a.download = 'encore-account-export.json';
              a.click();
              setMsg('Export downloaded');
            })
          }
        >
          Download my data
        </button>
        <button
          type="button"
          className="encore-focus-ring"
          onClick={() => {
            if (!confirm('Request account deletion? You can contact support during the grace period.'))
              return;
            void accountFetch('/delete', { method: 'POST' })
              .then(() => signOut())
              .then(() => navigate('/'))
              .catch((ex: Error) => setErr(ex.message));
          }}
        >
          Delete my account
        </button>
      </section>
    </div>
  );
}
