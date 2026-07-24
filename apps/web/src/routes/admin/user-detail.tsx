import { useEffect, useState } from 'react';
import { Link, useOutletContext, useParams } from 'react-router-dom';
import { ROLES, type BillingEntitlement } from '@encore/shared';
import type { AuthUser } from '../../lib/auth-client.js';
import { adminApi } from '../../lib/admin-api.js';
import { AdminPage } from './shell.js';

export function AdminUserDetail() {
  const { id = '' } = useParams();
  const { user: actor } = useOutletContext<{ user: AuthUser }>();
  const [data, setData] = useState<Record<string, unknown> | null>(null);
  const [assignable, setAssignable] = useState<string[]>([]);
  const [role, setRole] = useState('user');
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [lb, setLb] = useState<Record<string, unknown> | null>(null);
  const [busy, setBusy] = useState(false);
  const [giftDays, setGiftDays] = useState('30');

  function reload() {
    void adminApi
      .user(id)
      .then((d) => {
        setData(d);
        const u = d.user as Record<string, unknown>;
        setRole(String(u.role));
      })
      .catch((e: Error) => setErr(e.message));
    void adminApi
      .leaderboardProfile(id)
      .then((p) => setLb(p as Record<string, unknown>))
      .catch(() => setLb(null));
  }

  useEffect(() => {
    setErr(null);
    setMsg(null);
    reload();
    void adminApi
      .assignableRoles()
      .then((r) => setAssignable(r.assignable))
      .catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (err && !data)
    return (
      <AdminPage title="User">
        <p className="admin-page__error">{err}</p>
        <p>
          <Link to="/admin/users">← Users</Link>
        </p>
      </AdminPage>
    );
  if (!data)
    return (
      <AdminPage title="User">
        <p className="admin-shell__muted">Loading…</p>
      </AdminPage>
    );

  const user = data.user as Record<string, unknown>;
  const plays = (data.plays as Record<string, unknown>[]) ?? [];
  const streaks = (data.streaks as Record<string, unknown>[]) ?? [];
  const premium = (data.premium as BillingEntitlement | undefined) ?? null;
  const currentRole = String(user.role);
  const roleOptions = ROLES.filter((r) => assignable.includes(r) || r === currentRole);
  const isSelf = actor.id === id;
  const roleDirty = role !== currentRole;

  async function giftPremium(days: number | null) {
    const label =
      days == null ? 'lifetime (until revoked) complimentary Premium' : `${days}-day complimentary Premium`;
    if (!window.confirm(`Gift ${label} to ${String(user.email)}?`)) return;
    setBusy(true);
    setMsg(null);
    setErr(null);
    try {
      const res = await adminApi.giftPremium(id, days);
      setData((prev) => (prev ? { ...prev, premium: res.premium } : prev));
      setMsg(
        days == null
          ? 'Gifted lifetime complimentary Premium'
          : `Gifted ${days}-day complimentary Premium`,
      );
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Gift failed');
    } finally {
      setBusy(false);
    }
  }

  async function revokeComp() {
    if (!window.confirm(`Revoke complimentary Premium for ${String(user.email)}?\n\nStripe subscriptions are not affected.`)) {
      return;
    }
    setBusy(true);
    setMsg(null);
    setErr(null);
    try {
      const res = await adminApi.revokePremium(id);
      setData((prev) => (prev ? { ...prev, premium: res.premium } : prev));
      setMsg('Complimentary Premium revoked');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Revoke failed');
    } finally {
      setBusy(false);
    }
  }

  async function saveRole() {
    if (!roleDirty) return;
    if (isSelf && role === 'user') {
      setErr('You cannot demote your own account to user (would lock you out of admin).');
      return;
    }
    if (!window.confirm(`Change role for ${String(user.email)}?\n\n${currentRole} → ${role}`)) {
      setRole(currentRole);
      return;
    }
    setBusy(true);
    setMsg(null);
    setErr(null);
    try {
      await adminApi.setRole(id, role);
      setMsg(`Role updated to ${role}`);
      reload();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Role update failed');
      setRole(currentRole);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminPage title={String(user.email)}>
      <p>
        <Link to="/admin/users">← Users</Link>
      </p>
      <dl className="admin-dl">
        <dt>Name</dt>
        <dd>{user.name ? String(user.name) : '-'}</dd>
        <dt>Role</dt>
        <dd>{currentRole}</dd>
        <dt>Verified</dt>
        <dd>{user.email_verified ? 'yes' : 'no'}</dd>
        <dt>BA sessions</dt>
        <dd>{String(data.baSessionCount)}</dd>
        <dt>Created</dt>
        <dd>{String(user.created_at).slice(0, 19)}</dd>
      </dl>

      <h2>Account</h2>
      <div className="admin-toolbar">
        <label>
          Role{' '}
          <select
            value={role}
            disabled={busy || assignable.length === 0}
            onChange={(e) => setRole(e.target.value)}
          >
            {roleOptions.map((r) => (
              <option key={r} value={r} disabled={!assignable.includes(r)}>
                {r}
                {!assignable.includes(r) ? ' (locked)' : ''}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="encore-focus-ring"
          disabled={!roleDirty || busy}
          onClick={() => void saveRole()}
        >
          {busy ? 'Saving…' : 'Save role'}
        </button>
        <button
          type="button"
          className="encore-focus-ring"
          disabled={busy}
          onClick={() => {
            void adminApi
              .revokeSessions(id)
              .then(() => {
                setMsg('Better Auth sessions revoked');
                reload();
              })
              .catch((e: Error) => setErr(e.message));
          }}
        >
          Revoke BA sessions
        </button>
        <button
          type="button"
          className="encore-focus-ring"
          disabled={busy || Boolean(user.email_verified)}
          onClick={() => {
            void adminApi
              .resendVerification(id)
              .then((r) => setMsg(`Resend: ${r.status}`))
              .catch((e: Error) => setErr(e.message));
          }}
        >
          Resend verify
        </button>
      </div>
      {isSelf && (
        <p className="admin-shell__muted">This is your account - avoid demoting yourself.</p>
      )}
      {err && <p className="admin-page__error">{err}</p>}
      {msg && (
        <p className="admin-shell__muted" role="status">
          {msg}
        </p>
      )}

      <h2>Premium</h2>
      <dl className="admin-dl">
        <dt>Entitled</dt>
        <dd>{premium?.entitled ? 'yes' : 'no'}</dd>
        <dt>Plan</dt>
        <dd>{premium?.plan ?? 'free'}</dd>
        <dt>Status</dt>
        <dd>{premium?.status ?? 'none'}</dd>
        <dt>Source</dt>
        <dd>{premium?.source ?? 'none'}</dd>
        <dt>Renews / ends</dt>
        <dd>
          {premium?.renewsAt
            ? String(premium.renewsAt).slice(0, 19)
            : premium?.entitled && premium.source === 'comp'
              ? 'until revoked'
              : '-'}
        </dd>
        <dt>Billing flag</dt>
        <dd>{premium?.billingEnabled ? 'on' : 'off'}</dd>
      </dl>
      <p className="admin-shell__muted">
        Complimentary gifts work even when Stripe billing is off. They do not cancel paid Stripe
        subscriptions.
      </p>
      <div className="admin-toolbar">
        <button
          type="button"
          className="encore-focus-ring"
          disabled={busy}
          onClick={() => void giftPremium(7)}
        >
          Gift 7 days
        </button>
        <button
          type="button"
          className="encore-focus-ring"
          disabled={busy}
          onClick={() => void giftPremium(30)}
        >
          Gift 30 days
        </button>
        <button
          type="button"
          className="encore-focus-ring"
          disabled={busy}
          onClick={() => void giftPremium(90)}
        >
          Gift 90 days
        </button>
        <button
          type="button"
          className="encore-focus-ring"
          disabled={busy}
          onClick={() => void giftPremium(null)}
        >
          Gift lifetime
        </button>
        <label>
          Days{' '}
          <input
            type="number"
            min={1}
            max={3650}
            value={giftDays}
            disabled={busy}
            onChange={(e) => setGiftDays(e.target.value)}
            style={{ width: '5rem' }}
          />
        </label>
        <button
          type="button"
          className="encore-focus-ring"
          disabled={busy}
          onClick={() => {
            const n = Number(giftDays);
            if (!Number.isFinite(n) || n < 1 || n > 3650) {
              setErr('Days must be between 1 and 3650');
              return;
            }
            void giftPremium(Math.floor(n));
          }}
        >
          Gift custom
        </button>
        <button
          type="button"
          className="encore-focus-ring"
          disabled={busy}
          onClick={() => void revokeComp()}
        >
          Revoke comp
        </button>
      </div>

      <h2>Leaderboard</h2>
      {lb ? (
        <p className="admin-shell__muted">
          {String(lb.displayName || '-')} · opt-in {lb.optIn ? 'yes' : 'no'}
          {lb.hidden ? ' · hidden' : ''}
        </p>
      ) : (
        <p className="admin-shell__muted">No leaderboard profile</p>
      )}
      <div className="admin-toolbar">
        <button
          type="button"
          className="encore-focus-ring"
          onClick={() =>
            void adminApi
              .leaderboardHide(id, true)
              .then(() => {
                setMsg('Hidden from boards');
                reload();
              })
              .catch((e: Error) => setErr(e.message))
          }
        >
          Hide on boards
        </button>
        <button
          type="button"
          className="encore-focus-ring"
          onClick={() =>
            void adminApi
              .leaderboardHide(id, false)
              .then(() => {
                setMsg('Unhidden');
                reload();
              })
              .catch((e: Error) => setErr(e.message))
          }
        >
          Unhide
        </button>
        <button
          type="button"
          className="encore-focus-ring"
          onClick={() => {
            if (!window.confirm('Force opt-out and purge rankings for this user?')) return;
            void adminApi
              .leaderboardForceOptOut(id)
              .then(() => {
                setMsg('Forced opt-out + rankings purged');
                reload();
              })
              .catch((e: Error) => setErr(e.message));
          }}
        >
          Force opt-out
        </button>
      </div>

      <h2>Streaks</h2>
      <table className="admin-table">
        <thead>
          <tr>
            <th>Game</th>
            <th>Current</th>
            <th>Max</th>
            <th>Last</th>
          </tr>
        </thead>
        <tbody>
          {streaks.map((s) => (
            <tr key={String(s.id)}>
              <td>{String(s.game_id)}</td>
              <td>{String(s.current_streak)}</td>
              <td>{String(s.max_streak)}</td>
              <td>{String(s.last_completed_date ?? '-')}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>Recent plays</h2>
      <table className="admin-table">
        <thead>
          <tr>
            <th>Game</th>
            <th>Mode</th>
            <th>Status</th>
            <th>Seed</th>
            <th>When</th>
          </tr>
        </thead>
        <tbody>
          {plays.map((p) => (
            <tr key={String(p.id)}>
              <td>{String(p.game_id)}</td>
              <td>{String(p.mode)}</td>
              <td>{String(p.status)}</td>
              <td className="admin-mono">{String(p.seed).slice(0, 12)}…</td>
              <td>{String(p.created_at).slice(0, 16)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </AdminPage>
  );
}
