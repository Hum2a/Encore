import { spriteFor, summitSprites, type ShareCard } from '@encore/game-summit';
import {
  SHARE_BG_DEFAULTS,
  shareBackgroundFill,
  shareInkForBackground,
  type ShareExportOptions,
} from './delight-helpers.js';

/** Open Graph size, so the image previews well in chat apps. */
export const CARD_W = 1200;
export const CARD_H = 630;

export type { ShareExportOptions };
export { SHARE_BG_DEFAULTS };

/** Encore tokens (`tokens.css`); a canvas cannot read CSS variables per pixel. */
const COLORS = {
  bg: '#f4f6fb',
  surface: '#ffffff',
  ink: '#0f1219',
  muted: '#5c6578',
  border: '#d8dee9',
  standing: '#047857',
  down: '#5c6578',
  won: '#047857',
  lost: '#b91c1c',
};
const DISPLAY = "'Fraunces', Georgia, serif";
const UI = "'Source Sans 3', system-ui, sans-serif";

type Ctx = Pick<
  CanvasRenderingContext2D,
  | 'fillStyle'
  | 'strokeStyle'
  | 'lineWidth'
  | 'font'
  | 'textAlign'
  | 'globalAlpha'
  | 'fillRect'
  | 'strokeRect'
  | 'fillText'
  | 'drawImage'
  | 'imageSmoothingEnabled'
>;

/** Sprite URL for a slot, or null (hidden team or no mirrored sprite). */
export function cardSpriteUrl(
  species: string | null,
  options?: { shiny?: boolean },
): string | null {
  if (!species) return null;
  const sprite = spriteFor(species, { style: 'gen3', shiny: !!options?.shiny });
  return sprite.ok ? sprite.url : null;
}

export interface CardImages {
  player: ReadonlyArray<CanvasImageSource | null>;
  foe: ReadonlyArray<CanvasImageSource | null>;
  trainer: CanvasImageSource | null;
}

const PANEL = {
  player: { fill: '#e6f4ea', edge: '#9fd3b0', label: '#1f6b3a' },
  foe: { fill: '#fbe9e7', edge: '#f0b4aa', label: '#9a2b1d' },
};

/** Six slots in a 3 x 2 grid inside a panel: sprites, or tiles for a hidden team. */
function drawSix(
  ctx: Ctx,
  mons: ShareCard['team'],
  images: ReadonlyArray<CanvasImageSource | null>,
  x: number,
  y: number,
) {
  const size = 104;
  const gap = 14;
  mons.forEach((mon, slot) => {
    const cx = x + (slot % 3) * (size + gap);
    const cy = y + Math.floor(slot / 3) * (size + gap);
    const image = images[slot] ?? null;
    ctx.globalAlpha = mon.fainted ? 0.28 : 1;
    if (image) {
      ctx.drawImage(image, cx, cy, size, size);
    } else {
      ctx.fillStyle = mon.fainted ? COLORS.down : COLORS.standing;
      ctx.fillRect(cx + 18, cy + 18, size - 36, size - 36);
    }
    ctx.globalAlpha = 1;
  });
}

/**
 * Draws the card: you against the trainer, each side on its own pastel panel
 * with its six (yours as tiles on today's official battle), the result and
 * the Battle Score.
 */
export function drawShareCard(
  ctx: Ctx,
  card: ShareCard,
  images: CardImages,
  options: ShareExportOptions = SHARE_BG_DEFAULTS,
): void {
  const bg = shareBackgroundFill(options);
  const tones = shareInkForBackground(options.background);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  ctx.textAlign = 'left';
  ctx.fillStyle = tones.muted;
  ctx.font = `600 28px ${UI}`;
  ctx.fillText(card.title, 64, 76);
  ctx.fillStyle =
    card.variant === 'won' ? COLORS.won : card.variant === 'void' ? tones.muted : COLORS.lost;
  ctx.font = `700 46px ${DISPLAY}`;
  ctx.fillText(card.headline, 64, 134, CARD_W - 128);

  ctx.imageSmoothingEnabled = false;
  const panelY = 168;
  const panelW = 440;
  const panelH = 330;
  const sides = [
    { x: 64, colors: PANEL.player, label: 'You', mons: card.team, imgs: images.player },
    {
      x: CARD_W - 64 - panelW,
      colors: PANEL.foe,
      label: card.foe.name,
      mons: card.foe.team,
      imgs: images.foe,
    },
  ];
  for (const side of sides) {
    ctx.fillStyle = side.colors.fill;
    ctx.fillRect(side.x, panelY, panelW, panelH);
    ctx.strokeStyle = side.colors.edge;
    ctx.lineWidth = 3;
    ctx.strokeRect(side.x, panelY, panelW, panelH);
    ctx.fillStyle = side.colors.label;
    ctx.font = `700 32px ${DISPLAY}`;
    ctx.textAlign = 'left';
    ctx.fillText(side.label, side.x + 24, panelY + 48, panelW - 140);
    drawSix(ctx, side.mons, side.imgs, side.x + 43, panelY + 72);
  }
  if (images.trainer) {
    ctx.drawImage(images.trainer, sides[1]!.x + panelW - 92, panelY + 6, 80, 80);
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = tones.ink;
  ctx.font = `800 64px ${DISPLAY}`;
  ctx.fillText('VS', CARD_W / 2, panelY + panelH / 2 + 22);

  ctx.textAlign = 'left';
  ctx.fillStyle = tones.ink;
  ctx.font = `700 52px ${DISPLAY}`;
  ctx.fillText(card.score === null ? 'No score' : `Battle Score ${card.score}`, 64, 572);
  ctx.textAlign = 'right';
  ctx.fillStyle = tones.muted;
  ctx.font = `600 28px ${UI}`;
  ctx.fillText('encore.casa/summit', CARD_W - 64, 572);
}

function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

/** Renders the card to a PNG blob (sprites are same-origin, so the canvas stays clean). */
export async function renderShareCard(
  card: ShareCard,
  options: ShareExportOptions = SHARE_BG_DEFAULTS,
): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not available');
  await document.fonts?.ready.catch(() => undefined);
  const sprites = (mons: ShareCard['team']) =>
    Promise.all(
      mons.map((mon) => {
        const url = cardSpriteUrl(mon.species, { shiny: options.shiny });
        return url ? loadImage(url) : Promise.resolve(null);
      }),
    );
  const trainer = summitSprites.trainerSprite(card.foe.sprite);
  const [player, foe, trainerImage] = await Promise.all([
    sprites(card.team),
    sprites(card.foe.team),
    trainer.ok ? loadImage(trainer.url) : Promise.resolve(null),
  ]);
  drawShareCard(ctx, card, { player, foe, trainer: trainerImage }, options);
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No image'))), 'image/png'),
  );
}

export type ShareImageResult = 'shared' | 'downloaded' | 'cancelled';

/**
 * Share the image through the system share sheet when it takes files,
 * otherwise save it (the text share stays the default "Share result").
 */
export async function shareCardImage(
  blob: Blob,
  text: string,
  filename: string,
): Promise<ShareImageResult> {
  const file = new File([blob], filename, { type: 'image/png' });
  if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text });
      return 'shared';
    } catch (error) {
      if ((error as Error).name === 'AbortError') return 'cancelled';
    }
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return 'downloaded';
}
