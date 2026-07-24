import { useEffect, useState } from 'react';
import { isCatalogGameAccessible } from '../games/registry.js';
import { fetchBetaAccess } from './auth.js';

export type CatalogAccess = 'loading' | 'ok' | 'locked';

/** Resolve whether a player-catalog game is playable for the current user. */
export function useCatalogAccess(gameId: string | undefined): CatalogAccess {
  const [access, setAccess] = useState<CatalogAccess>('loading');

  useEffect(() => {
    if (!gameId) {
      setAccess('ok');
      return;
    }
    let cancelled = false;
    setAccess('loading');
    void fetchBetaAccess()
      .then((b) => {
        if (cancelled) return;
        setAccess(isCatalogGameAccessible(gameId, b.isBetaTester) ? 'ok' : 'locked');
      })
      .catch(() => {
        if (!cancelled) {
          setAccess(isCatalogGameAccessible(gameId, false) ? 'ok' : 'locked');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [gameId]);

  return access;
}
