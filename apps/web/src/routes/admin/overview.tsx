import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { adminApi } from '../../lib/admin-api.js';
import { AdminPage } from './shell.js';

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

  return (
    <AdminPage title="Overview">
      <p className="admin-shell__muted">
        {String(data.environment)} · v{String(data.version)} · accounts{' '}
        {data.accountsEnabled ? 'on' : 'off'} · resend{' '}
        {data.resendConfigured ? 'configured' : 'missing'}
      </p>
      <div className="admin-kpi-grid">
        <div className="admin-kpi">
          <span>Users</span>
          <strong>{users.total}</strong>
        </div>
        <div className="admin-kpi">
          <span>Verified</span>
          <strong>{users.verified}</strong>
        </div>
        <div className="admin-kpi">
          <span>Staff</span>
          <strong>{users.staff}</strong>
        </div>
        <div className="admin-kpi">
          <span>Online</span>
          <strong>{String(data.onlineActive)}</strong>
        </div>
        <div className="admin-kpi">
          <span>Plays today</span>
          <strong>{plays.today}</strong>
        </div>
        <div className="admin-kpi">
          <span>Plays 7d</span>
          <strong>{plays.week}</strong>
        </div>
        <div className="admin-kpi">
          <span>Completed 7d</span>
          <strong>{plays.completedWeek}</strong>
        </div>
        <div className="admin-kpi">
          <span>Email 24h</span>
          <strong>{String(data.emailSent24h)}</strong>
        </div>
      </div>
      <p>
        <Link to="/admin/users">Users</Link> · <Link to="/admin/online">Online</Link> ·{' '}
        <Link to="/admin/analytics">Analytics</Link>
      </p>
    </AdminPage>
  );
}
