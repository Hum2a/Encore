import { useEffect, useRef } from 'react';
import { getAuthUser } from '../lib/auth.js';
import { hydrateSignedInProgress } from '../lib/progress-sync.js';

const VISIBILITY_DEBOUNCE_MS = 2_000;

/**
 * Hydrates signed-in catalogue + play-state from Neon on boot and when the tab
 * becomes visible again (phone ↔ desktop). Guests are no-ops.
 */
export function ProgressSyncRoot({ children }: { children: React.ReactNode }) {
  const inFlight = useRef(false);
  const visTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      if (inFlight.current || cancelled) return;
      inFlight.current = true;
      try {
        const user = await getAuthUser();
        if (!user || cancelled) return;
        try {
          localStorage.setItem('encore:last-user-id', user.id);
        } catch {
          /* ignore */
        }
        await hydrateSignedInProgress();
      } catch {
        /* network / accounts off — keep local IDB */
      } finally {
        inFlight.current = false;
      }
    };

    void run();

    const onVis = () => {
      if (document.visibilityState !== 'visible') return;
      if (visTimer.current) clearTimeout(visTimer.current);
      visTimer.current = setTimeout(() => {
        void run();
      }, VISIBILITY_DEBOUNCE_MS);
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVis);
      if (visTimer.current) clearTimeout(visTimer.current);
    };
  }, []);

  return <>{children}</>;
}
