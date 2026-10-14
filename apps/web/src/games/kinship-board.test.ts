import type { KinshipPlayState, KinshipPuzzle } from '@encore/game-kinship';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { KinshipBoard } from './kinship-board';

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

const puzzle: KinshipPuzzle = {
  version: 1,
  taxonomyVersion: 1,
  targetId: '5219404', // Lion
  difficulty: 'easy',
  maxGuesses: 20,
};

const playState: KinshipPlayState = {
  puzzle,
  guesses: [
    {
      animalId: '5219416', // Tiger (Panthera tigris)
      sharedTaxonId: '2435194', // Panthera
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

describe('KinshipBoard already-guessed prevention', () => {
  let container: HTMLDivElement;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  it('excludes already guessed animals from the search suggestions', async () => {
    const onMove = vi.fn();
    const root = createRoot(container);

    await act(async () => {
      root.render(
        React.createElement(KinshipBoard, {
          puzzle,
          playState,
          onMove,
          solved: false,
        }),
      );
    });

    const input = container.querySelector<HTMLInputElement>('input[type="text"]');
    expect(input).not.toBeNull();

    // Type "tig" which matches Tiger (5219416) and Tigon
    await act(async () => {
      typeIntoInput(input!, 'tig');
    });

    const suggestions = Array.from(container.querySelectorAll('.kinship-suggestions button')).map(
      (btn) => btn.textContent,
    );

    // Tiger was already guessed, so it must not be in suggestions
    expect(suggestions.some((s) => s?.includes('Tiger') && s?.includes('Panthera tigris'))).toBe(
      false,
    );

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('disables the Guess button and shows a warning when an already guessed animal is entered', async () => {
    const onMove = vi.fn();
    const root = createRoot(container);

    await act(async () => {
      root.render(
        React.createElement(KinshipBoard, {
          puzzle,
          playState,
          onMove,
          solved: false,
        }),
      );
    });

    const input = container.querySelector<HTMLInputElement>('input[type="text"]');
    const guessButton = container.querySelector<HTMLButtonElement>(
      'button[data-kinship-action="guess"]',
    );
    expect(input).not.toBeNull();
    expect(guessButton).not.toBeNull();

    // Type exact name of already guessed animal "Tiger"
    await act(async () => {
      typeIntoInput(input!, 'Tiger');
    });

    // The Guess button should be disabled
    expect(guessButton?.disabled).toBe(true);

    // Warning message should be visible
    const message = container.querySelector('.kinship-message');
    expect(message?.textContent).toContain('You have already guessed Tiger (Guess #1)');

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

  it('allows submitting an animal that has not been guessed yet', async () => {
    const onMove = vi.fn().mockReturnValue(true);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        React.createElement(KinshipBoard, {
          puzzle,
          playState,
          onMove,
          solved: false,
        }),
      );
    });

    const input = container.querySelector<HTMLInputElement>('input[type="text"]');
    const guessButton = container.querySelector<HTMLButtonElement>(
      'button[data-kinship-action="guess"]',
    );

    // Type "Cheetah" (Acinonyx jubatus), not guessed yet
    await act(async () => {
      typeIntoInput(input!, 'Cheetah');
    });

    // Guess button should be enabled
    expect(guessButton?.disabled).toBe(false);

    // Click Guess
    await act(async () => {
      guessButton!.click();
    });

    expect(onMove).toHaveBeenCalledWith({
      type: 'guess',
      animalId: '2435270', // Cheetah
    });

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('opens animal detail modal when clicking an animal in previous guesses feed', async () => {
    const onMove = vi.fn();
    const root = createRoot(container);

    await act(async () => {
      root.render(
        React.createElement(KinshipBoard, {
          puzzle,
          playState,
          onMove,
          solved: false,
        }),
      );
    });

    const guessItemBtn = container.querySelector<HTMLButtonElement>('.kinship-history-feed__btn');
    expect(guessItemBtn).not.toBeNull();
    expect(guessItemBtn?.textContent).toContain('Tiger');

    await act(async () => {
      guessItemBtn!.click();
    });

    // Detail modal should open
    const modal = container.querySelector('.kinship-detail-sheet');
    expect(modal).not.toBeNull();
    expect(modal?.textContent).toContain('Tiger');
    expect(modal?.textContent).toContain('Panthera tigris');

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });
});
