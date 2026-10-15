import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ResultSheet } from './result-sheet.js';

// @ts-expect-error React act testing environment flag for jsdom
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

describe('ResultSheet', () => {
  let root: Root;
  let container: HTMLDivElement;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  function render(props: Partial<Parameters<typeof ResultSheet>[0]> = {}) {
    act(() => {
      root.render(
        <MemoryRouter>
          <ResultSheet
            open
            outcome="won"
            forfeited={false}
            trainerName="Red"
            playerPips={['standing', 'standing', 'standing', 'standing', 'standing', 'standing']}
            trainerPips={['down', 'down', 'down', 'down', 'down', 'down']}
            left={6}
            turns={12}
            score={{ score: 820, breakdown: { base: 820 } as never }}
            onShare={vi.fn()}
            onShareImage={vi.fn()}
            onReplay={vi.fn()}
            onChallenge={vi.fn()}
            onClose={vi.fn()}
            {...props}
          />
        </MemoryRouter>,
      );
    });
  }

  it('puts Copy result and View replay before More', () => {
    render();
    const buttons = [...container.querySelectorAll('.summit-result__actions button')].map(
      (b) => b.textContent,
    );
    expect(buttons[0]).toBe('Copy result');
    expect(buttons[1]).toBe('View replay');
    expect(container.querySelector('.summit-result__more')).not.toBeNull();
    expect(container.querySelector('.summit-result__more')?.textContent).toContain('Share image');
    expect(container.querySelector('.summit-result__more')?.textContent).toContain(
      'Challenge a friend',
    );
  });

  it('shows challenge best comparison on wins', () => {
    render({ priorChallengeBest: 760 });
    expect(container.textContent).toContain('New best on this challenge: 820 (+60 vs your previous 760)');
  });

  it('shows first-win copy when there is no prior best', () => {
    render({ priorChallengeBest: null });
    expect(container.textContent).toContain('First win on this challenge');
  });

  it('explains void vs streak on official battles', () => {
    render({ outcome: 'void' });
    expect(container.textContent).toContain('daily win streak is unchanged');
    expect(container.textContent).toContain('Unlike giving up');
  });

  it('explains forfeit streak reset on official battles', () => {
    render({ outcome: 'lost', forfeited: true, practice: false });
    expect(container.textContent).toContain('resets your daily win streak to 0');
  });

  it('prioritizes practice and report actions when voided (S06)', () => {
    const onPractice = vi.fn();
    const onReport = vi.fn();
    render({
      outcome: 'void',
      score: null,
      onShare: undefined,
      onReplay: undefined,
      onPractice,
      onReport,
      onHome: vi.fn(),
    });
    expect(container.textContent).toContain('Practice today');
    expect(container.textContent).toContain('Report a problem');
    const buttons = [...container.querySelectorAll('.summit-result__actions button')].map(
      (b) => b.textContent,
    );
    expect(buttons[0]).toBe("Practice today's six");
    expect(buttons[1]).toBe('Report a problem');
  });

  it('shows the post-win sound prompt when requested (B04)', () => {
    const onEnable = vi.fn();
    render({
      soundPrompt: true,
      onEnableSound: onEnable,
      onDismissSoundPrompt: vi.fn(),
    });
    expect(container.textContent).toContain('Turn on sounds');
    act(() => {
      [...container.querySelectorAll('button')]
        .find((b) => b.textContent === 'Turn on sounds')!
        .click();
    });
    expect(onEnable).toHaveBeenCalled();
  });
});
