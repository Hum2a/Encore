import { useEffect, useState } from 'react';
import { adminApi } from '../../lib/admin-api.js';
import { AdminPage } from './shell.js';

export function AdminDevtools() {
  const [diag, setDiag] = useState<Record<string, unknown> | null>(null);
  const [probe, setProbe] = useState<Record<string, unknown> | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    void adminApi
      .diagnostics()
      .then(setDiag)
      .catch((e: Error) => setErr(e.message));
  }, []);

  return (
    <AdminPage title="Developer tools">
      {err && <p className="admin-page__error">{err}</p>}
      <h2>Diagnostics</h2>
      {diag ? (
        <pre className="admin-pre">{JSON.stringify(diag, null, 2)}</pre>
      ) : (
        <p className="admin-shell__muted">Loading…</p>
      )}
      <button
        type="button"
        className="encore-focus-ring"
        onClick={() => {
          void adminApi
            .rlsProbe()
            .then((r) => setProbe(r as unknown as Record<string, unknown>))
            .catch((e: Error) => setErr(e.message));
        }}
      >
        Run live RLS probe (non-prod, developer)
      </button>
      {probe && <pre className="admin-pre">{JSON.stringify(probe, null, 2)}</pre>}
      <p className="admin-shell__muted">
        Client cheat toggle remains <code>?devtools=1</code> on play pages — not staff RBAC.
        Full suite: <code>npm run test:rls</code> in CI.
      </p>
    </AdminPage>
  );
}
