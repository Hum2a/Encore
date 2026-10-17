import { puzzleContext, summitContent, summitGameModule } from '@encore/game-summit';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { shareBackgroundFill } from './delight-helpers.js';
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
  foe: {
    name: 'Red',
    sprite: 'red-gen3',
    team: team.map((set) => ({ species: set.species, fainted: true })),
  },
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

  const img = {} as CanvasImageSource;
  const noImages = { player: [], foe: [], trainer: null };

  it('draws both sides, VS, the headline and the score; tiles for a hidden team', () => {
    const { ctx, calls } = recorder();
    drawShareCard(ctx, card(false), { ...noImages, foe: team.map(() => img), trainer: img });
    const texts = calls.filter(([k]) => k === 'fillText').map(([, a]) => a[0]);
    expect(texts).toEqual(
      expect.arrayContaining([
        'Summit 2026-11-01 - Red at Mt. Silver',
        'Beat Red in 19 turns with 3 left',
        'You',
        'Red',
        'VS',
        'Battle Score 736',
      ]),
    );
    // The trainer's six and their sprite; the player's six as tiles.
    expect(calls.filter(([k]) => k === 'drawImage')).toHaveLength(7);
    // Background, two panels and six tiles.
    expect(calls.filter(([k]) => k === 'fillRect')).toHaveLength(9);
    expect(calls[0]).toEqual(['fillRect', [0, 0, CARD_W, 630]]);
  });

  it('draws the player sprites when the team is revealed', () => {
    const { ctx, calls } = recorder();
    drawShareCard(ctx, card(true), {
      player: team.map(() => img),
      foe: team.map(() => img),
      trainer: null,
    });
    expect(calls.filter(([k]) => k === 'drawImage')).toHaveLength(12);
  });

  it('only resolves sprites for a revealed team', () => {
    expect(cardSpriteUrl(null)).toBeNull();
    expect(cardSpriteUrl(team[0]!.species)).toMatch(/^\//);
    expect(cardSpriteUrl(team[0]!.species, { shiny: true })).toMatch(/shiny|dex-shiny|\//);
  });

  it('honours share background options (R03)', () => {
    const { ctx, calls } = recorder();
    drawShareCard(ctx, card(false), noImages, { background: 'ink', shiny: false, skin: 'encore' });
    expect(calls[0]).toEqual(['fillRect', [0, 0, CARD_W, 630]]);
    expect(shareBackgroundFill({ background: 'ink', skin: 'encore' })).toBe('#0f1219');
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
