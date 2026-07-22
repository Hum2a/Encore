# @encore/api

Unified Cloudflare Worker: **Hono API** (`/v1/*`) + **Vite SPA** (Static Assets).

## Dev

```bash
npm run dev -w @encore/api
```

Health: `GET /v1/healthz` → `{ "ok": true }`

Local SPA assets come from `apps/web/dist` (placeholder until you `npm run build -w @encore/web`). Use `npm run dev` at the repo root for Vite on :5173 + this Worker on :8787.

## Deploy

```bash
npm run deploy:staging   # staging.encore.casa
npm run deploy:prod      # encore.casa
```

Secrets: `wrangler secret put <NAME> --env staging|production` (see ENV.md).
