import { buildSummitDex } from '@encore/game-summit/admin';
import { reportPoolDraftGaps } from '@encore/game-summit/pool-draft';
import type { SummitDexResponse, SummitPoolDraftGapReport } from '@encore/shared';

export function getSummitDex(): SummitDexResponse {
  return buildSummitDex();
}

export function getPoolDraftGaps(source: string): SummitPoolDraftGapReport {
  return reportPoolDraftGaps(source);
}
