import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  downloadReplayPayload,
  isStagedReplayToken,
  loadStagedReplay,
  REPLAY_STAGE_PREFIX,
  replayPayloadShareText,
  stageReplayPayload,
} from './replay-stage.js';

const store = new Map<string, string>();

describe('replay staging (G02)', () => {
  afterEach(() => {
    store.clear();
    vi.unstubAllGlobals();
  });

  it('stages a payload under a short S1 token and loads it back', () => {
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value);
      },
      removeItem: (key: string) => {
        store.delete(key);
      },
    });
    vi.stubGlobal('crypto', {
      getRandomValues: (bytes: Uint8Array) => {
        for (let i = 0; i < bytes.length; i++) bytes[i] = (i * 3 + 7) & 0xff;
        return bytes;
      },
    });

    const payload = 'J1.abc123payload';
    const token = stageReplayPayload(payload);
    expect(isStagedReplayToken(token)).toBe(true);
    expect(loadStagedReplay(token)).toBe(payload);
    expect(store.get(`${REPLAY_STAGE_PREFIX}index`)).toContain(token.slice(3));
  });

  it('builds paste instructions for friends', () => {
    expect(replayPayloadShareText('summit', 'J1.x', 'https://encore.casa')).toContain(
      'https://encore.casa/summit/replay/load',
    );
  });

  it('downloads a replay file', () => {
    const clicks: string[] = [];
    const revoke: string[] = [];
    vi.stubGlobal('URL', {
      createObjectURL: () => 'blob:replay',
      revokeObjectURL: (url: string) => {
        revoke.push(url);
      },
    });
    const anchor = {
      href: '',
      download: '',
      rel: '',
      click: () => {
        clicks.push(anchor.download);
      },
      remove: () => {},
    };
    vi.spyOn(document, 'createElement').mockReturnValue(anchor as unknown as HTMLElement);
    vi.spyOn(document.body, 'appendChild').mockImplementation((node) => node);

    downloadReplayPayload('J1.payload', 'summit-replay.txt');
    expect(clicks).toEqual(['summit-replay.txt']);
    expect(revoke).toEqual(['blob:replay']);
  });
});
