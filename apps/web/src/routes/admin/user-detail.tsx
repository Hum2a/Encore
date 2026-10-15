import { useEffect, useState } from 'react';
import { Link, useOutletContext, useParams } from 'react-router-dom';
import { ROLES, type BillingEntitlement } from '@encore/shared';
import type { AuthUser } from '../../lib/auth-client.js';
import { adminApi } from '../../lib/admin-api.js';
import { formatWhen, statusBadgeClass } from './admin-ui.js';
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
  const [betaTester, setBetaTester] = useState(false);

  function reload() {
    void adminApi
      .user(id)
      .then((d) => {
        setData(d);
        const u = d.user as Record<string, unknown>;
        setRole(String(u.role));
        setBetaTester(Boolean(u.is_beta_tester));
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
          <Link to="/admin/users" className="admin-back">
            ← Users
          </Link>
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
  const displayName = user.name ? String(user.name) : null;
  const premiumEnds =
    premium?.renewsAt != null
      ? formatWhen(premium.renewsAt)
      : premium?.entitled && premium.source === 'comp'
        ? 'Until revoked'
        : '-';

  async function giftPremium(days: number | null) {
    const label =
      days == null
        ? 'lifetime (until revoked) complimentary Premium'
        : `${days}-day complimentary Premium`;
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
    if (
      !window.confirm(
        `Revoke complimentary Premium for ${String(user.email)}?\n\nStripe subscriptions are not affected.`,
      )
    ) {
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

  async function saveBeta(next: boolean) {
    const label = next ? 'grant beta tester access' : 'revoke beta tester access';
    if (!window.confirm(`${label} for ${String(user.email)}?`)) return;
    setBusy(true);
    setMsg(null);
    setErr(null);
    try {
      const res = await adminApi.setBeta(id, next);
      setBetaTester(res.isBetaTester);
      setData((prev) => {
        if (!prev) return prev;
        const u = { ...(prev.user as Record<string, unknown>), is_beta_tester: res.isBetaTester };
        return { ...prev, user: u };
      });
      setMsg(next ? 'Beta tester access granted' : 'Beta tester access revoked');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Beta update failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminPage title={String(user.email)}>
      <div className="admin-user">
        <Link to="/admin/users" className="admin-back">
          ← Users
        </Link>

        <header className="admin-user__hero">
          <div className="admin-user__identity">
            {displayName && <p className="admin-user__name">{displayName}</p>}
            <p className="admin-user__meta">
              Joined {formatWhen(user.created_at)}
              {isSelf ? ' · your account' : ''}
            </p>
          </div>
          <div className="admin-user__badges">
            <span className={`admin-badge admin-badge--role-${currentRole}`}>{currentRole}</span>
            <span
              className={`admin-badge${user.email_verified ? ' admin-badge--ok' : ' admin-badge--warn'}`}
            >
              {user.email_verified ? 'Verified' : 'Unverified'}
            </span>
            <span className={`admin-badge${premium?.entitled ? ' admin-badge--premium' : ''}`}>
              {premium?.entitled ? 'Premium' : 'Free'}
            </span>
            {betaTester ? <span className="admin-badge admin-badge--ok">Beta</span> : null}
          </div>
        </header>

        <div className="admin-kpi-grid admin-user__kpis">
          <div className="admin-kpi">
            <span>Role</span>
            <strong>{currentRole}</strong>
          </div>
          <div className="admin-kpi">
            <span>Beta</span>
            <strong>{betaTester ? 'yes' : 'no'}</strong>
          </div>
          <div className="admin-kpi">
            <span>BA sessions</span>
            <strong>{String(data.baSessionCount)}</strong>
          </div>
          <div className="admin-kpi">
            <span>Premium</span>
            <strong>{premium?.entitled ? premium.plan : 'free'}</strong>
          </div>
        </div>

        {(err || msg) && (
          <div className="admin-user__flash" role="status">
            {err && <p className="admin-page__error">{err}</p>}
            {msg && !err && <p className="admin-flash--ok">{msg}</p>}
          </div>
        )}

        <div className="admin-user__grid">
          <section className="admin-panel">
            <div className="admin-panel__header">
              <h2 className="admin-panel__title">Account</h2>
              <p className="admin-panel__lede">Role, sessions, and verification.</p>
            </div>
            <div className="admin-toolbar">
              <label className="admin-field">
                <span className="admin-field__label">Role</span>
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
                className="admin-btn admin-btn--primary encore-focus-ring"
                disabled={!roleDirty || busy}
                onClick={() => void saveRole()}
              >
                {busy && roleDirty ? 'Saving…' : 'Save role'}
              </button>
            </div>
            <div className="admin-toolbar">
              <button
                type="button"
                className="admin-btn encore-focus-ring"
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
                className="admin-btn encore-focus-ring"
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
              <p className="admin-shell__muted">
                Avoid demoting yourself - you’d lose admin access.
              </p>
            )}
          </section>

          <section className="admin-panel">
            <div className="admin-panel__header">
              <h2 className="admin-panel__title">Beta tester</h2>
              <p className="admin-panel__lede">
                Explicit early-access membership. Staff roles do not grant this automatically.
              </p>
            </div>
            <div className="admin-toolbar">
              <button
                type="button"
                className={`admin-btn${betaTester ? '' : ' admin-btn--primary'} encore-focus-ring`}
                disabled={busy || betaTester}
                onClick={() => void saveBeta(true)}
              >
                Grant beta
              </button>
              <button
                type="button"
                className="admin-btn encore-focus-ring"
                disabled={busy || !betaTester}
                onClick={() => void saveBeta(false)}
              >
                Revoke beta
              </button>
            </div>
          </section>

          <section className="admin-panel">
            <div className="admin-panel__header">
              <h2 className="admin-panel__title">Premium</h2>
              <p className="admin-panel__lede">
                Complimentary gifts work even when Stripe billing is off. Paid subscriptions are not
                cancelled by revoke.
              </p>
            </div>
            <dl className="admin-dl admin-dl--compact">
              <dt>Entitled</dt>
              <dd>{premium?.entitled ? 'Yes' : 'No'}</dd>
              <dt>Status</dt>
              <dd>{premium?.status ?? 'none'}</dd>
              <dt>Ends</dt>
              <dd>{premiumEnds}</dd>
              <dt>Billing flag</dt>
              <dd>{premium?.billingEnabled ? 'On' : 'Off'}</dd>
            </dl>
            <div className="admin-product-tabs" role="group" aria-label="Gift duration">
              {[7, 30, 90].map((d) => (
                <button
                  key={d}
                  type="button"
                  className="admin-chip encore-focus-ring"
                  disabled={busy}
                  onClick={() => void giftPremium(d)}
                >
                  Gift {d}d
                </button>
              ))}
              <button
                type="button"
                className="admin-chip encore-focus-ring"
                disabled={busy}
                onClick={() => void giftPremium(null)}
              >
                Lifetime
              </button>
            </div>
            <div className="admin-toolbar">
              <label className="admin-field">
                <span className="admin-field__label">Custom days</span>
                <input
                  type="number"
                  min={1}
                  max={3650}
                  value={giftDays}
                  disabled={busy}
                  onChange={(e) => setGiftDays(e.target.value)}
                  className="admin-field__narrow"
                />
              </label>
              <button
                type="button"
                className="admin-btn admin-btn--primary encore-focus-ring"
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
                className="admin-btn admin-btn--danger encore-focus-ring"
                disabled={busy}
                onClick={() => void revokeComp()}
              >
                Revoke comp
              </button>
            </div>
          </section>

          <section className="admin-panel">
            <div className="admin-panel__header">
              <h2 className="admin-panel__title">Leaderboard</h2>
              <p className="admin-panel__lede">
                {lb
                  ? `${String(lb.displayName || '-')} · opt-in ${lb.optIn ? 'yes' : 'no'}${lb.hidden ? ' · hidden' : ''}`
                  : 'No leaderboard profile'}
              </p>
            </div>
            <div className="admin-toolbar">
              <button
                type="button"
                className="admin-btn encore-focus-ring"
                disabled={busy}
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
                className="admin-btn encore-focus-ring"
                disabled={busy}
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
                className="admin-btn admin-btn--danger encore-focus-ring"
                disabled={busy}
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
          </section>
        </div>

        <section className="admin-panel">
          <div className="admin-panel__header">
            <h2 className="admin-panel__title">Streaks</h2>
          </div>
          {streaks.length === 0 ? (
            <p className="admin-empty">No streaks yet.</p>
          ) : (
            <div className="admin-tile-grid">
              {streaks.map((s) => (
                <div key={String(s.id)} className="admin-tile">
                  <span className="admin-tile__label">{String(s.game_id)}</span>
                  <strong className="admin-tile__value">{String(s.current_streak)}</strong>
                  <span className="admin-tile__meta">
                    max {String(s.max_streak)} · last {String(s.last_completed_date ?? '-')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="admin-panel">
          <div className="admin-panel__header">
            <h2 className="admin-panel__title">Recent plays</h2>
          </div>
          {plays.length === 0 ? (
            <p className="admin-empty">No plays yet.</p>
          ) : (
            <ul className="admin-feed">
              {plays.map((p) => {
                const gameId = String(p.game_id);
                const status = String(p.status);
                return (
                  <li key={String(p.id)} className="admin-feed__item">
                    <div className="admin-feed__avatar admin-feed__avatar--game" aria-hidden>
                      {gameId.slice(0, 3)}
                    </div>
                    <div className="admin-feed__main">
                      <p className="admin-feed__title">{gameId}</p>
                      <p className="admin-feed__meta">
                        <span>{String(p.mode)}</span>
                        <span className="admin-feed__meta-sep" aria-hidden>
                          ·
                        </span>
                        <span className="admin-mono">{String(p.seed).slice(0, 12)}…</span>
                        <span className="admin-feed__meta-sep" aria-hidden>
                          ·
                        </span>
                        <span>{formatWhen(p.created_at, 16)}</span>
                      </p>
                    </div>
                    <div className="admin-feed__side">
                      <div className="admin-feed__badges">
                        <span className={statusBadgeClass(status)}>{status}</span>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </AdminPage>
  );
}
