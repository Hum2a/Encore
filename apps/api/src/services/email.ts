import type { ApiEnv } from '../env.js';
import { webOrigin } from '../env.js';
import { createDbPool } from '../db/client.js';
import { recordEmailEvent } from './admin.js';

export type SendEmailResult = 'sent' | 'logged' | 'failed';

export type EmailKind = 'magic' | 'verify' | 'reset';

const DEFAULT_FROM: Record<EmailKind, string> = {
  magic: 'Encore <magic@encore.casa>',
  verify: 'Encore <verify@encore.casa>',
  reset: 'Encore <reset@encore.casa>',
};

/** Resolve Resend `from` for an auth email kind (exported for tests). */
export function resolveEmailFrom(env: ApiEnv, kind: EmailKind): string {
  if (kind === 'magic' && env.EMAIL_FROM_MAGIC) return env.EMAIL_FROM_MAGIC;
  if (kind === 'verify' && env.EMAIL_FROM_VERIFY) return env.EMAIL_FROM_VERIFY;
  if (kind === 'reset' && env.EMAIL_FROM_RESET) return env.EMAIL_FROM_RESET;
  const isDev = (env.ENVIRONMENT ?? 'development') === 'development';
  // Staging/prod always use dedicated @encore.casa kind addresses.
  // Dev may use EMAIL_FROM or Resend onboarding sandbox.
  if (isDev) {
    return env.EMAIL_FROM ?? 'Encore <onboarding@resend.dev>';
  }
  return DEFAULT_FROM[kind];
}

function brandHtml(
  env: ApiEnv,
  title: string,
  bodyHtml: string,
  ctaUrl: string,
  ctaLabel: string,
): string {
  const logoUrl = `${webOrigin(env).replace(/\/$/, '')}/icon-192.png`;
  return `<!doctype html>
<html lang="en">
<body style="margin:0;padding:0;background:#f4f6fb;font-family:Georgia,'Times New Roman',serif;color:#0f1219;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6fb;padding:32px 16px;">
    <tr><td align="center">
      <table role="presentation" width="100%" style="max-width:480px;background:#ffffff;border:1px solid #d8dee9;border-radius:12px;padding:28px 24px;">
        <tr><td>
          <img src="${logoUrl}" width="48" height="48" alt="Encore" style="display:block;margin:0 0 16px;border-radius:11px;" />
          <h1 style="margin:0 0 16px;font-size:28px;line-height:1.15;font-weight:700;">${title}</h1>
          ${bodyHtml}
          <p style="margin:24px 0;">
            <a href="${ctaUrl}" style="display:inline-block;background:#191140;color:#fff;text-decoration:none;font-family:system-ui,sans-serif;font-weight:600;font-size:15px;padding:12px 18px;border-radius:8px;">${ctaLabel}</a>
          </p>
          <p style="margin:0;font-size:13px;line-height:1.5;color:#5c6578;font-family:system-ui,sans-serif;">If the button does not work, paste this link into your browser:<br/><a href="${ctaUrl}" style="color:#191140;word-break:break-all;">${ctaUrl}</a></p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

async function sendResend(
  env: ApiEnv,
  kind: EmailKind,
  to: string,
  subject: string,
  html: string,
  text: string,
): Promise<SendEmailResult> {
  const apiKey = env.RESEND_API_KEY;
  const from = resolveEmailFrom(env, kind);
  const isDev = (env.ENVIRONMENT ?? 'development') === 'development';
  let status: SendEmailResult = 'failed';
  let providerId: string | undefined;

  if (!apiKey) {
    if (isDev) {
      console.log(`[auth:${kind}] to=${to} from=${from}\n${text}`);
      status = 'logged';
    } else {
      console.error(`[auth:${kind}] RESEND_API_KEY missing; cannot send`);
      status = 'failed';
    }
  } else {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ from, to: [to], subject, html, text }),
    });

    if (!res.ok) {
      const body = await res.text().catch(() => '');
      console.error(`[auth:${kind}] Resend failed: ${res.status} ${body}`);
      status = 'failed';
    } else {
      status = 'sent';
      try {
        const json = (await res.json()) as { id?: string };
        providerId = json.id;
      } catch {
        /* ignore */
      }
      console.log(`[auth:${kind}] sent to=${to} from=${from} id=${providerId ?? '?'}`);
    }
  }

  const url = env.DATABASE_URL?.trim();
  if (url) {
    // Await so Workers do not drop the audit write when the email task finishes.
    await recordEmailEvent(createDbPool(url), kind, to, status, providerId);
  }
  return status;
}

export async function sendMagicLinkEmail(
  env: ApiEnv,
  email: string,
  url: string,
): Promise<SendEmailResult> {
  const subject = 'Your Encore sign-in link';
  const text = `Sign in to Encore with this link (expires soon):\n\n${url}\n\nIf you did not request this, you can ignore this email.`;
  const html = brandHtml(
    env,
    'Sign in to Encore',
    `<p style="margin:0 0 12px;font-size:16px;line-height:1.5;font-family:system-ui,sans-serif;">Use this one-time link to continue. It expires shortly.</p>`,
    url,
    'Sign in',
  );
  return sendResend(env, 'magic', email, subject, html, text);
}

export async function sendVerificationEmail(
  env: ApiEnv,
  email: string,
  url: string,
): Promise<SendEmailResult> {
  const subject = 'Confirm your Encore account';
  const text = `Confirm your Encore account:\n\n${url}\n\nYou must verify before signing in with a password.`;
  const html = brandHtml(
    env,
    'Confirm your account',
    `<p style="margin:0 0 12px;font-size:16px;line-height:1.5;font-family:system-ui,sans-serif;">Thanks for joining Encore. Confirm your email to finish setting up your account - required before password sign-in.</p>`,
    url,
    'Confirm email',
  );
  return sendResend(env, 'verify', email, subject, html, text);
}

export async function sendPasswordResetEmail(
  env: ApiEnv,
  email: string,
  url: string,
): Promise<SendEmailResult> {
  const subject = 'Reset your Encore password';
  const text = `Reset your Encore password:\n\n${url}\n\nIf you did not request a reset, you can ignore this email.`;
  const html = brandHtml(
    env,
    'Reset your password',
    `<p style="margin:0 0 12px;font-size:16px;line-height:1.5;font-family:system-ui,sans-serif;">We received a request to reset your password. This link expires shortly.</p>`,
    url,
    'Choose new password',
  );
  return sendResend(env, 'reset', email, subject, html, text);
}

/** @deprecated use sendMagicLinkEmail */
export type SendMagicLinkResult = SendEmailResult;
