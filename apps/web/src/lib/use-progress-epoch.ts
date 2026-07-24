import { useSyncExternalStore } from 'react';
import { getProgressEpoch, subscribeProgressEpoch } from '../lib/progress-sync.js';

/** Re-render when signed-in progress is hydrated into IndexedDB. */
export function useProgressEpoch(): number {
  return useSyncExternalStore(subscribeProgressEpoch, getProgressEpoch, getProgressEpoch);
}
