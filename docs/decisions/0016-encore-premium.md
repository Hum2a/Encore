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

## Consequences

- Migration + RLS for billing tables; webhook idempotency; secrets `STRIPE_*` via `secrets:sync`.
- Account hard-purge cancels Stripe subscription and deletes billing rows.
- `/premium` + account Portal; catalogue upsell when not entitled.
- Admin user detail: gift / revoke complimentary Premium.
