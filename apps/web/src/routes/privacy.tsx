import { Link } from 'react-router-dom';
import { BrandHomeLink } from '../components/brand-home-link.js';

export function PrivacyPage() {
  return (
    <div className="auth-page">
      <BrandHomeLink back className="auth-page__back encore-focus-ring encore-enter--soft" />
      <h1 className="auth-page__title encore-enter--brand">Privacy</h1>
      <div
        className="auth-page__lead encore-enter encore-enter-delay-1"
        style={{ maxWidth: '40rem' }}
      >
        <p>
          Encore processes first-party analytics (page views, play outcomes, puzzle paths, device
          class, coarse geo from the edge network, and hashed IP addresses) to operate and improve
          the product under UK GDPR legitimate interest for essential service analytics.
        </p>
        <p>
          Raw IP addresses are stored for security/abuse control and are never shown in the admin UI
          (hashed only). Passwords are never logged. Staff traffic is tagged, not excluded.
        </p>
        <p>
          You can request export or deletion of analytics linked to your account by emailing{' '}
          <a href="mailto:privacy@encore.casa" className="encore-focus-ring">
            privacy@encore.casa
          </a>
          , or via staff tools when signed in as yourself through support.
        </p>
        <p>
          General contact: use the{' '}
          <Link to="/contact" className="encore-focus-ring">
            Contact us
          </Link>{' '}
          form (enquiry or bug report), or email{' '}
          <a href="mailto:hello@encore.casa" className="encore-focus-ring">
            hello@encore.casa
          </a>
          . Privacy requests:{' '}
          <a href="mailto:privacy@encore.casa" className="encore-focus-ring">
            privacy@encore.casa
          </a>
          . Contact form messages are stored for staff support only (not shown publicly); you
          receive a confirmation email with a ticket number. See also{' '}
          <Link to="/terms" className="encore-focus-ring">
            Terms of use
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
