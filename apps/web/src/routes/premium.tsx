import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import type { BillingEntitlement, BillingOffer } from '@encore/shared';
import { BrandHomeLink } from '../components/brand-home-link.js';
import { getAuthUser } from '../lib/auth.js';
import {
  confirmPremiumCheckout,
  fetchBillingOffer,
  fetchEntitlement,
  openBillingPortal,
  startPremiumCheckout,
} from '../lib/billing-api.js';
import {
  canManageSubscription,
  monthlyPrice,
  subscriptionDescription,
} from '../lib/billing-display.js';
import { track } from '../lib/analytics.js';
import './premium.css';

const FREE_FEATURES = [
  'Daily games across every family',
  'Replay previous days in the archive',
  'The full curated catalogue',
  'Saved progress, streaks and leaderboards',
];
const PREMIUM_FEATURES = [
  'Everything in Encore Free',
  'Endless Generate more in supported catalogues',
  'Summit free battles with your choice of teams and trainers',
  'More play, while supporting an independent puzzle home',
];

export function PremiumPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const checkout = params.get('checkout');
  const sessionId = params.get('session_id');
  const [offer, setOffer] = useState<BillingOffer | null>(null);
  const [entitlement, setEntitlement] = useState<BillingEntitlement | null>(null);
  const [signedIn, setSignedIn] = useState(false);
  const [loading, setLoading] = useState(true);
  const [confirming, setConfirming] = useState(checkout === 'success');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    setLoading(true);
    setError(null);
    setConfirming(checkout === 'success');
    async function load() {
      try {
        const [nextOffer, nextEntitlement, user] = await Promise.all([
          fetchBillingOffer().catch((e) => {
            if (!cancelled) setError(e instanceof Error ? e.message : 'Could not load pricing.');
            return null;
          }),
          fetchEntitlement(),
          getAuthUser(),
        ]);
        if (cancelled) return;
        setOffer(nextOffer);
        setEntitlement(nextEntitlement);
        setSignedIn(Boolean(user));
        setLoading(false);
        if (
          checkout !== 'success' ||
          !user ||
          nextEntitlement.entitled ||
          !nextOffer?.billingEnabled
        ) {
          setConfirming(false);
          return;
        }
        const poll = async (attempt: number): Promise<void> => {
          try {
            const next =
              attempt === 0 && sessionId
                ? await confirmPremiumCheckout(sessionId)
                : await fetchEntitlement();
            if (cancelled) return;
            setEntitlement(next);
            if (next.entitled) {
              setConfirming(false);
              return;
            }
          } catch {
            if (cancelled) return;
          }
          if (cancelled) return;
          if (attempt >= 5) {
            setConfirming(false);
            return;
          }
          timer = setTimeout(() => void poll(attempt + 1), 2000);
        };
        await poll(0);
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : 'Could not load Premium.');
          setLoading(false);
          setConfirming(false);
        }
      }
    }
    void load();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [checkout, sessionId, retry]);

  async function launch(manage = false) {
    setBusy(true);
    setError(null);
    try {
      if (!signedIn) {
        navigate(
          `/auth?next=${encodeURIComponent(`/premium${params.size ? `?${params.toString()}` : ''}`)}`,
        );
        return;
      }
      if (!manage) track('premium.checkout_start', {});
      const url = manage ? await openBillingPortal() : await startPremiumCheckout();
      window.location.assign(url);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not open billing. Please try again.');
    } finally {
      setBusy(false);
    }
  }
  const price = offer ? monthlyPrice(offer) : null;
  const entitled = Boolean(entitlement?.entitled);
  const canManage = entitlement ? canManageSubscription(entitlement) : false;
  const needsBilling = Boolean(
    entitlement && ['past_due', 'paused', 'unpaid', 'incomplete'].includes(entitlement.status),
  );
  const trialEligible = entitlement?.trialEligible !== false;
  const available = offer?.billingEnabled === true && Boolean(price);
  const pending = checkout === 'success' && !entitled;
  const cta = busy
    ? 'Opening secure billing…'
    : loading
      ? 'Loading…'
      : confirming
        ? 'Confirming Premium…'
        : needsBilling
          ? 'Review billing'
          : entitled && canManage
            ? 'Manage subscription'
            : entitled
              ? 'Premium is yours'
              : !available
                ? 'Premium is currently unavailable'
                : !signedIn
                  ? 'Sign in to continue'
                  : trialEligible
                    ? `Start ${offer?.trialDays ?? 7}-day free trial`
                    : 'Subscribe to Premium';
  return (
    <main className="premium-page premium-modern" aria-busy={loading}>
      <BrandHomeLink back className="premium-page__back encore-focus-ring" />
      <header className="premium-hero">
        <p className="premium-eyebrow">Encore Premium</p>
        <h1 className="premium-page__title">A little more Encore.</h1>
        <p className="premium-page__lead">
          Your daily ritual is free. Keep going with endless puzzles, your own Summit matchups, and
          a little support for the games you love.
        </p>
        <div className="premium-families" aria-label="Games on Encore">
          <span>Grid logic</span>
          <span>Words</span>
          <span>Trees</span>
          <span>Geography</span>
          <span>Summit</span>
        </div>
      </header>
      {checkout === 'cancel' ? (
        <p className="premium-page__banner" role="status">
          Checkout was cancelled. Your free games and progress are still here.
        </p>
      ) : null}
      {checkout === 'success' ? (
        <div
          className={`premium-page__banner${entitled ? ' premium-page__banner--ok' : ''}`}
          role="status"
        >
          <p>
            {entitled
              ? 'Premium is ready. Your extra play is unlocked.'
              : loading || confirming
                ? 'Checking your subscription with Stripe. This can take a moment.'
                : 'Premium is not confirmed yet. Check again before starting another checkout.'}
          </p>
          {!loading && !confirming && !entitled ? (
            <button
              type="button"
              className="premium-text-button encore-focus-ring"
              onClick={() => setRetry((value) => value + 1)}
            >
              Check again
            </button>
          ) : null}
        </div>
      ) : null}
      {error ? (
        <div className="premium-page__banner" role="alert">
          <p>{error}</p>
          <button
            type="button"
            className="premium-text-button encore-focus-ring"
            disabled={loading}
            onClick={() => setRetry((value) => value + 1)}
          >
            Try again
          </button>
        </div>
      ) : null}
      <div className="premium-plans">
        <section className="premium-plan" aria-labelledby="free-plan-title">
          <p className="premium-eyebrow">The daily ritual</p>
          <h2 id="free-plan-title">Encore Free</h2>
          <p className="premium-plan__price">
            Free<span>to make a habit of</span>
          </p>
          <p>
            A fresh challenge, a favourite replay, a catalogue to work through at your own pace.
          </p>
          <ul className="premium-features">
            {FREE_FEATURES.map((feature) => (
              <li key={feature}>{feature}</li>
            ))}
          </ul>
          <Link to="/" className="premium-plan__secondary encore-focus-ring">
            Find your next game
          </Link>
        </section>
        <section className="premium-plan premium-plan--plus" aria-labelledby="premium-plan-title">
          <p className="premium-eyebrow">Stay a little longer</p>
          <h2 id="premium-plan-title">Encore Premium</h2>
          <p className="premium-plan__price">
            {price ?? (loading ? 'Loading…' : 'Coming soon')}
            <span>{price ? 'per month' : 'More room to play'}</span>
          </p>
          <p>
            {price
              ? trialEligible
                ? `${offer?.trialDays}-day free trial for eligible new subscribers, then ${price} each month. Cancel before the trial ends to avoid the first charge.`
                : `Monthly subscription at ${price}. A new free trial is not available for this account.`
              : 'Keep playing Free while Premium pricing is unavailable.'}
          </p>
          <ul className="premium-features">
            {PREMIUM_FEATURES.map((feature) => (
              <li key={feature}>{feature}</li>
            ))}
          </ul>
          {entitlement && (entitled || needsBilling || entitlement.status === 'canceled') ? (
            <p className="premium-membership" role="status">
              {subscriptionDescription(entitlement)}
            </p>
          ) : null}
          <button
            type="button"
            className="premium-page__cta encore-focus-ring"
            disabled={
              busy ||
              loading ||
              confirming ||
              (Boolean(error) && !canManage) ||
              offer?.billingEnabled === false ||
              (!available && !canManage) ||
              (entitled && !canManage) ||
              (pending && signedIn && !needsBilling)
            }
            onClick={() => void launch(needsBilling || (entitled && canManage))}
          >
            {cta}
          </button>
          {available && !entitled ? (
            <p className="premium-page__muted">
              {trialEligible ? 'Payment details required for the trial. ' : ''}Checkout is hosted by
              Stripe. Manage payments, invoices and cancellation from your account.
            </p>
          ) : null}
          {canManage && !entitled && !needsBilling ? (
            <button
              type="button"
              className="premium-text-button encore-focus-ring"
              disabled={busy}
              onClick={() => void launch(true)}
            >
              View previous invoices and billing
            </button>
          ) : null}
          {entitled ? (
            <Link to="/" className="premium-plan__secondary encore-focus-ring">
              Back to your games
            </Link>
          ) : null}
        </section>
      </div>
      <section className="premium-faq" aria-labelledby="premium-questions">
        <h2 id="premium-questions">A few things to know</h2>
        <details>
          <summary>What stays free?</summary>
          <p>
            Daily games, archive replays and the curated catalogue. You do not need Premium to keep
            your streaks, save progress or enjoy the daily challenge.
          </p>
        </details>
        <details>
          <summary>What does Premium add?</summary>
          <p>
            Generate more creates extra random puzzles in catalogues that support it, without first
            clearing the curated set. Summit free battles let you choose teams and trainers for
            unranked play. Availability follows each game's supported modes.
          </p>
        </details>
        <details>
          <summary>How does the trial work?</summary>
          <p>
            Eligible new subscribers get {offer?.trialDays ?? 7} days of Premium. Stripe shows the
            recurring price and billing date before you confirm. After the trial, billing continues
            monthly unless you cancel.
          </p>
        </details>
        <details>
          <summary>Can I cancel and keep my progress?</summary>
          <p>
            Yes. Open Manage subscription in your account to cancel. Premium remains available until
            the end of your paid period, and your saved progress stays with your account.
          </p>
        </details>
        <details>
          <summary>Does Premium include beta access?</summary>
          <p>
            Beta access is separate. Premium does not change your beta membership, leaderboard
            ranking or daily difficulty.
          </p>
        </details>
      </section>
      <footer className="premium-page__foot">
        <Link to="/account">Account</Link>
        <Link to="/contact">Need a hand?</Link>
        <Link to="/terms">Terms</Link>
        <Link to="/privacy">Privacy</Link>
      </footer>
    </main>
  );
}
