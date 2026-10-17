import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { adminApi } from '../../lib/admin-api.js';
import { AdminPage } from './shell.js';

const QUICK_LINKS = [
  { to: '/admin/users', title: 'Users', blurb: 'Search, roles, beta' },
  { to: '/admin/online', title: 'Online', blurb: 'Active sessions' },
  { to: '/admin/plays', title: 'Plays', blurb: 'Recent attempts' },
  { to: '/admin/product', title: 'Product', blurb: 'Funnels and retention' },
  { to: '/admin/contact', title: 'Contact', blurb: 'Inbox and alerts' },
  { to: '/admin/email', title: 'Email', blurb: 'Transactional log' },
  { to: '/admin/dailies', title: 'Dailies', blurb: 'Calendar and overrides' },
  { to: '/admin/summit', title: 'Summit', blurb: 'Battles and verify' },
  { to: '/admin/pokemon', title: 'Pokémon', blurb: 'Frozen sets and pools' },
] as const;

export function AdminOverview() {
  const [data, setData] = useState<Record<string, unknown> | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    void adminApi
      .overview()
      .then(setData)
      .catch((e: Error) => setErr(e.message));
  }, []);

  if (err)
    return (
      <AdminPage title="Overview">
        <p className="admin-page__error">{err}</p>
      </AdminPage>
    );
  if (!data)
    return (
      <AdminPage title="Overview">
        <p className="admin-shell__muted">Loading…</p>
      </AdminPage>
    );

  const users = data.users as { total: number; verified: number; staff: number };
  const plays = data.plays as { today: number; week: number; completedWeek: number };
  const online = Number(data.onlineActive ?? 0);
  const email24h = Number(data.emailSent24h ?? 0);

  return (
    <AdminPage title="Overview">
      <p className="admin-shell__muted">
        {String(data.environment)} · v{String(data.version)} · accounts{' '}
        {data.accountsEnabled ? 'on' : 'off'} · resend{' '}
        {data.resendConfigured ? 'configured' : 'missing'}
      </p>

      <div className="admin-kpi-grid">
        <Link to="/admin/users" className="admin-kpi encore-focus-ring">
          <span>Users</span>
          <strong>{users.total}</strong>
        </Link>
        <Link to="/admin/users" className="admin-kpi admin-kpi--ok encore-focus-ring">
          <span>Verified</span>
          <strong>{users.verified}</strong>
        </Link>
        <Link to="/admin/users" className="admin-kpi encore-focus-ring">
          <span>Staff</span>
          <strong>{users.staff}</strong>
        </Link>
        <Link
          to="/admin/online"
          className={`admin-kpi encore-focus-ring${online > 0 ? ' admin-kpi--ok' : ''}`}
        >
          <span>Online</span>
          <strong>{online}</strong>
        </Link>
        <Link to="/admin/plays" className="admin-kpi encore-focus-ring">
          <span>Plays today</span>
          <strong>{plays.today}</strong>
        </Link>
        <Link to="/admin/plays" className="admin-kpi encore-focus-ring">
          <span>Plays 7d</span>
          <strong>{plays.week}</strong>
        </Link>
        <Link to="/admin/plays" className="admin-kpi admin-kpi--ok encore-focus-ring">
          <span>Completed 7d</span>
          <strong>{plays.completedWeek}</strong>
        </Link>
        <Link
          to="/admin/email"
          className={`admin-kpi encore-focus-ring${email24h === 0 ? ' admin-kpi--warn' : ''}`}
        >
          <span>Email 24h</span>
          <strong>{email24h}</strong>
        </Link>
      </div>

      <section className="admin-panel">
        <div className="admin-panel__header">
          <h2 className="admin-panel__title">Jump in</h2>
          <p className="admin-panel__lede">Common staff destinations.</p>
        </div>
        <div className="admin-quick-grid">
          {QUICK_LINKS.map((link) => (
            <Link key={link.to} to={link.to} className="admin-quick-card encore-focus-ring">
              <strong>{link.title}</strong>
              <span>{link.blurb}</span>
            </Link>
          ))}
        </div>
      </section>
    </AdminPage>
  );
}
