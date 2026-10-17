# 16. Encore Premium (Stripe freemium)

Date: 2026-07-24

## Status

Accepted

## Context

Encore ships unlimited free play (daily, curated catalogue, client-side generation). Product wants a cheap subscription (**£1.99/mo GBP**) with a **7-day free trial**, account-tied, starting with a paywall on catalogue **Generate more / endless** bonus puzzles. Spec previously deferred payments until a Pro tier existed.

## Decision

- **Stripe Billing**: Checkout Session (`mode: subscription`) + Customer Portal. Omit `payment_method_types` (dynamic PMs).
- **Trial**: `subscription_data.trial_period_days = 7` on Checkout (constant `TRIAL_DAYS` in API).
- **Price**: Stripe Price ID in env (`STRIPE_PRICE_PREMIUM_MONTHLY`); amount lives in Stripe Dashboard.
- **Identity**: Premium requires a signed-in account; guests stay free.
- **Truth**: `billing_customers` + `subscriptions` synced from webhooks; client never self-grants.
- **Entitled**: `status` in `active` | `trialing`, plus short `past_due` grace (3 days from `current_period_end` / update).
- **Phase 1 gate**: Generate more / endless bonus requires entitlement (trialing counts). Premium unlocks endless without clearing the full curated set.
- **Flag**: `ENABLE_BILLING`; when off, Checkout/Portal/webhook stay disabled, but DB entitlement (including staff comps) is still read. Catalogue gate stays open for everyone when the flag is off (`!billingEnabled || entitled`).
- **Staff comps**: Admin can gift complimentary Premium (`subscriptions` row with `comp_<userId>` / price `comp`) for N days or until revoked; audit `billing.premium.gift` / `billing.premium.revoke`.
- Client-side `generate` remains possible offline — Phase 1 is product/API entitlement, not DRM.

## Modern billing refresh (2026-10-17)

The approved monthly offer and seven-day trial remain unchanged; Stripe's configured
Price is the source of public pricing. `/premium` compares Encore Free with Premium
across today's game families. Existing gates cover endless catalogue generation and
Summit free battles. Complimentary access and beta membership remain separate.

Checkout verifies the live Price and subscription history, serializes concurrent
starts per account, and reuses open sessions. A used trial is not repeated. Stripe
customer creation is idempotent. An owned completed Checkout Session can be
confirmed server-side on return while the page waits for verified entitlement.

Webhook receipts share the subscription-write transaction so a failed write can be
retried. Per-subscription locks and current Stripe retrieval prevent out-of-order
deliveries from restoring stale status. Current invoice parent references and
explicit cancellation dates are understood. Only the Encore product, configured
Price or an already-known subscription is synchronized. Billing mutations enforce
trusted origins; personal billing responses are never cached.

Temporary access-check failures show retry states instead of opening paid modes.
Account and Premium views share descriptions for trials, renewal cancellation,
payment recovery and complimentary grants. Activation still requires the Stripe
Price, webhook destination and Customer Portal setup documented in ENV.md. No
Stripe product, live price, tax configuration or deployment is changed by this
source refresh.

References: [Stripe webhooks](https://docs.stripe.com/webhooks),
[Checkout trials](https://docs.stripe.com/payments/checkout/free-trials),
[invoice object](https://docs.stripe.com/api/invoices/object).

## Original consequences

- Migration + RLS for billing tables; webhook idempotency; secrets `STRIPE_*` via `secrets:sync`.
- Account hard-purge cancels Stripe subscription and deletes billing rows.
- `/premium` + account Portal; catalogue upsell when not entitled.
- Admin user detail: gift / revoke complimentary Premium.
