import type { Pool } from '@neondatabase/serverless';
import {
  summitPoolDraftInputSchema,
  type SummitPoolDraftEntry,
  type SummitPoolDraftSummary,
} from '@encore/shared';
import { inspectPoolDraft } from '@encore/game-summit/pool-draft';
import { summitContent } from '@encore/game-summit';
import { withAdminDb } from '../db/client.js';
import { writeAudit } from './admin.js';

export class PoolDraftConflictError extends Error {}

function summaryEntry(row: Record<string, unknown>): SummitPoolDraftSummary {
  return {
    id: String(row.id),
    poolId: String(row.pool_id),
    poolVersion: Number(row.pool_version),
    ruleset: String(row.ruleset),
    setCount: Number(row.set_count),
    note: String(row.note),
    status: row.status as SummitPoolDraftEntry['status'],
    createdAt: new Date(String(row.created_at)).toISOString(),
    submittedAt: row.submitted_at ? new Date(String(row.submitted_at)).toISOString() : null,
  };
}

function entry(row: Record<string, unknown>): SummitPoolDraftEntry {
  return { ...summaryEntry(row), source: String(row.source) };
}

export function checkPoolDraft(input: unknown) {
  const data = summitPoolDraftInputSchema.parse(input);
  const summary = inspectPoolDraft(data.source);
  if (summary.version > 2_147_483_647) throw new Error('Pool version is too large.');
  const frozen = summitContent.latest('pool', summary.id);
  if (frozen && summary.version <= frozen.version) {
    throw new PoolDraftConflictError(
      `Pool ${summary.id} is frozen through version ${frozen.version}. Use a higher version.`,
    );
  }
  return { ...data, ...summary };
}

export async function listPoolDrafts(pool: Pool): Promise<SummitPoolDraftSummary[]> {
  return withAdminDb(pool, async (q) => {
    const { rows } =
      await q(`SELECT id, pool_id, pool_version, ruleset, set_count, note, status, created_at, submitted_at
      FROM summit_pool_drafts ORDER BY created_at DESC, id DESC LIMIT 100`);
    return rows.map(summaryEntry);
  });
}

export async function getPoolDraft(pool: Pool, id: string) {
  return withAdminDb(pool, async (q) => {
    const { rows } = await q('SELECT * FROM summit_pool_drafts WHERE id = $1', [id]);
    return rows[0] ? entry(rows[0]) : null;
  });
}

export async function savePoolDraft(pool: Pool, actor: string, input: unknown) {
  const draft = checkPoolDraft(input);
  return withAdminDb(pool, async (q) => {
    const { rows } = await q(
      `INSERT INTO summit_pool_drafts (pool_id, pool_version, ruleset, set_count, source, note, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [draft.id, draft.version, draft.ruleset, draft.count, draft.source, draft.note, actor],
    );
    const saved = entry(rows[0]!);
    await writeAudit(q, actor, 'summit.pool-draft.create', 'summit_pool_draft', saved.id, {
      poolId: draft.id,
      version: draft.version,
      setCount: draft.count,
    });
    return saved;
  });
}

/** A review request is not publication: only the offline compiler can freeze content. */
export async function submitPoolDraft(pool: Pool, actor: string, id: string) {
  return withAdminDb(pool, async (q) => {
    const { rows } = await q('SELECT * FROM summit_pool_drafts WHERE id = $1 FOR UPDATE', [id]);
    if (!rows[0]) return null;
    const draft = entry(rows[0]);
    if (draft.status === 'review') return draft;
    checkPoolDraft({ source: draft.source, note: draft.note });
    const updated = await q(
      `UPDATE summit_pool_drafts SET status = 'review', submitted_at = now() WHERE id = $1 RETURNING *`,
      [id],
    );
    await writeAudit(q, actor, 'summit.pool-draft.submit', 'summit_pool_draft', id, {
      poolId: draft.poolId,
      version: draft.poolVersion,
    });
    return entry(updated.rows[0]!);
  });
}
