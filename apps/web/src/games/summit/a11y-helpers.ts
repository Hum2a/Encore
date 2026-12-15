/**
 * Summit a11y helpers (M04 recovery copy, M07 turn live region).
 * Pure functions - safe to unit test without the battle worker.
 */

export const CHUNK_RELOAD_SESSION_KEY = 'encore:chunk-reload';

export interface EngineRecoveryCopy {
  title: string;
  body: string;
  /** Button label. */
  action: string;
  /** Prefer a full page reload when the one-shot chunk reload already ran. */
  preferPageReload: boolean;
}

export interface EngineRecoveryContext {
  /** `navigator.onLine === false`. */
  offline?: boolean;
  /** Session already attempted the one-shot stale-chunk reload. */
  reloadAlreadyTried?: boolean;
}

/** Whether this tab already used the one-shot stale-chunk reload. */
export function staleChunkReloadTried(
  storage: Pick<Storage, 'getItem'> | null | undefined = typeof sessionStorage !== 'undefined'
    ? sessionStorage
    : null,
): boolean {
  try {
    return storage?.getItem(CHUNK_RELOAD_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

/**
 * Player-facing copy when the battle engine fails to load or stay online.
 * Goes beyond a bare fault code + "Reload battle".
 */
export function engineRecoveryCopy(
  code: string,
  ctx: EngineRecoveryContext = {},
): EngineRecoveryCopy {
  if (code === 'engine_unavailable') {
    if (ctx.offline) {
      return {
        title: 'Battle engine could not load',
        body: 'You appear to be offline. Check your connection, then try again. Your progress is saved on this device.',
        action: 'Try again',
        preferPageReload: false,
      };
    }
    if (ctx.reloadAlreadyTried) {
      return {
        title: 'Battle assets need a fresh load',
        body: 'Encore already tried one automatic refresh after an update. Reload the page again, or wait a moment if your network is flaky. Your progress is saved on this device.',
        action: 'Reload page',
        preferPageReload: true,
      };
    }
    return {
      title: 'Battle engine could not load',
      body: 'The battle scripts may be out of date after a site update. Reload to fetch a fresh copy. Your progress is saved on this device.',
      action: 'Reload battle',
      preferPageReload: false,
    };
  }

  if (code === 'timeout') {
    return {
      title: 'Battle engine timed out',
      body: 'The connection to the battle engine stalled. Your progress is saved - retry when the network is steady.',
      action: 'Retry',
      preferPageReload: false,
    };
  }

  return {
    title: 'Something went wrong in the battle',
    body: `The battle engine hit an error (${code}). Your progress is saved. Reload the battle to continue.`,
    action: 'Reload battle',
    preferPageReload: false,
  };
}

/**
 * One-line screen-reader summary of the latest log group (M07).
 * Empty when there is nothing to announce yet.
 */
export function turnSummaryText(
  groups: ReadonlyArray<readonly [number, readonly string[]]>,
): string {
  const last = groups[groups.length - 1];
  if (!last || last[1].length === 0) return '';
  const [turn, lines] = last;
  const label = turn === 0 ? 'Start' : `Turn ${turn}`;
  return `${label}: ${lines.join(' ')}`;
}
