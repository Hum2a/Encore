# 10. First-party product analytics

Date: 2026-07-23

## Status

Accepted

## Context

Ops play aggregates (`plays` / admin KPIs) do not answer who visits, where they come from, or how they move through puzzles. Third-party analytics would add cost, cookies, and data residency complexity under UK GDPR.

## Decision

- **First-party only:** Worker ingest (`POST /v1/analytics/ingest`) + Neon tables; no PostHog/GA/etc.
- **Identity:** durable `encore_vid` visitor cookie + existing play `encore_session`; merge visitor→user on claim/login.
- **Events:** product + friction + auth funnel + play lifecycle; high-volume path blobs gzip+delta encoded (`@encore/analytics`).
- **IP:** store `ip_raw` + `ip_hash`; admin APIs return **hash only**.
- **Bots:** aggressive UA / CF bot-score / rate filter; counters in `analytics_bot_rejects`.
- **Staff:** tagged `is_staff`, filterable in admin.
- **Consent:** essential analytics on by default; unintrusive notice (not a blocking wall); privacy page documents legitimate interest.
- **Replay:** reconstruct from event stream + path viewer (no third-party session recorder).
- **Automations:** hourly cron rollups/abandons/alerts; Resend to `ANALYTICS_ALERT_EMAIL`; cleanup script for size control (default retention forever).

## Consequences

- New migration `0004_analytics` + RLS for analytics tables.
- Admin **Product** section for live feed, acquisition, funnels, retention, people, ops.
- Games remain deterministic; path capture is observe-only on the existing pointer codepath.
