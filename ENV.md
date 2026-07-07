# Environment variables

> Skeleton for Phase 0. Full templates arrive in Phase 1 (`.env.example`, `.dev.vars.example`).

## Web (`apps/web`)

| Variable       | Required | Default                 | Description  |
| -------------- | -------- | ----------------------- | ------------ |
| `VITE_API_URL` | No       | `http://localhost:8787` | API base URL |

## API (`apps/api`)

Wrangler vars and secrets are configured per environment in `wrangler.toml`. Secrets are never committed — use `wrangler secret put` or the dashboard.

| Variable      | Env          | Description                |
| ------------- | ------------ | -------------------------- |
| `VERSION`     | all          | App version (synced in P1) |
| `ENVIRONMENT` | staging/prod | Environment name           |

## Database & auth

Added in Phase 4. See spec §8 and §10.
