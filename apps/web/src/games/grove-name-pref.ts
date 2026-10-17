export type GroveNameStyle = 'common' | 'scientific';

export const GROVE_NAME_PREF_KEY = 'encore:grove-names';

const listeners = new Set<() => void>();
let current: GroveNameStyle = 'common';
let loaded = false;

function readStored(): GroveNameStyle {
  try {
    if (typeof localStorage === 'undefined') return 'common';
    return localStorage.getItem(GROVE_NAME_PREF_KEY) === 'scientific' ? 'scientific' : 'common';
  } catch {
    return 'common';
  }
}

export function readGroveNameStyle(): GroveNameStyle {
  if (!loaded) {
    loaded = true;
    current = readStored();
  }
  return current;
}

export function writeGroveNameStyle(style: GroveNameStyle): void {
  current = style;
  loaded = true;
  try {
    localStorage.setItem(GROVE_NAME_PREF_KEY, style);
  } catch {
    /* private mode */
  }
  for (const listener of listeners) listener();
}

export function subscribeGroveNameStyle(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function formatSpeciesLabel(
  common: string,
  scientific: string,
  style: GroveNameStyle,
): { primary: string; secondary: string | null } {
  if (style === 'scientific') {
    return { primary: scientific, secondary: common !== scientific ? common : null };
  }
  return { primary: common, secondary: common !== scientific ? scientific : null };
}
