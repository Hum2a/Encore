# 0025 - First-party feedback tickets

The top-right Feedback button on home and game headers opens a native modal with ticket type (bug or feature) and content. It extends `/admin/contact`, including search, kind/status filters, resolution and audited status changes. Quick submissions do not send emails; the full contact form retains its email workflow. Feature requests from the contact form use enquiry notification recipients.

`POST /v1/contact/tickets` requires a verified play session, resolves account identity server-side, enforces the existing contact rate limit and Turnstile, caps request bodies at 16 KB, and validates allowlisted diagnostics. Guests remain anonymous. Database creation time is authoritative; client diagnostics are untrusted observations.

Migration 0021 adds JSON diagnostics and feature kind to contact submissions. Existing ENABLE/FORCE RLS and restrictive deny policies keep diagnostics inaccessible to the play role. Staff access uses the existing owner path and audit trail.

Captured: pathname without query/fragment, game, difficulty/mode/date/generator version, browser user agent, viewport/screen sizes, pixel ratio, touch support, language, timezone, online status, color/motion preferences, Cloudflare country/region/colo/ray, account or guest session, timestamp and hashed IP. Unavailable values remain absent/null. No cookies, arbitrary storage, auth URLs, raw IPs, screenshots or game journals are attached. Form and Privacy page disclose collection. Account export includes tickets; hard purge deletes account-linked tickets.

Apply migration and policies before API/web deployment. No additional environment variables or external service needed.
