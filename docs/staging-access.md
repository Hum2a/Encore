# Lock down staging (no VPN)

Use **Cloudflare Access** on `staging.encore.casa`. Visitors hit a Cloudflare login page; only allowlisted people get through. No VPN, no Worker password gate, no code change.

Free Zero Trust covers this for a small team (email one-time PIN and/or Cloudflare account login).

## 1. Turn off the public `workers.dev` URL

Staging also had `https://encore-staging.<account>.workers.dev`. That hostname bypasses your custom-domain Access app unless you protect it separately.

In [`apps/api/wrangler.toml`](../apps/api/wrangler.toml), staging uses `workers_dev = false`. Redeploy staging after that change so only `staging.encore.casa` is reachable.

## 2. Create the Access application

1. Open [Zero Trust](https://one.dash.cloudflare.com/) → **Access controls** → **Applications** → **Add an application**.
2. Choose **Self-hosted**.
3. **Application name:** `Encore staging`
4. **Public hostname:** `staging.encore.casa` (path `/` or leave default so the whole site + `/v1` + `/api/auth` are covered).
5. Identity: enable **One-time PIN** and/or **Cloudflare** (Cloudflare account login). OTP is simplest for a solo inbox.

## 3. Allow only you

Add a policy, e.g. **Allow staging staff**:

| Action | Include                                                   |
| ------ | --------------------------------------------------------- |
| Allow  | Emails — `Humzab1711@hotmail.com` (add any other testers) |

Optional: set a short session duration (e.g. 24h) so you re-auth periodically.

Save. Unauthenticated visits to `https://staging.encore.casa` should show the Access login, not the app.

## 4. Smoke-check

- Incognito → `https://staging.encore.casa` → Access wall (not the Encore home page).
- Your email → OTP (or Cloudflare login) → app loads; `/v1/healthz` works in the same browser session.
- Confirm `workers.dev` staging URL returns nothing useful (disabled) or is also behind Access.

## Notes

- **Production** (`encore.casa`) should stay **without** Access.
- Access sits in front of the Worker; Better Auth / Turnstile still run after you pass the gate.
- CI or scripts that hit staging need an [Access service token](https://developers.cloudflare.com/cloudflare-one/access-controls/service-credentials/service-tokens/) (header auth), or run against local/preview instead.
- If mail scanners eat OTP links, allowlist `noreply@notify.cloudflare.com`.
