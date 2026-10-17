export type KinshipNameStyle = 'common' | 'scientific';

export const KINSHIP_NAME_PREF_KEY = 'encore:kinship-names';

const listeners = new Set<() => void>();
let current: KinshipNameStyle = 'common';
let loaded = false;

function readStored(): KinshipNameStyle {
  try {
    if (typeof localStorage === 'undefined') return 'common';
    return localStorage.getItem(KINSHIP_NAME_PREF_KEY) === 'scientific' ? 'scientific' : 'common';
  } catch {
    return 'common';
  }
}

export function readKinshipNameStyle(): KinshipNameStyle {
  if (!loaded) {
    loaded = true;
    current = readStored();
  }
  return current;
}

export function writeKinshipNameStyle(style: KinshipNameStyle): void {
  current = style;
  loaded = true;
  try {
    localStorage.setItem(KINSHIP_NAME_PREF_KEY, style);
  } catch {
    /* private mode */
  }
  for (const listener of listeners) listener();
}

export function subscribeKinshipNameStyle(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function formatSpeciesLabel(
  common: string,
  scientific: string,
  style: KinshipNameStyle,
): { primary: string; secondary: string | null } {
  if (style === 'scientific') {
    return { primary: scientific, secondary: common !== scientific ? common : null };
  }
  return { primary: common, secondary: common !== scientific ? scientific : null };
}
