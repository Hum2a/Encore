import { z } from 'zod';

export const summitPoolDraftInputSchema = z
  .object({
    source: z.string().min(1).max(200_000),
    note: z.string().trim().max(1000).default(''),
  })
  .strict();

/** Saved sources are immutable. Changes are saved as another draft. */
export interface SummitPoolDraftEntry {
  id: string;
  poolId: string;
  poolVersion: number;
  ruleset: string;
  setCount: number;
  source: string;
  note: string;
  status: 'draft' | 'review';
  createdAt: string;
  submittedAt: string | null;
}
export type SummitPoolDraftSummary = Omit<SummitPoolDraftEntry, 'source'>;
