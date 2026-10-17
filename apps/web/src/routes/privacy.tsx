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
          Game progress is saved on this device in IndexedDB (the <code>encore</code> database:
          boards, Summit battle journals and catalogue progress) and, when you are signed in, on
          your account so it can resume on other devices. Preferences live in local storage (for
          example <code>encore:summit-prefs</code> for Summit text speed, animations and skin).
          Summit holds a browser lock (<code>encore:summit:&lt;game&gt;:&lt;date&gt;</code>, via the
          Web Locks API) so only one tab plays an official battle at a time; it stores nothing and
          ends when the tab closes. Finished Summit battles send their move journal with the result
          so results can be checked. Summit also keeps your Hall of Fame teams (
          <code>encore:summit-hall-of-fame</code>) and the badges you earn as a guest (
          <code>encore:summit-badges</code>) in local storage. When you are signed in, badges are
          awarded from your checked results and stored on your account; deleting your account
          deletes them.
        </p>
        <p>
          Feedback tickets include your message, account identity when signed in or anonymous play
          session, submission time, page and game context, browser user agent, screen and viewport
          sizes, language, timezone, accessibility preferences, network status, approximate region,
          and a hashed IP address. Only staff can access tickets. Cookies, passwords and browser
          storage are not attached. Guest tickets do not identify a named person.
        </p>
        <p>
          If you subscribe to Premium, Stripe hosts checkout and subscription management. Encore
          stores your Stripe customer and subscription identifiers, subscription status and billing
          dates to provide access. Payment card details are handled by Stripe and are not stored by
          Encore. See{' '}
          <a
            href="https://stripe.com/privacy"
            target="_blank"
            rel="noopener noreferrer"
            className="encore-focus-ring"
          >
            Stripe's privacy policy
          </a>
          .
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
