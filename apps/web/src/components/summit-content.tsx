import { useEffect, useState, type ReactNode } from 'react';

/** Direct-entry pages must load content before their synchronous readers render. */
export function SummitContent({
  game,
  all = false,
  children,
}: {
  game: string;
  all?: boolean;
  children: ReactNode;
}) {
  const key = all ? 'all' : game;
  const [ready, setReady] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setFailure(null);
    void import('@encore/game-summit/lazy')
      .then(({ loadSummitContent, loadAllSummitContent }) =>
        all ? loadAllSummitContent() : loadSummitContent(game),
      )
      .then(() => {
        if (!cancelled) setReady(key);
      })
      .catch(() => {
        if (!cancelled) setFailure(key);
      });
    return () => {
      cancelled = true;
    };
  }, [game, all, key, attempt]);
  if (failure === key) {
    return (
      <div className="p-8 encore-enter--soft" role="alert">
        <p>Summit could not load. Check your connection and try again.</p>
        <button
          type="button"
          className="encore-focus-ring"
          onClick={() => setAttempt((n) => n + 1)}
        >
          Try again
        </button>
      </div>
    );
  }
  if (ready !== key) {
    return (
      <p className="p-8 encore-enter--soft" role="status">
        Loading Summit…
      </p>
    );
  }
  return children;
}
