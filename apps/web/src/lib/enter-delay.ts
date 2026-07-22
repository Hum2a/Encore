/** Stagger delay for homepage-style enter animations (capped for long lists). */
export function enterDelay(
  index: number,
  base = 0.12,
  step = 0.08,
  maxIndex = 12,
): { animationDelay: string } {
  const i = Math.min(Math.max(0, index), maxIndex);
  return { animationDelay: `${base + i * step}s` };
}
