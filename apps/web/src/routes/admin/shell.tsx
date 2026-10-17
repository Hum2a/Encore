import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { getAuthUser } from '../../lib/auth.js';
import type { AuthUser } from '../../lib/auth-client.js';
import { canAccessAdminPanel, parseRole } from '@encore/shared';
import './admin-day.css';

const NAV: { to: string; end?: boolean; label: string }[] = [
  { to: '/admin', end: true, label: 'Overview' },
  { to: '/admin/product', label: 'Product' },
  { to: '/admin/users', label: 'Users' },
  { to: '/admin/online', label: 'Online' },
  { to: '/admin/plays', label: 'Plays' },
  { to: '/admin/analytics', label: 'Ops stats' },
  { to: '/admin/content', label: 'Content' },
  { to: '/admin/dailies', label: 'Dailies' },
  { to: '/admin/summit', label: 'Summit' },
  { to: '/admin/pokemon', label: 'Pokémon' },
  { to: '/admin/email', label: 'Email' },
  { to: '/admin/contact', label: 'Feedback' },
  { to: '/admin/devtools', label: 'Devtools' },
  { to: '/admin/audit', label: 'Audit' },
];

export function AdminShell() {
  const navigate = useNavigate();
  const [user, setUser] = useState<AuthUser | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void getAuthUser()
      .then((u: AuthUser | null) => {
        setUser(u);
        if (!u || !canAccessAdminPanel(parseRole(u.role))) {
          setError('Staff access required');
        }
      })
      .catch(() => {
        setUser(null);
        setError('Sign in required');
      });
  }, []);

  if (user === undefined) {
    return (
      <div className="admin-shell">
        <p className="admin-shell__muted encore-enter--soft">Checking access…</p>
      </div>
    );
  }

  if (error || !user || !canAccessAdminPanel(parseRole(user.role))) {
    return (
      <div className="admin-shell">
        <p className="admin-shell__error encore-enter--soft" role="alert">
          {error ?? 'Forbidden'}
        </p>
        <button
          type="button"
          className="encore-focus-ring encore-enter encore-enter-delay-1"
          onClick={() => navigate('/auth')}
        >
          Sign in
        </button>
        <Link to="/" className="admin-shell__back encore-enter encore-enter-delay-2">
          ← Home
        </Link>
      </div>
    );
  }

  return (
    <div className="admin-shell">
      <header className="admin-shell__header encore-enter--soft">
        <div>
          <Link to="/" className="admin-shell__brand" aria-label="Encore home">
            <img
              className="admin-shell__mark"
              src="/icon.svg"
              alt=""
              width={28}
              height={28}
              decoding="async"
            />
            <span>Encore</span>
          </Link>
          <span className="admin-shell__badge">{user.role}</span>
        </div>
        <p className="admin-shell__email">{user.email}</p>
      </header>
      <nav className="admin-shell__nav encore-enter encore-enter-delay-1" aria-label="Admin">
        {NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end === true}
            className={({ isActive }) =>
              `admin-shell__link${isActive ? ' admin-shell__link--active' : ''}`
            }
          >
            {item.label}
          </NavLink>
        ))}
      </nav>
      <main className="admin-shell__main encore-enter encore-enter-delay-2">
        <Outlet context={{ user } satisfies { user: AuthUser }} />
      </main>
    </div>
  );
}

export function AdminPage({ title, children }: { title: string; children: ReactNode }) {
  useEffect(() => {
    const previous = document.title;
    document.title = `${title} · Admin · Encore`;
    return () => {
      document.title = previous;
    };
  }, [title]);

  return (
    <section className="admin-page">
      <h1 className="admin-page__title encore-enter--brand">{title}</h1>
      <div className="admin-page__body encore-enter encore-enter-delay-1">{children}</div>
    </section>
  );
}
