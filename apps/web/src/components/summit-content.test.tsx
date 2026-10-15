import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SummitContent } from './summit-content.js';

const loaders = vi.hoisted(() => ({ challenge: vi.fn(), all: vi.fn() }));
vi.mock('@encore/game-summit/lazy', () => ({
  loadSummitContent: loaders.challenge,
  loadAllSummitContent: loaders.all,
}));
// @ts-expect-error React act testing environment flag for jsdom
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let root: Root;
let container: HTMLDivElement;
const render = async (node: ReactNode) => {
  await act(async () => root.render(node));
};
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});
beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  vi.resetAllMocks();
  loaders.challenge.mockResolvedValue(undefined);
  loaders.all.mockResolvedValue(undefined);
});

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe('Summit direct-entry content boundary', () => {
  it('waits before rendering synchronous content readers', async () => {
    const pending = deferred();
    loaders.challenge.mockReturnValue(pending.promise);
    await render(
      <SummitContent game="summit-kanto">
        <p>Ready</p>
      </SummitContent>,
    );
    expect(container.querySelector('[role="status"]')?.textContent).toContain('Loading Summit');
    expect(container.textContent).not.toContain('Ready');
    expect(loaders.challenge).toHaveBeenCalledWith('summit-kanto');
    await act(async () => pending.resolve());
    expect(container.textContent).toBe('Ready');
    expect(loaders.all).not.toHaveBeenCalled();
  });

  it('loads the full catalog for cross-challenge pages', async () => {
    await render(
      <SummitContent game="summit" all>
        <p>Collection</p>
      </SummitContent>,
    );
    expect(container.textContent).toBe('Collection');
    expect(loaders.all).toHaveBeenCalledTimes(1);
    expect(loaders.challenge).not.toHaveBeenCalled();
  });

  it('ignores a stale load when the route changes', async () => {
    const first = deferred();
    const second = deferred();
    loaders.challenge.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    await render(
      <SummitContent game="summit">
        <p>Ready</p>
      </SummitContent>,
    );
    expect(loaders.challenge).toHaveBeenCalledTimes(1);
    await render(
      <SummitContent game="summit-sinnoh">
        <p>Ready</p>
      </SummitContent>,
    );
    expect(loaders.challenge).toHaveBeenCalledTimes(2);
    await act(async () => first.resolve());
    expect(container.textContent).not.toContain('Ready');
    await act(async () => second.resolve());
    expect(container.textContent).toBe('Ready');
  });

  it('shows a retry after a failed import and recovers', async () => {
    loaders.challenge.mockRejectedValueOnce(new Error('offline'));
    await render(
      <SummitContent game="summit">
        <p>Ready</p>
      </SummitContent>,
    );
    expect(container.querySelector('[role="alert"]')?.textContent).toContain(
      'Check your connection',
    );
    await act(async () => container.querySelector<HTMLButtonElement>('button')!.click());
    expect(container.textContent).toBe('Ready');
    expect(loaders.challenge).toHaveBeenCalledTimes(2);
  });
});
