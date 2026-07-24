# Cloudflare Rate Limiting (Encore auth)

Configure in the Cloudflare dashboard for zone `encore.casa` (and staging if separate).

## Recommended rules

| Path                    | Method | Threshold (start)   | Action            |
| ----------------------- | ------ | ------------------- | ----------------- |
| `/api/auth/*`           | all    | 30 req / 1 min / IP | Block / Challenge |
| `/v1/auth/preflight`    | POST   | 20 req / 1 min / IP | Block             |
| `/v1/auth/login-result` | POST   | 40 req / 1 min / IP | Block             |
| `/v1/session`           | POST   | 60 req / 1 min / IP | Managed Challenge |
| `/v1/contact`           | POST   | 20 req / 1 min / IP | Block / Challenge |

Worker already applies soft in-isolate `rateLimitAuth` / `rateLimitContact` (5/min/IP). Edge rules provide account-wide protection.

Turnstile is required on `/v1/contact` in production (same as auth forms). Resend verification remains required for `@encore.casa` sends (see ENV.md).
