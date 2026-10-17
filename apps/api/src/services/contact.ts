import type { Pool } from '@neondatabase/serverless';
import {
  contactKindSchema,
  contactStatusSchema,
  ticketNumberFor,
  type ContactKind,
  type ContactStatus,
  type ContactSubmitInput,
} from '@encore/shared';
import { withAdminDb, type QueryFn } from '../db/client.js';
import { writeAudit } from './admin.js';

async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function listNotifyEmails(pool: Pool): Promise<{ enquiry: string[]; bug: string[] }> {
  return withAdminDb(pool, async (q) => {
    const rows = (
      await q(`SELECT kind, email FROM contact_notify_emails ORDER BY kind, lower(email)`)
    ).rows as { kind: string; email: string }[];
    const enquiry: string[] = [];
    const bug: string[] = [];
    for (const r of rows) {
      if (r.kind === 'enquiry') enquiry.push(r.email);
      else if (r.kind === 'bug') bug.push(r.email);
    }
    return { enquiry, bug };
  });
}

export async function getNotifyEmailsForKind(pool: Pool, kind: ContactKind): Promise<string[]> {
  const all = await listNotifyEmails(pool);
  return all[kind === 'feature' ? 'enquiry' : kind];
}

export async function replaceNotifyEmails(
  pool: Pool,
  actorUserId: string,
  lists: { enquiry: string[]; bug: string[] },
): Promise<{ enquiry: string[]; bug: string[] }> {
  const normalize = (emails: string[]) => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const raw of emails) {
      const email = raw.trim().toLowerCase();
      if (!email || seen.has(email)) continue;
      seen.add(email);
      out.push(email);
    }
    return out;
  };
  const enquiry = normalize(lists.enquiry);
  const bug = normalize(lists.bug);

  return withAdminDb(pool, async (q) => {
    await q(`DELETE FROM contact_notify_emails`);
    for (const email of enquiry) {
      await q(
        `INSERT INTO contact_notify_emails (kind, email, created_by) VALUES ('enquiry', $1, $2::uuid)`,
        [email, actorUserId],
      );
    }
    for (const email of bug) {
      await q(
        `INSERT INTO contact_notify_emails (kind, email, created_by) VALUES ('bug', $1, $2::uuid)`,
        [email, actorUserId],
      );
    }
    await writeAudit(q, actorUserId, 'contact.notify_emails.set', 'contact_notify', undefined, {
      enquiry,
      bug,
    });
    return { enquiry, bug };
  });
}

export type CreatedSubmission = {
  id: string;
  ticketNumber: string;
  kind: ContactKind;
  email: string;
  name: string | null;
  subject: string;
  body: string;
};

export async function createContactSubmission(
  pool: Pool,
  input: ContactSubmitInput,
  meta: {
    userId?: string | null;
    sessionId?: string | null;
    ip?: string | null;
    userAgent?: string | null;
    diagnostics?: unknown;
  },
): Promise<CreatedSubmission> {
  const kind = contactKindSchema.parse(input.kind);
  const id = crypto.randomUUID();
  const ticketNumber = ticketNumberFor(kind, id);
  const ipHash = meta.ip ? await sha256Hex(`${meta.ip}`) : null;
  const ua = meta.userAgent?.trim().slice(0, 300) || null;
  const name = input.name?.trim() || null;
  const email = input.email.trim().toLowerCase();

  await withAdminDb(pool, async (q) => {
    await q(
      `INSERT INTO contact_submissions (
         id, ticket_number, kind, status, name, email, subject, body,
         user_id, session_id, ip_hash, user_agent, diagnostics, notify_status, confirm_status
       ) VALUES (
         $1::uuid, $2, $3, 'new', $4, $5, $6, $7,
         $8::uuid, $9::uuid, $10, $11, $12::jsonb, 'skipped', 'skipped'
       )`,
      [
        id,
        ticketNumber,
        kind,
        name,
        email,
        input.subject.trim(),
        input.body.trim(),
        meta.userId ?? null,
        meta.sessionId ?? null,
        ipHash,
        ua,
        JSON.stringify(meta.diagnostics ?? null),
      ],
    );
  });

  return {
    id,
    ticketNumber,
    kind,
    email,
    name,
    subject: input.subject.trim(),
    body: input.body.trim(),
  };
}

