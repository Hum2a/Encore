import { useCallback, useEffect, useState } from 'react';

const STORAGE_KEY = 'encore:devtools';

function readStorageFlag(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function syncFromUrl(): void {
  if (typeof window === 'undefined') return;
  const params = new URLSearchParams(window.location.search);
  const flag = params.get('devtools');
  if (flag === '1' || flag === 'true') {
    try {
      localStorage.setItem(STORAGE_KEY, '1');
    } catch {
      // ignore quota / private mode
    }
  } else if (flag === '0' || flag === 'false') {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }
}

/** True in Vite DEV, or when localStorage / ?devtools=1 enables tools. */
export function isDevToolsEnabled(): boolean {
  if (typeof window !== 'undefined') {
    syncFromUrl();
  }
  if (import.meta.env.DEV) return true;
  return readStorageFlag();
}

export function setDevToolsEnabled(enabled: boolean): void {
  try {
    if (enabled) localStorage.setItem(STORAGE_KEY, '1');
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
  window.dispatchEvent(new Event('encore:devtools'));
}

/** React hook for developer-tool visibility. */
export function useDevTools(): {
  enabled: boolean;
  setEnabled: (enabled: boolean) => void;
} {
  const [enabled, setEnabledState] = useState(() => isDevToolsEnabled());

  useEffect(() => {
    const refresh = () => setEnabledState(isDevToolsEnabled());
    refresh();
    window.addEventListener('storage', refresh);
    window.addEventListener('encore:devtools', refresh);
    return () => {
      window.removeEventListener('storage', refresh);
      window.removeEventListener('encore:devtools', refresh);
    };
  }, []);

  const setEnabled = useCallback((next: boolean) => {
    setDevToolsEnabled(next);
    setEnabledState(isDevToolsEnabled());
  }, []);

  return { enabled, setEnabled };
}
