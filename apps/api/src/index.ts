import { Hono } from 'hono';
import { cors } from 'hono/cors';
import type { HealthResponse } from '@encore/shared';

const app = new Hono();

app.use(
  '*',
  cors({
    origin: (origin) => origin ?? '*',
    credentials: true,
  }),
);

app.get('/v1/healthz', (c) => {
  const body: HealthResponse = { ok: true };
  return c.json(body);
});

export default app;
