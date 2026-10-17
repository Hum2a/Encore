import type { GrovePlayState, GrovePuzzle } from '@encore/game-grove';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GroveBoard } from './grove-board';

// @ts-expect-error React act testing environment flag for jsdom
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver ??= ResizeObserverStub as unknown as typeof ResizeObserver;
window.matchMedia ??= (query: string) =>
  ({
    matches: false,
    media: query,
    onchange: null,
    addListener() {},
    removeListener() {},
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent() {
      return false;
    },
  }) as MediaQueryList;

const puzzle: GrovePuzzle = {
  version: 1,
  taxonomyVersion: 1,
  targetId: '2930137', // Tomato
  difficulty: 'easy',
  maxGuesses: 20,
};

const playState: GrovePlayState = {
  puzzle,
  guesses: [
    {
      plantId: '2930262', // Potato
      sharedTaxonId: '2928997', // Solanum
      correct: false,
    },
  ],
  hints: [],
  status: 'playing',
  gaveUp: false,
};

function typeIntoInput(input: HTMLInputElement, value: string) {
  const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    'value',
  )?.set;
  nativeInputValueSetter?.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('GroveBoard already-guessed prevention', () => {
  let container: HTMLDivElement;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  it('excludes already guessed plants from the search suggestions', async () => {
    const onMove = vi.fn();
    const root = createRoot(container);

    await act(async () => {
      root.render(
        React.createElement(GroveBoard, {
          puzzle,
          playState,
          onMove,
          solved: false,
        }),
      );
    });

    const input = container.querySelector<HTMLInputElement>('input[type="text"]');
    expect(input).not.toBeNull();

    await act(async () => {
      typeIntoInput(input!, 'pot');
    });

    const suggestions = Array.from(container.querySelectorAll('.grove-suggestions button')).map(
      (btn) => btn.textContent,
    );

    expect(suggestions.some((s) => s?.includes('Potato') && s?.includes('Solanum tuberosum'))).toBe(
      false,
    );

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('disables the Guess button and shows a warning when an already guessed plant is entered', async () => {
    const onMove = vi.fn();
    const root = createRoot(container);

    await act(async () => {
      root.render(
        React.createElement(GroveBoard, {
          puzzle,
          playState,
          onMove,
          solved: false,
        }),
      );
    });

    const input = container.querySelector<HTMLInputElement>('input[type="text"]');
    const guessButton = container.querySelector<HTMLButtonElement>(
      'button[data-grove-action="guess"]',
    );
    expect(input).not.toBeNull();
    expect(guessButton).not.toBeNull();

    await act(async () => {
      typeIntoInput(input!, 'Potato');
    });

    // The Guess button should be disabled
    expect(guessButton?.disabled).toBe(true);

    // Warning message should be visible
    const message = container.querySelector('.grove-message');
    expect(message?.textContent).toContain('You have already guessed Potato (Guess #1)');

    // Attempting to press Enter should not trigger onMove
    await act(async () => {
      input!.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
      );
    });
    expect(onMove).not.toHaveBeenCalled();

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('allows submitting a plant that has not been guessed yet', async () => {
    const onMove = vi.fn().mockReturnValue(true);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        React.createElement(GroveBoard, {
          puzzle,
          playState,
          onMove,
          solved: false,
        }),
      );
    });

    const input = container.querySelector<HTMLInputElement>('input[type="text"]');
    const guessButton = container.querySelector<HTMLButtonElement>(
      'button[data-grove-action="guess"]',
    );

    await act(async () => {
      typeIntoInput(input!, 'Sunflower');
    });

    // Guess button should be enabled
    expect(guessButton?.disabled).toBe(false);

    // Click Guess
    await act(async () => {
      guessButton!.click();
    });

    expect(onMove).toHaveBeenCalledWith({
      type: 'guess',
      plantId: '9206251', // Sunflower
    });

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('opens plant detail modal when clicking a plant in previous guesses feed', async () => {
    const onMove = vi.fn();
    const root = createRoot(container);

    await act(async () => {
      root.render(
        React.createElement(GroveBoard, {
          puzzle,
          playState,
          onMove,
          solved: false,
        }),
      );
    });

    const guessItemBtn = container.querySelector<HTMLButtonElement>('.grove-history-feed__btn');
    expect(guessItemBtn).not.toBeNull();
    expect(guessItemBtn?.textContent).toContain('Potato');

    await act(async () => {
      guessItemBtn!.click();
    });

    // Detail modal should open
    const modal = container.querySelector('.grove-detail-sheet');
    expect(modal).not.toBeNull();
    expect(modal?.textContent).toContain('Potato');
    expect(modal?.textContent).toContain('Solanum tuberosum');

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });
});
