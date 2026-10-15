/**
 * Battle platforms, shared by every backdrop and by the sprite positions in
 * summit.css (`.summit-stage__foe` / `__ally`). The stage keeps the viewBox
 * ratio (16 / 10 = 100 x 62.5), so these percentages line up exactly. Keep
 * the CSS in step if they change.
 *
 * - Foe: the sprite's feet stand on the platform's centre.
 * - Ally: the back sprite (cropped flat at the bottom, as in Gen 3) sits on
 *   the stage's bottom edge, and its platform peeks out behind it.
 */
export const PLATFORMS = {
  foe: { x: 72, y: 66, rx: 15, ry: 3.2 },
  ally: { x: 27, y: 96, rx: 21, ry: 4 },
} as const;

const VIEW_H = 62.5;

export function StagePlatforms({ foeOpacity = 0.45, allyOpacity = 0.4 }) {
  const { foe, ally } = PLATFORMS;
  return (
    <>
      <ellipse
        cx={foe.x}
        cy={(foe.y * VIEW_H) / 100}
        rx={foe.rx}
        ry={foe.ry}
        fill="var(--summit-stage-ink)"
        opacity={foeOpacity}
      />
      <ellipse
        cx={ally.x}
        cy={(ally.y * VIEW_H) / 100}
        rx={ally.rx}
        ry={ally.ry}
        fill="var(--summit-stage-horizon)"
        opacity={allyOpacity}
      />
    </>
  );
}
