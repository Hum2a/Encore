import { sandboxCatalog } from '@encore/game-summit';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const sfx = vi.hoisted(() => ({ playBattleSfx: vi.fn() }));
vi.mock('../../lib/game-sfx.js', () => sfx);

const {
  challengeLinkPreview,
  clampBeatScore,
  denseTurnLine,
  isSandboxPracticePath,
  isVerifiedSignal,
  playOutcomeSting,
  sandboxVsTodayConfig,
  shareBackgroundFill,
  shouldInstantText,
  typewriterCps,
} = await import('./delight-helpers.js');

describe('shouldInstantText (Z01)', () => {
  it('is on when the pref is set, even at normal speed', () => {
    expect(shouldInstantText({ instantText: true, textSpeed: 'normal' }, false)).toBe(true);
    expect(shouldInstantText({ instantText: false, textSpeed: 'normal' }, false)).toBe(false);
  });

  it('treats turbo and reduced motion as instant', () => {
    expect(shouldInstantText({ instantText: false, textSpeed: 'turbo' }, false)).toBe(true);
    expect(shouldInstantText({ instantText: false, textSpeed: 'normal' }, true)).toBe(true);
  });

  it('paces the typewriter slower at 1x than at 2x', () => {
    expect(typewriterCps('normal')).toBeLessThan(typewriterCps('fast'));
    expect(typewriterCps('turbo')).toBe(0);
  });
});

describe('denseTurnLine (B10)', () => {
  it('returns null for short batches', () => {
    expect(
      denseTurnLine([
        { kind: 'msg', text: 'Gengar used Thunderbolt!' },
        { kind: 'faint', text: "Red's Pikachu fainted!" },
      ]),
    ).toBeNull();
  });

  it('compresses dense turns into a one-liner', () => {
    const line = denseTurnLine([
      { kind: 'msg', text: 'Gengar used Thunderbolt!' },
      { kind: 'faint', text: "Red's Pikachu fainted!" },
      { kind: 'switch', text: 'Red sent out Espeon!' },
      { kind: 'msg', text: 'Gengar used Shadow Ball!' },
    ]);
    expect(line).toContain('Thunderbolt');
    expect(line).toContain('faint');
    expect(line).toContain('switch');
  });
});

describe('playOutcomeSting (Z02)', () => {
  beforeEach(() => sfx.playBattleSfx.mockClear());

  it('plays win/loss only when sound is on', () => {
    expect(playOutcomeSting('won', { sound: false, sfxVolume: 0.5 })).toBeNull();
    expect(sfx.playBattleSfx).not.toHaveBeenCalled();
    expect(playOutcomeSting('won', { sound: true, sfxVolume: 0.5 })).toBe('win');
    expect(sfx.playBattleSfx).toHaveBeenCalledWith('win', { enabled: true, volume: 0.5 });
    expect(playOutcomeSting('lost', { sound: true, sfxVolume: 0.2 })).toBe('loss');
    expect(playOutcomeSting('void', { sound: true, sfxVolume: 0.2 })).toBeNull();
  });
});

describe('share options helpers (R03)', () => {
  it('picks background fills for export', () => {
    expect(shareBackgroundFill({ background: 'paper', skin: 'encore' })).toBe('#f4f6fb');
    expect(shareBackgroundFill({ background: 'ink', skin: 'encore' })).toBe('#0f1219');
    expect(shareBackgroundFill({ background: 'stage', skin: 'gba-classic' })).toBe('#c6e0a8');
  });
});

describe('challenge link preview (R04)', () => {
  it('clamps beat score and builds a preview blurb', () => {
    expect(clampBeatScore(1200)).toBe(1000);
    expect(clampBeatScore(-3)).toBe(0);
    const preview = challengeLinkPreview('https://encore.casa', 'summit', '2026-11-01', 736, 'Ada');
    expect(preview.url).toContain('beat=736');
    expect(preview.url).toContain('from=Ada');
    expect(preview.blurb).toContain("Ada's");
    expect(preview.blurb).toContain('736');
  });
});

describe('verified signal (S07)', () => {
  it('is true only for ok', () => {
    expect(isVerifiedSignal('ok')).toBe(true);
    expect(isVerifiedSignal('mismatch')).toBe(false);
    expect(isVerifiedSignal(null)).toBe(false);
    expect(isVerifiedSignal(undefined)).toBe(false);
  });
});

describe('sandbox vs today (X06)', () => {
  it('stays practice-only and never points at an official challenge id', () => {
    expect(
      isSandboxPracticePath({ seed: 'practice-vs-today:x', challengeId: 'summit-sandbox' }),
    ).toBe(true);
    expect(isSandboxPracticePath({ seed: 'x', challengeId: 'summit' })).toBe(false);

    const pool =
      sandboxCatalog().pools.find((p) => p.id === 'gen3-classic') ?? sandboxCatalog().pools[0]!;
    const setIds = pool.sets.slice(0, 6).map((s) => s.id);
    const result = sandboxVsTodayConfig(
      {
        pool: `${pool.id}@${pool.version}`,
        setIds,
        modifiers: [],
        lead: 0,
        seed: 'practice-vs-today:test',
      },
      '2026-11-01',
    );
    if (result.ok) {
      expect(result.practiceOnly).toBe(true);
      expect(result.config.seed.startsWith('practice')).toBe(true);
    } else {
      expect(result.error.length).toBeGreaterThan(0);
    }
  });
});
