import { CHALLENGES, ARTIFACT_LOADERS, TEXT_LOADERS } from './generated/lazy-index.js';
import { createContentLoader } from './registry/lazy-content.js';
import type { FrozenChallenge } from './registry/schemas.js';

const content = createContentLoader(
  CHALLENGES as unknown as FrozenChallenge[],
  ARTIFACT_LOADERS,
  TEXT_LOADERS,
);
export const FROZEN_CONTENT = content.frozen;
export const TEXT_SNAPSHOTS = content.descriptions;
export const loadSummitContent = content.challenge;
export const loadAllSummitContent = content.all;
