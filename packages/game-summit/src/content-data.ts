import { FROZEN_CONTENT } from './generated/index.js';
export { FROZEN_CONTENT, TEXT_SNAPSHOTS } from './generated/index.js';

/** Node/API keep synchronous access to the entire frozen catalog. */
export async function loadSummitContent(id: string, _withText = true): Promise<void> {
  void _withText;
  if (
    !FROZEN_CONTENT.some(
      (a) =>
        (a as { kind: string; id: string }).kind === 'challenge' && (a as { id: string }).id === id,
    )
  ) {
    throw new Error(`Unknown Summit challenge: ${id}`);
  }
}
export async function loadAllSummitContent(): Promise<void> {}
