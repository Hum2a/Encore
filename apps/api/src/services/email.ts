import type { ApiEnv } from '../env.js';

export type SendMagicLinkResult = 'sent' | 'logged' | 'failed';

export async function sendMagicLinkEmail(
  env: ApiEnv,
  email: string,
  magicLinkUrl: string,
): Promise<SendMagicLinkResult> {
  const apiKey = env.RESEND_API_KEY;
  const from = env.EMAIL_FROM ?? 'Encore <onboarding@resend.dev>';
  const isDev = (env.ENVIRONMENT ?? 'development') === 'development';

  if (!apiKey) {
    if (isDev) {
      console.log(`[auth] magic link for ${email}: ${magicLinkUrl}`);
      return 'logged';
    }
    console.error('[auth] RESEND_API_KEY missing; cannot send magic link');
    return 'failed';
  }

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [email],
      subject: 'Sign in to Encore',
      html: `<p>Sign in to Encore with this link (expires in 15 minutes):</p><p><a href="${magicLinkUrl}">${magicLinkUrl}</a></p><p>If you did not request this, you can ignore this email.</p>`,
      text: `Sign in to Encore: ${magicLinkUrl}\n\nThis link expires in 15 minutes.`,
    }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    console.error(`[auth] Resend failed: ${res.status} ${body}`);
    return 'failed';
  }

  return 'sent';
}
