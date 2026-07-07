# @encore/shared

Cross-cutting types and Zod schemas for API contracts. Single source of truth for web and api — drives `test:contracts`.

## Contracts

- `healthResponseSchema` — `GET /v1/healthz`
- `sessionResponseSchema` — `POST /v1/session`
- `startPlayRequestSchema` / `completePlayRequestSchema` — `POST /v1/plays`
- `statsResponseSchema` — `GET /v1/stats/:game`
- `archiveResponseSchema` — `GET /v1/archive/:game`
- `shareResponseSchema` — `GET /v1/share/:playId`

```ts
import { healthResponseSchema } from '@encore/shared';
```
