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
| `/v1/plays`             | POST   | 60 req / 1 min / IP | Managed Challenge |
| `/v1/summit/*`          | GET    | 60 req / 1 min / IP | Managed Challenge |

Worker already applies soft in-isolate `rateLimitAuth` / `rateLimitContact` (5/min/IP) and `rateLimitPlays` (30/min per session) on `/v1/plays` and the Summit day-stats and replay endpoints (`/v1/summit/:game/stats/:date`, `/v1/summit/:game/replay/:playId`). Edge rules provide account-wide protection.

Turnstile is required on `/v1/contact` in production (same as auth forms). Resend verification remains required for `@encore.casa` sends (see ENV.md).
