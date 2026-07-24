/** Admin chart colors from Encore CSS tokens (resolved at render). */
export function chartColors(el?: HTMLElement | null): {
  ink: string;
  muted: string;
  border: string;
  accent: string;
  surface: string;
  series: string[];
} {
  const styles = getComputedStyle(el ?? document.documentElement);
  const ink = styles.getPropertyValue('--encore-ink').trim() || '#0f1219';
  const muted = styles.getPropertyValue('--encore-muted').trim() || '#5c6578';
  const border = styles.getPropertyValue('--encore-border').trim() || '#d8dee9';
  const accent = styles.getPropertyValue('--encore-focus').trim() || '#0d9488';
  const surface = styles.getPropertyValue('--encore-surface').trim() || '#ffffff';
  return {
    ink,
    muted,
    border,
    accent,
    surface,
    series: [accent, ink, muted, '#ca8a04', '#ea580c', '#0284c7', '#65a30d', '#9f1239'],
  };
}

export function hasPositiveValues(
  rows: { value?: number; [k: string]: unknown }[],
  keys: string[],
): boolean {
  return rows.some((r) => keys.some((k) => Number(r[k] ?? r.value ?? 0) > 0));
}
