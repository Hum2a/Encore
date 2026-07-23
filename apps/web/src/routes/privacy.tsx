import { Link } from 'react-router-dom';

export function PrivacyPage() {
  return (
    <div className="auth-page">
      <Link to="/" className="auth-page__back encore-focus-ring">
        ← Encore
      </Link>
      <h1 className="auth-page__title">Privacy</h1>
      <div className="auth-page__lead" style={{ maxWidth: '40rem' }}>
        <p>
          Encore processes first-party analytics (page views, play outcomes, puzzle paths, device
          class, coarse geo from the edge network, and hashed IP addresses) to operate and improve
          the product under UK GDPR legitimate interest for essential service analytics.
        </p>
        <p>
          Raw IP addresses are stored for security/abuse control and are never shown in the admin
          UI (hashed only). Passwords are never logged. Staff traffic is tagged, not excluded.
        </p>
        <p>
          You can request export or deletion of analytics linked to your account by contacting the
          site operator, or via staff tools when signed in as yourself through support.
        </p>
      </div>
    </div>
  );
}
