import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { BrandHomeLink } from '../components/brand-home-link.js';
import type { BillingEntitlement } from '@encore/shared';
import { getAuthUser } from '../lib/auth.js';
import { fetchEntitlement, openBillingPortal, startPremiumCheckout } from '../lib/billing-api.js';
import { track } from '../lib/analytics.js';

export function PremiumPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [entitlement, setEntitlement] = useState<BillingEntitlement | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const checkoutResult = params.get('checkout');

  useEffect(() => {
    void fetchEntitlement().then(setEntitlement);
  }, [checkoutResult]);

  async function onStartTrial() {
    setBusy(true);
    setError(null);
    try {
      const user = await getAuthUser();
      if (!user) {
        navigate('/auth?next=/premium', { replace: true });
        return;
      }
      track('premium.checkout_start', {});
      const url = await startPremiumCheckout();
      window.location.href = url;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Checkout failed');
      setBusy(false);
    }
  }

  async function onManage() {
    setBusy(true);
    setError(null);
    try {
      const url = await openBillingPortal();
      window.location.href = url;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Portal unavailable');
      setBusy(false);
    }
  }

  const entitled = Boolean(entitlement?.entitled);
  const billingOn = entitlement?.billingEnabled !== false;

  return (
    <main className="premium-page">
      <p className="encore-enter--soft">
        <BrandHomeLink back className="premium-page__back encore-focus-ring" />
      </p>
      <h1 className="premium-page__title encore-enter--brand">Encore Premium</h1>
      <p className="premium-page__lead encore-enter encore-enter-delay-1">
        7 days free, then £1.99/month. Cancel anytime.
      </p>

      {checkoutResult === 'success' ? (
        <p className="premium-page__banner premium-page__banner--ok encore-enter" role="status">
          Welcome to Premium - your trial is active. Endless Generate more is unlocked.
        </p>
      ) : null}
      {checkoutResult === 'cancel' ? (
        <p className="premium-page__banner encore-enter" role="status">
          Checkout canceled. Daily puzzles and the curated catalogue stay free.
        </p>
      ) : null}

      <ul className="premium-page__list encore-enter encore-enter-delay-2">
        <li>Unlimited Generate more / endless catalogue puzzles</li>
        <li>Skip the “clear all curated” grind for endless mode</li>
        <li>Daily puzzles and the full curated catalogue stay free forever</li>
      </ul>

      {!billingOn ? (
        <p className="premium-page__muted encore-enter">
          Billing is not enabled on this environment yet.
        </p>
      ) : entitled ? (
        <div className="premium-page__actions encore-enter encore-enter-delay-3">
          <p className="premium-page__status">
            You are on Premium
            {entitlement?.status === 'trialing' && entitlement.trialEndsAt
              ? ` - trial ends ${new Date(entitlement.trialEndsAt).toLocaleDateString()}`
              : ''}
            {entitlement?.cancelAtPeriodEnd ? ' (cancels at period end)' : ''}.
          </p>
          <button
            type="button"
            className="premium-page__cta encore-focus-ring"
            disabled={busy}
            onClick={() => void onManage()}
          >
            Manage subscription
          </button>
        </div>
      ) : (
        <div className="premium-page__actions encore-enter encore-enter-delay-3">
          <button
            type="button"
            className="premium-page__cta encore-focus-ring"
            disabled={busy}
            onClick={() => void onStartTrial()}
          >
            {busy ? 'Redirecting…' : 'Start 7-day free trial'}
          </button>
          <p className="premium-page__muted">
            Card required up front. You will not be charged until the trial ends.
          </p>
        </div>
      )}

      {error ? (
        <p className="premium-page__error" role="alert">
          {error}
        </p>
      ) : null}

      <p className="premium-page__foot encore-enter encore-enter-delay-4">
        <Link to="/account" className="encore-focus-ring">
          Account
        </Link>
        {' · '}
        <Link to="/privacy" className="encore-focus-ring">
          Privacy
        </Link>
      </p>
    </main>
  );
}