export async function updateContactEmailStatuses(
  pool: Pool,
  id: string,
  notifyStatus: string,
  confirmStatus: string,
): Promise<void> {
  await withAdminDb(pool, async (q) => {
    await q(
      `UPDATE contact_submissions
       SET notify_status = $2, confirm_status = $3, updated_at = now()
       WHERE id = $1::uuid`,
      [id, notifyStatus, confirmStatus],
    );
  });
}

export async function listContactSubmissions(
  pool: Pool,
  opts: {
    kind?: ContactKind;
    status?: ContactStatus;
    q?: string;
    limit: number;
    offset: number;
  },
) {
  return withAdminDb(pool, async (q) => {
    const params: unknown[] = [];
    const where: string[] = [];
    if (opts.kind) {
      params.push(opts.kind);
      where.push(`kind = $${params.length}`);
    }
    if (opts.status) {
      params.push(opts.status);
      where.push(`status = $${params.length}`);
    }
    if (opts.q?.trim()) {
      params.push(`%${opts.q.trim().toLowerCase()}%`);
      where.push(
        `(lower(email) LIKE $${params.length} OR lower(subject) LIKE $${params.length} OR lower(ticket_number) LIKE $${params.length})`,
      );
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    params.push(opts.limit, opts.offset);
    const rows = (
      await q(
        `SELECT id, ticket_number, kind, status, name, email, subject,
                notify_status, confirm_status, created_at, updated_at, resolved_at
         FROM contact_submissions
         ${whereSql}
         ORDER BY created_at DESC
         LIMIT $${params.length - 1} OFFSET $${params.length}`,
        params,
      )
    ).rows;
    const countParams = params.slice(0, -2);
    const [{ total } = { total: 0 }] = (
      await q(`SELECT count(*)::int AS total FROM contact_submissions ${whereSql}`, countParams)
    ).rows as { total: number }[];
    return { submissions: rows, total: Number(total ?? 0) };
  });
}

export async function getContactSubmission(pool: Pool, id: string) {
  return withAdminDb(pool, async (q) => {
    const rows = (
      await q(
        `SELECT id, ticket_number, kind, status, name, email, subject, body,
                user_id, session_id, ip_hash, user_agent, diagnostics,
                notify_status, confirm_status,
                created_at, updated_at, resolved_at, resolved_by
         FROM contact_submissions WHERE id = $1::uuid`,
        [id],
      )
    ).rows;
    return rows[0] ?? null;
  });
}

export async function updateContactStatus(
  pool: Pool,
  actorUserId: string,
  id: string,
  status: ContactStatus,
) {
  const parsed = contactStatusSchema.parse(status);
  return withAdminDb(pool, async (q: QueryFn) => {
    const existing = (
      await q(`SELECT id, status FROM contact_submissions WHERE id = $1::uuid`, [id])
    ).rows[0];
    if (!existing) return null;
    const resolved = parsed === 'resolved' || parsed === 'spam';
    await q(
      `UPDATE contact_submissions
       SET status = $2,
           updated_at = now(),
           resolved_at = CASE WHEN $3 THEN now() ELSE NULL END,
           resolved_by = CASE WHEN $3 THEN $4::uuid ELSE NULL END
       WHERE id = $1::uuid`,
      [id, parsed, resolved, actorUserId],
    );
    await writeAudit(q, actorUserId, 'contact.status.set', 'contact_submission', id, {
      from: existing.status,
      to: parsed,
    });
    return getContactSubmissionInner(q, id);
  });
}

async function getContactSubmissionInner(q: QueryFn, id: string) {
  const rows = (
    await q(
      `SELECT id, ticket_number, kind, status, name, email, subject, body,
              user_id, session_id, ip_hash, user_agent, diagnostics,
              notify_status, confirm_status,
              created_at, updated_at, resolved_at, resolved_by
       FROM contact_submissions WHERE id = $1::uuid`,
      [id],
    )
  ).rows;
  return rows[0] ?? null;
}
