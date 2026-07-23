import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { adminApi } from '../../lib/admin-api.js';
import { AdminPage } from './shell.js';

export function AdminVisitor() {
  const { id = '' } = useParams();
  const [data, setData] = useState<Record<string, unknown> | null>(null);
  const [path, setPath] = useState<Record<string, unknown> | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    void adminApi
      .productVisitor(id)
      .then(setData)
      .catch((e: Error) => setErr(e.message));
  }, [id]);

  const visitor = (data?.visitor as Record<string, unknown>) ?? null;
  const events = (data?.events as Record<string, unknown>[]) ?? [];

  return (
    <AdminPage title="Visitor timeline">
      <p>
        <Link to="/admin/product">← Product</Link>
      </p>
      {err && <p className="admin-page__error">{err}</p>}
      {visitor && (
        <ul className="admin-kpi-list">
          <li className="admin-mono">id: {String(visitor.id)}</li>
          <li>user: {String(visitor.userId ?? 'anon')}</li>
          <li>staff: {String(visitor.isStaff)}</li>
          <li>returning: {String(visitor.isReturning)}</li>
          <li>first: {String(visitor.firstSeenAt)}</li>
          <li>last: {String(visitor.lastSeenAt)}</li>
        </ul>
      )}
      <div className="admin-toolbar">
        <button
          type="button"
          className="encore-focus-ring"
          onClick={() =>
            void adminApi
              .productVisitorExport(id)
              .then((blob) => {
                const a = document.createElement('a');
                a.href = URL.createObjectURL(
                  new Blob([JSON.stringify(blob, null, 2)], { type: 'application/json' }),
                );
                a.download = `visitor-${id}.json`;
                a.click();
                setMsg('Export downloaded');
              })
              .catch((e: Error) => setErr(e.message))
          }
        >
          Export JSON
        </button>
        <button
          type="button"
          className="encore-focus-ring"
          onClick={() => {
            if (!confirm('Delete all analytics for this visitor?')) return;
            void adminApi
              .productVisitorDelete(id)
              .then(() => setMsg('Deleted'))
              .catch((e: Error) => setErr(e.message));
          }}
        >
          Delete analytics
        </button>
      </div>
      {msg && <p className="admin-shell__muted">{msg}</p>}
      {path && (
        <div className="admin-path-viewer">
          <h2>Play path ({String(path.moveCount)} moves)</h2>
          <pre className="admin-mono">
            {JSON.stringify(path.cells, null, 0)}
          </pre>
        </div>
      )}
      <h2>Event stream</h2>
      <table className="admin-table">
        <thead>
          <tr>
            <th>When</th>
            <th>Event</th>
            <th>Path</th>
            <th>Props</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {events.map((e) => (
            <tr key={String(e.id)}>
              <td>{String(e.ts)}</td>
              <td>{String(e.name)}</td>
              <td>{String(e.path ?? '')}</td>
              <td className="admin-mono">{JSON.stringify(e.props ?? {}).slice(0, 80)}</td>
              <td>
                {typeof (e.props as { playId?: string } | null)?.playId === 'string' && (
                  <button
                    type="button"
                    className="encore-focus-ring"
                    onClick={() =>
                      void adminApi
                        .productPlayPath(String((e.props as { playId: string }).playId))
                        .then(setPath)
                        .catch((err: Error) => setErr(err.message))
                    }
                  >
                    Path
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </AdminPage>
  );
}
