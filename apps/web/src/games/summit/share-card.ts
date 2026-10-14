import { spriteFor, type ShareCard } from '@encore/game-summit';

/** Open Graph size, so the image previews well in chat apps. */
export const CARD_W = 1200;
export const CARD_H = 630;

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
export function cardSpriteUrl(species: string | null): string | null {
  if (!species) return null;
  const sprite = spriteFor(species, { style: 'gen3' });
  return sprite.ok ? sprite.url : null;
}

/** Draws the card. Images are the loaded sprites by slot (null draws a tile). */
export function drawShareCard(
  ctx: Ctx,
  card: ShareCard,
  images: ReadonlyArray<CanvasImageSource | null>,
): void {
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  ctx.fillStyle = COLORS.surface;
  ctx.fillRect(48, 48, CARD_W - 96, CARD_H - 96);
  ctx.strokeStyle = COLORS.border;
  ctx.lineWidth = 2;
  ctx.strokeRect(48, 48, CARD_W - 96, CARD_H - 96);

  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.muted;
  ctx.font = `600 30px ${UI}`;
  ctx.fillText(card.title, 96, 118);
  ctx.fillStyle =
    card.variant === 'won' ? COLORS.won : card.variant === 'void' ? COLORS.muted : COLORS.lost;
  ctx.font = `700 52px ${DISPLAY}`;
  ctx.fillText(card.headline, 96, 192, CARD_W - 192);

  // The six: sprites when revealed, otherwise standing/down tiles.
  const size = 128;
  const gap = 32;
  const left = (CARD_W - (size * 6 + gap * 5)) / 2;
  ctx.imageSmoothingEnabled = false;
  card.team.forEach((mon, slot) => {
    const x = left + slot * (size + gap);
    const y = 250;
    const image = images[slot] ?? null;
    if (image) {
      ctx.globalAlpha = mon.fainted ? 0.3 : 1;
      ctx.drawImage(image, x, y, size, size);
      ctx.globalAlpha = 1;
    } else {
      ctx.fillStyle = mon.fainted ? COLORS.down : COLORS.standing;
      ctx.globalAlpha = mon.fainted ? 0.35 : 1;
      ctx.fillRect(x + 16, y + 16, size - 32, size - 32);
      ctx.globalAlpha = 1;
    }
  });

  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.ink;
  ctx.font = `700 64px ${DISPLAY}`;
  ctx.fillText(card.score === null ? 'No score' : `Battle Score ${card.score}`, 96, 500);
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.muted;
  ctx.font = `600 30px ${UI}`;
  ctx.fillText('encore.casa/summit', CARD_W - 96, 500);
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
export async function renderShareCard(card: ShareCard): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not available');
  await document.fonts?.ready.catch(() => undefined);
  const images = await Promise.all(
    card.team.map((mon) => {
      const url = cardSpriteUrl(mon.species);
      return url ? loadImage(url) : Promise.resolve(null);
    }),
  );
  drawShareCard(ctx, card, images);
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
