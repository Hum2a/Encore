import { useEffect, useState } from 'react';
import type { HealthResponse } from '@encore/shared';

const apiUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:8787';

export function App() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function ping() {
      try {
        const res = await fetch(`${apiUrl}/v1/healthz`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as HealthResponse;
        if (!cancelled) setHealth(data);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Unknown error');
      }
    }

    void ping();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <main className="app">
      <h1>Encore</h1>
      <p className="tagline">Infinite practice + replay-any-day for daily grid logic puzzles.</p>
      <section className="status" aria-live="polite">
        {health?.ok === true && <p className="ok">API healthy</p>}
        {error && <p className="error">API unreachable: {error}</p>}
        {!health && !error && <p>Checking API…</p>}
      </section>
    </main>
  );
}
