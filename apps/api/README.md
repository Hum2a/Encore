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

Secrets (from repo-root `.dev.vars.<env>`, mirrored here for wrangler):

```bash
npm run secrets:sync:staging
npm run secrets:sync:prod
```

See ENV.md.
