# Cloudflare Rate Limiting (Encore auth)

Configure in the Cloudflare dashboard for zone `encore.casa` (and staging if separate).

## Recommended rules

| Path                    | Method | Threshold (start)   | Action            |
| ----------------------- | ------ | ------------------- | ----------------- |
| `/api/auth/*`           | all    | 30 req / 1 min / IP | Block / Challenge |
| `/v1/auth/preflight`    | POST   | 20 req / 1 min / IP | Block             |
| `/v1/auth/login-result` | POST   | 40 req / 1 min / IP | Block             |
| `/v1/session`           | POST   | 60 req / 1 min / IP | Managed Challenge |

Worker already applies soft in-isolate `rateLimitAuth`. Edge rules provide account-wide protection.

Turnstile + Resend verification remain required for production accounts (see ENV.md).
