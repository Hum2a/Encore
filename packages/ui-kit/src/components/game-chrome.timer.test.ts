import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Timer } from './game-chrome.js';

describe('Timer', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    vi.useFakeTimers();
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    vi.useRealTimers();
  });

  it('restarts from a new initialMs while running instead of keeping the old baseline', () => {
    const ticks: number[] = [];

    act(() => {
      root.render(
        createElement(Timer, {
          running: true,
          initialMs: 5000,
          onTick: (ms: number) => {
            ticks.push(ms);
          },
        }),
      );
    });

    expect(container.textContent).toBe('0:05');

    act(() => {
      vi.advanceTimersByTime(250);
    });
    expect(ticks.at(-1)).toBeGreaterThanOrEqual(5000);

    act(() => {
      root.render(
        createElement(Timer, {
          running: true,
          initialMs: 0,
          onTick: (ms: number) => {
            ticks.push(ms);
          },
        }),
      );
    });

    expect(container.textContent).toBe('0:00');

    act(() => {
      vi.advanceTimersByTime(250);
    });

    const afterReset = ticks.at(-1) ?? -1;
    expect(afterReset).toBeGreaterThanOrEqual(0);
    expect(afterReset).toBeLessThan(500);
  });
});
