import { puzzleContext, summitContent, summitGameModule } from '@encore/game-summit';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CARD_W, cardSpriteUrl, drawShareCard, shareCardImage } from './share-card.js';

const { puzzle } = summitGameModule.generate({ seed: 'share-card', difficulty: 'medium' });
const team = puzzleContext(summitContent, puzzle).team;

function recorder() {
  const calls: Array<[string, unknown[]]> = [];
  const ctx = new Proxy(
    {},
    {
      get:
        (_t, key: string) =>
        (...args: unknown[]) =>
          calls.push([key, args]),
      set: () => true,
    },
  ) as unknown as CanvasRenderingContext2D;
  return { ctx, calls };
}

const card = (revealTeam: boolean) => ({
  variant: 'won' as const,
  title: 'Summit 2026-11-01 - Red at Mt. Silver',
  headline: 'Beat Red in 19 turns with 3 left',
  score: 736,
  trainer: 'Red',
  team: team.map((set, slot) => ({
    species: revealTeam ? set.species : null,
    fainted: slot % 2 === 0,
  })),
});

describe('share card', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('draws the title, headline and score, with tiles for a hidden team', () => {
    const { ctx, calls } = recorder();
    drawShareCard(ctx, card(false), []);
    const texts = calls.filter(([k]) => k === 'fillText').map(([, a]) => a[0]);
    expect(texts).toEqual(
      expect.arrayContaining([
        'Summit 2026-11-01 - Red at Mt. Silver',
        'Beat Red in 19 turns with 3 left',
        'Battle Score 736',
      ]),
    );
    expect(calls.filter(([k]) => k === 'drawImage')).toHaveLength(0);
    // Background, panel and six tiles.
    expect(calls.filter(([k]) => k === 'fillRect')).toHaveLength(8);
    expect(calls[0]).toEqual(['fillRect', [0, 0, CARD_W, 630]]);
  });

  it('draws sprites when the team is revealed', () => {
    const { ctx, calls } = recorder();
    const img = {} as CanvasImageSource;
    drawShareCard(
      ctx,
      card(true),
      team.map(() => img),
    );
    expect(calls.filter(([k]) => k === 'drawImage')).toHaveLength(6);
  });

  it('only resolves sprites for a revealed team', () => {
    expect(cardSpriteUrl(null)).toBeNull();
    expect(cardSpriteUrl(team[0]!.species)).toMatch(/^\//);
  });

  it('uses the share sheet when it takes files, else saves the PNG', async () => {
    const blob = new Blob(['x'], { type: 'image/png' });
    const share = vi.fn(async () => undefined);
    vi.stubGlobal('navigator', { ...navigator, canShare: () => true, share });
    expect(await shareCardImage(blob, 'text', 'a.png')).toBe('shared');
    expect(share).toHaveBeenCalledWith(expect.objectContaining({ text: 'text' }));

    vi.stubGlobal('navigator', { ...navigator, canShare: undefined });
    URL.createObjectURL = vi.fn(() => 'blob:x');
    URL.revokeObjectURL = vi.fn();
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    expect(await shareCardImage(blob, 'text', 'a.png')).toBe('downloaded');
    expect(click).toHaveBeenCalled();
  });
});
