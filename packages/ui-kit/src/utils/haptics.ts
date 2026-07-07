/** Optional haptics — gated by reduced-motion and user setting. */
export function vibrate(pattern: number | number[], enabled = true): void {
  if (!enabled) return;
  if (typeof navigator === 'undefined' || !navigator.vibrate) return;
  if (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    return;
  }
  navigator.vibrate(pattern);
}
