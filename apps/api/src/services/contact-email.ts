import type { ContactKind } from '@encore/shared';
import type { ApiEnv } from '../env.js';
import { createDbPool } from '../db/client.js';
import { recordEmailEvent } from './admin.js';
import type { CreatedSubmission } from './contact.js';

export type SendEmailResult = 'sent' | 'logged' | 'failed' | 'skipped';

const DEFAULT_FROM: Record<ContactKind, string> = {
  feature: 'Encore <hello@encore.casa>',
  enquiry: 'Encore <enquiry@encore.casa>',
  bug: 'Encore <bugreport@encore.casa>',
};

export function resolveContactFrom(env: ApiEnv, kind: ContactKind): string {
  const isDev = (env.ENVIRONMENT ?? 'development') === 'development';
  if (isDev) {
    return env.EMAIL_FROM ?? 'Encore <onboarding@resend.dev>';
  }
  return DEFAULT_FROM[kind];
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function brandNoticeHtml(title: string, bodyHtml: string): string {
  return `<!doctype html>
<html lang="en">
<body style="margin:0;padding:0;background:#f6f1e8;font-family:Georgia,'Times New Roman',serif;color:#1c1917;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6f1e8;padding:32px 16px;">
    <tr><td align="center">
      <table role="presentation" width="100%" style="max-width:520px;background:#fffdf8;border:1px solid #e7e0d4;border-radius:12px;padding:28px 24px;">
        <tr><td>
          <p style="margin:0 0 8px;font-size:12px;letter-spacing:0.14em;text-transform:uppercase;color:#78716c;">Encore</p>
          <h1 style="margin:0 0 16px;font-size:26px;line-height:1.15;font-weight:700;">${title}</h1>
          ${bodyHtml}
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

async function sendResend(
  env: ApiEnv,
  eventKind: 'contact_notify' | 'contact_confirm',
  from: string,
  to: string[],
  subject: string,
  html: string,
  text: string,
): Promise<SendEmailResult> {
  if (to.length === 0) return 'skipped';

  const apiKey = env.RESEND_API_KEY;
  const isDev = (env.ENVIRONMENT ?? 'development') === 'development';
  let status: SendEmailResult = 'failed';
  let providerId: string | undefined;

  if (!apiKey) {
    if (isDev) {
      console.log(`[${eventKind}] from=${from} to=${to.join(', ')}\n${text}`);
      status = 'logged';
    } else {
      console.error(`[${eventKind}] RESEND_API_KEY missing; cannot send`);
      status = 'failed';
    }
  } else {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ from, to, subject, html, text }),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      console.error(`[${eventKind}] Resend failed: ${res.status} ${body}`);
      status = 'failed';
    } else {
      status = 'sent';
      try {
        const json = (await res.json()) as { id?: string };
        providerId = json.id;
      } catch {
        /* ignore */
      }
    }
  }

  const url = env.DATABASE_URL?.trim();
  if (url) {
    const pool = createDbPool(url);
    for (const addr of to) {
      await recordEmailEvent(pool, eventKind, addr, status, providerId);
    }
  }
  return status;
}

export async function sendContactStaffNotify(
  env: ApiEnv,
  submission: CreatedSubmission,
  to: string[],
): Promise<SendEmailResult> {
  const from = resolveContactFrom(env, submission.kind);
  const label =
    submission.kind === 'bug'
      ? 'Bug report'
      : submission.kind === 'feature'
        ? 'Feature request'
        : 'Enquiry';
  const subject = `[${submission.ticketNumber}] ${label}: ${submission.subject}`;
  const text = [
    `${label} ${submission.ticketNumber}`,
    `From: ${submission.name ? `${submission.name} <${submission.email}>` : submission.email}`,
    `Subject: ${submission.subject}`,
    '',
    submission.body,
  ].join('\n');
  const html = brandNoticeHtml(
    `${label} ${escapeHtml(submission.ticketNumber)}`,
    `<p style="margin:0 0 12px;font-size:14px;font-family:system-ui,sans-serif;color:#78716c;">From ${escapeHtml(submission.name ? `${submission.name} <${submission.email}>` : submission.email)}</p>
     <p style="margin:0 0 8px;font-size:16px;font-family:system-ui,sans-serif;"><strong>${escapeHtml(submission.subject)}</strong></p>
     <pre style="margin:0;white-space:pre-wrap;font-family:system-ui,sans-serif;font-size:15px;line-height:1.5;">${escapeHtml(submission.body)}</pre>`,
  );
  return sendResend(env, 'contact_notify', from, to, subject, html, text);
}

export async function sendContactConfirm(
  env: ApiEnv,
  submission: CreatedSubmission,
): Promise<SendEmailResult> {
  const from = resolveContactFrom(env, submission.kind);
  const label =
    submission.kind === 'bug'
      ? 'bug report'
      : submission.kind === 'feature'
        ? 'feature request'
        : 'enquiry';
  const subject = `We received your ${label} (${submission.ticketNumber})`;
  const text = [
    `Thanks for contacting Encore.`,
    '',
    `We received your ${label}. Your ticket number is ${submission.ticketNumber}.`,
    '',
    `Subject: ${submission.subject}`,
    '',
    `We'll get back to you by email if we need more information or have a reply.`,
    '',
    `- Encore`,
  ].join('\n');
  const html = brandNoticeHtml(
    'We got your message',
    `<p style="margin:0 0 12px;font-size:16px;line-height:1.5;font-family:system-ui,sans-serif;">Thanks for contacting Encore. We received your ${escapeHtml(label)}.</p>
     <p style="margin:0 0 12px;font-size:16px;line-height:1.5;font-family:system-ui,sans-serif;">Your ticket number is <strong>${escapeHtml(submission.ticketNumber)}</strong>. Keep it if you follow up later.</p>
     <p style="margin:0;font-size:14px;line-height:1.5;font-family:system-ui,sans-serif;color:#78716c;">We'll reply by email if we need more information.</p>`,
  );
  return sendResend(env, 'contact_confirm', from, [submission.email], subject, html, text);
}
