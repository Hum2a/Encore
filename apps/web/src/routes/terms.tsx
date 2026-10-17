import { lazy, Suspense } from 'react';
import { Link } from 'react-router-dom';
import { BrandHomeLink } from '../components/brand-home-link.js';

const SummitCredits = lazy(() =>
  import('../games/summit/summit-credits.js').then((m) => ({ default: m.SummitCredits })),
);

export function TermsPage() {
  return (
    <div className="auth-page">
      <BrandHomeLink back className="auth-page__back encore-focus-ring encore-enter--soft" />
      <h1 className="auth-page__title encore-enter--brand">Terms of use</h1>
      <div
        className="auth-page__lead encore-enter encore-enter-delay-1"
        style={{ maxWidth: '40rem' }}
      >
        <p>
          Encore provides daily and practice games for personal, non-commercial play. By using the
          site you agree to use it lawfully and not to abuse accounts, APIs, or other players.
        </p>
        <p>
          Leaderboard times and ranks are soft-trusted (client-reported). We may remove scores,
          suspend accounts, or change features when needed to keep the product fair and operable.
        </p>
        <p>
          Premium is an optional monthly subscription managed through Stripe. The current price,
          trial eligibility and first billing date are shown before you confirm checkout. A trial
          converts to a paid subscription unless you cancel before it ends. Manage payment methods,
          invoices and cancellation from your account. Cancelling renewal keeps Premium active until
          the end of the current subscription period; saved progress remains on your account.
        </p>
        <p>
          Content and branding are owned by Encore. Do not scrape, mirror, or redistribute puzzles
          or catalogues at scale without permission.
        </p>
        <p>
          Questions: use{' '}
          <Link to="/contact" className="encore-focus-ring">
            Contact us
          </Link>{' '}
          or email{' '}
          <a href="mailto:hello@encore.casa" className="encore-focus-ring">
            hello@encore.casa
          </a>
          . Privacy details are on the{' '}
          <Link to="/privacy" className="encore-focus-ring">
            Privacy
          </Link>{' '}
          page.
        </p>
        <Suspense fallback={null}>
          <SummitCredits />
        </Suspense>
      </div>
    </div>
  );
}
