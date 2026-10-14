import { spriteFor, summitSprites } from '@encore/game-summit';
import { prefersReducedMotion } from './motion.js';

export interface SpriteProps {
  species: string;
  back?: boolean;
  shiny?: boolean;
  /** Manifest style (from the skin). */
  style?: string | undefined;
  /** Integer scale; sizes come from the manifest so nothing shifts on load. */
  scale?: number;
  fainted?: boolean;
  /** Decorative sprites (the text already names the Pokémon) get empty alt. */
  decorative?: boolean;
  /** Load at once (sheets and the active pair); default is lazy. */
  eager?: boolean;
}

/** Pixel-art sprite at an integer scale, or a sized placeholder for a typed miss. */
export function Sprite({
  species,
  back,
  shiny,
  style = 'gen3',
  scale = 2,
  fainted,
  decorative,
  eager,
}: SpriteProps) {
  let sprite = spriteFor(species, { style, back: !!back, shiny: !!shiny });
  // Fall back to the default style rather than a hole when a skin style is not
  // mirrored, and to still sprites when motion is reduced (GIFs cannot pause).
  if ((!sprite.ok || (sprite.animated && prefersReducedMotion())) && style !== 'gen3') {
    sprite = spriteFor(species, { back: !!back, shiny: !!shiny });
  }
  const factor = Math.max(1, Math.round(scale));
  if (!sprite.ok) {
    return (
      <span
        className="summit-sprite summit-sprite--missing"
        style={{ width: 64 * factor, height: 64 * factor }}
        role={decorative ? undefined : 'img'}
        aria-label={decorative ? undefined : species}
        data-miss={sprite.reason}
      >
        {species.slice(0, 1)}
      </span>
    );
  }
  return (
    <img
      className={`summit-sprite${fainted ? ' summit-sprite--fainted' : ''}`}
      src={sprite.url}
      width={sprite.w * factor}
      height={sprite.h * factor}
      alt={decorative ? '' : species}
      draggable={false}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
    />
  );
}

/** Trainer sprite by sprite id (`red-gen3`). */
export function TrainerSprite({
  spriteId,
  name,
  scale = 2,
}: {
  spriteId: string;
  name: string;
  scale?: number;
}) {
  const sprite = summitSprites.trainerSprite(spriteId);
  if (!sprite.ok)
    return <span className="summit-sprite summit-sprite--missing">{name.slice(0, 1)}</span>;
  return (
    <img
      className="summit-sprite"
      src={sprite.url}
      width={sprite.w * scale}
      height={sprite.h * scale}
      alt={name}
      draggable={false}
    />
  );
}
