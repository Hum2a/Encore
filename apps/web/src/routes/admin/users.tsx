import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ROLES } from '@encore/shared';
import { adminApi } from '../../lib/admin-api.js';
import { useAdminConfirm } from './admin-confirm.js';
import { formatWhen, initialFrom, roleBadgeClass } from './admin-ui.js';
import { AdminPage } from './shell.js';

export function AdminUsers() {
  const [q, setQ] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('');
  const [betaOnly, setBetaOnly] = useState(false);
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [total, setTotal] = useState(0);
  const [assignable, setAssignable] = useState<string[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const { ask, sheet } = useAdminConfirm();

  function load(search = q, role = roleFilter, beta = betaOnly) {
    setErr(null);
    const qs = new URLSearchParams({ limit: '50', offset: '0' });
    if (search.trim()) qs.set('q', search.trim());
    if (role) qs.set('role', role);
    if (beta) qs.set('beta', 'true');
    void adminApi
      .users(qs.toString())
      .then((r) => {
        setRows(r.users);
        setTotal(r.total);
        const next: Record<string, string> = {};
        for (const u of r.users) next[String(u.id)] = String(u.role);
        setDrafts(next);
      })
      .catch((e: Error) => setErr(e.message));
  }

  useEffect(() => {
    load('', '', false);
    void adminApi
      .assignableRoles()
      .then((r) => setAssignable(r.assignable))
      .catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function roleOptionsFor(current: string): string[] {
    const set = new Set<string>([...assignable, current]);
    return ROLES.filter((r) => set.has(r));
  }

  async function saveRole(userId: string, email: string, fromRole: string) {
    const next = drafts[userId] ?? fromRole;
    if (next === fromRole) return;
    const ok = await ask({
      title: 'Change role',
      body: `Change role for ${email} from ${fromRole} to ${next}?`,
      confirmLabel: 'Save role',
    });
    if (!ok) {
      setDrafts((d) => ({ ...d, [userId]: fromRole }));
      return;
    }
    setBusyId(userId);
    setMsg(null);
    setErr(null);
    try {
      await adminApi.setRole(userId, next);
      setMsg(`Updated ${email} → ${next}`);
      load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Role update failed');
      setDrafts((d) => ({ ...d, [userId]: fromRole }));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <AdminPage title="Users">
      <p className="admin-shell__muted">
        Search accounts, filter by role or beta testers, or change roles inline. Open a user for
        sessions, verification, beta access, and leaderboard controls.
      </p>
      <form
        className="admin-toolbar"
        onSubmit={(e) => {
          e.preventDefault();
          load();
        }}
      >
        <label className="admin-field">
          <span className="admin-field__label">Search by email</span>
          <input
            type="search"
            placeholder="Email address"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-label="Search by email"
          />
        </label>
        <button type="submit" className="admin-btn encore-focus-ring">
          Search
        </button>
      </form>

      <div className="admin-product-tabs" role="group" aria-label="Filter by role">
        <button
          type="button"
          className={`admin-chip${roleFilter === '' && !betaOnly ? ' admin-chip--active' : ''}`}
          onClick={() => {
            setRoleFilter('');
            setBetaOnly(false);
            load(q, '', false);
          }}
        >
          All
        </button>
        {ROLES.map((r) => (
          <button
            key={r}
            type="button"
            className={`admin-chip${roleFilter === r && !betaOnly ? ' admin-chip--active' : ''}`}
            onClick={() => {
              setRoleFilter(r);
              setBetaOnly(false);
              load(q, r, false);
            }}
          >
            {r}
          </button>
        ))}
        <button
          type="button"
          className={`admin-chip${betaOnly ? ' admin-chip--active' : ''}`}
          onClick={() => {
            setRoleFilter('');
            setBetaOnly(true);
            load(q, '', true);
          }}
        >
          beta
        </button>
      </div>

      {err && <p className="admin-page__error">{err}</p>}
      {msg && (
        <p className="admin-shell__muted" role="status">
          {msg}
        </p>
      )}
      <p className="admin-count">{total} users</p>

      {rows.length === 0 ? (
        <p className="admin-empty">No users match these filters.</p>
      ) : (
        <ul className="admin-feed">
          {rows.map((u) => {
            const id = String(u.id);
            const email = String(u.email);
            const name = u.name ? String(u.name) : null;
            const currentRole = String(u.role);
            const draft = drafts[id] ?? currentRole;
            const dirty = draft !== currentRole;
            const options = roleOptionsFor(currentRole);
            const canEdit = assignable.length > 0;
            const isBeta = Boolean(u.is_beta_tester);
            const verified = Boolean(u.email_verified);

            return (
              <li key={id} className="admin-feed__item">
                <div className="admin-feed__avatar" aria-hidden>
                  {initialFrom(name ?? email)}
                </div>
                <div className="admin-feed__main">
                  <p className="admin-feed__title">
                    <Link to={`/admin/users/${id}`}>{email}</Link>
                  </p>
                  <p className="admin-feed__meta">
                    {name ? <span>{name}</span> : <span>No display name</span>}
                    <span className="admin-feed__meta-sep" aria-hidden>
                      ·
                    </span>
                    <span>Joined {formatWhen(u.created_at, 10)}</span>
                    <span className="admin-feed__meta-sep" aria-hidden>
                      ·
                    </span>
                    <button
                      type="button"
                      className="admin-btn encore-focus-ring"
                      onClick={() => {
                        void navigator.clipboard.writeText(id).then(
                          () => setCopiedId(id),
                          () => setErr('Could not copy the user id'),
                        );
                      }}
                    >
                      {copiedId === id ? 'Copied id' : 'Copy id'}
                    </button>
                  </p>
                </div>
                <div className="admin-feed__side">
                  <div className="admin-feed__badges">
                    <span className={roleBadgeClass(currentRole)}>{currentRole}</span>
                    {isBeta && <span className="admin-badge admin-badge--ok">beta</span>}
                    <span className={verified ? 'admin-badge admin-badge--ok' : 'admin-badge'}>
                      {verified ? 'verified' : 'unverified'}
                    </span>
                  </div>
                  <div className="admin-feed__actions">
                    {canEdit ? (
                      <div className="admin-inline-role">
                        <select
                          aria-label={`Role for ${email}`}
                          value={draft}
                          disabled={busyId === id}
                          onChange={(e) => setDrafts((d) => ({ ...d, [id]: e.target.value }))}
                        >
                          {options.map((r) => (
                            <option
                              key={r}
                              value={r}
                              disabled={!assignable.includes(r) && r !== draft}
                            >
                              {r}
                              {!assignable.includes(r) ? ' (locked)' : ''}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          className="admin-btn encore-focus-ring"
                          disabled={!dirty || busyId === id}
                          onClick={() => void saveRole(id, email, currentRole)}
                        >
                          {busyId === id ? '…' : 'Save'}
                        </button>
                      </div>
                    ) : null}
                    <Link to={`/admin/users/${id}`} className="admin-btn encore-focus-ring">
                      Manage
                    </Link>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {sheet}
    </AdminPage>
  );
}
