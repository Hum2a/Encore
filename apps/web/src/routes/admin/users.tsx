import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { adminApi } from '../../lib/admin-api.js';
import { AdminPage } from './shell.js';

export function AdminUsers() {
  const [q, setQ] = useState('');
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [total, setTotal] = useState(0);
  const [err, setErr] = useState<string | null>(null);

  function load(search = q) {
    const qs = new URLSearchParams({ limit: '50', offset: '0' });
    if (search.trim()) qs.set('q', search.trim());
    void adminApi
      .users(qs.toString())
      .then((r) => {
        setRows(r.users);
        setTotal(r.total);
      })
      .catch((e: Error) => setErr(e.message));
  }

  useEffect(() => {
    load('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <AdminPage title="Users">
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
      {err && <p className="admin-page__error">{err}</p>}
      <p className="admin-shell__muted">{total} users</p>
      <table className="admin-table">
        <thead>
          <tr>
            <th>Email</th>
            <th>Role</th>
            <th>Verified</th>
            <th>Created</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((u) => (
            <tr key={String(u.id)}>
              <td>
                <Link to={`/admin/users/${String(u.id)}`}>{String(u.email)}</Link>
              </td>
              <td>{String(u.role)}</td>
              <td>{u.email_verified ? 'yes' : 'no'}</td>
              <td>{String(u.created_at).slice(0, 10)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </AdminPage>
  );
}
