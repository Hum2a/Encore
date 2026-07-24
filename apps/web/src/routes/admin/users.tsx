import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ROLES } from '@encore/shared';
import { adminApi } from '../../lib/admin-api.js';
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
    if (!window.confirm(`Change role for ${email}?\n\n${fromRole} → ${next}`)) {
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
        <input
          type="search"
          placeholder="Search email"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="Search email"
        />
        <button type="submit" className="encore-focus-ring">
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
      <p className="admin-shell__muted">{total} users</p>
      <table className="admin-table">
        <thead>
          <tr>
            <th>Email</th>
            <th>Name</th>
            <th>Role</th>
            <th>Beta</th>
            <th>Verified</th>
            <th>Created</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {rows.map((u) => {
            const id = String(u.id);
            const email = String(u.email);
            const currentRole = String(u.role);
            const draft = drafts[id] ?? currentRole;
            const dirty = draft !== currentRole;
            const options = roleOptionsFor(currentRole);
            const canEdit = assignable.length > 0;
            const isBeta = Boolean(u.is_beta_tester);

            return (
              <tr key={id}>
                <td>
                  <Link to={`/admin/users/${id}`}>{email}</Link>
                </td>
                <td>{u.name ? String(u.name) : '-'}</td>
                <td>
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
                        className="encore-focus-ring"
                        disabled={!dirty || busyId === id}
                        onClick={() => void saveRole(id, email, currentRole)}
                      >
                        {busyId === id ? '…' : 'Save'}
                      </button>
                    </div>
                  ) : (
                    currentRole
                  )}
                </td>
                <td>
                  {isBeta ? (
                    <span className="admin-badge admin-badge--ok">beta</span>
                  ) : (
                    '-'
                  )}
                </td>
                <td>{u.email_verified ? 'yes' : 'no'}</td>
                <td>{String(u.created_at).slice(0, 10)}</td>
                <td>
                  <Link to={`/admin/users/${id}`}>Manage</Link>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </AdminPage>
  );
}
