# @encore/web

React + Vite frontend. In production it ships as **Workers Static Assets** on the unified Worker (`apps/api`) - not Cloudflare Pages.

## Dev

```bash
npm run dev -w @encore/web
```

Talks to the API at `VITE_API_URL` (default `http://localhost:8787`). Prefer `http://127.0.0.1:8787` if the Vite proxy cannot reach Wrangler’s IPv4-only bind. Production builds use same-origin `''` (see root `ENV.md`).

## Production

Deploy builds the SPA with same-origin `/v1` and uploads `dist/` via `apps/api` wrangler `[assets]`:

```bash
npm run deploy:staging
npm run deploy:prod
```
