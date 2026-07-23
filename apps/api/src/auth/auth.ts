import { betterAuth } from 'better-auth';
import { drizzleAdapter } from '@better-auth/drizzle-adapter';
import { magicLink } from 'better-auth/plugins';
import { betterAuthSchema } from '@encore/db';
import { drizzle } from 'drizzle-orm/neon-serverless';
import type { Pool } from '@neondatabase/serverless';
import type { ApiEnv } from '../env.js';
import { accountsEnabled, webOrigin } from '../env.js';
import {
  sendMagicLinkEmail,
  sendPasswordResetEmail,
  sendVerificationEmail,
} from '../services/email.js';

type WaitUntil = (promise: Promise<unknown>) => void;

/**
 * @param waitUntil — Cloudflare `ExecutionContext.waitUntil`. Required so Resend
 *   fetches are not cancelled when the auth response returns (BA fires email with `void`).
 */
export function createAuth(env: ApiEnv, pool: Pool, waitUntil?: WaitUntil) {
  const origin = webOrigin(env);
  const isDev = (env.ENVIRONMENT ?? 'development') === 'development';
  // Auth handler lives on the API Worker; local Vite is a different origin.
  const baseURL = isDev ? 'http://localhost:8787' : origin;
  const secret = env.BETTER_AUTH_SECRET ?? env.SESSION_SECRET ?? 'dev-insecure-auth-secret';
  const db = drizzle(pool, { schema: betterAuthSchema });

  /** Keep email work alive after the HTTP response (Workers + local wrangler). */
  const scheduleEmail = (task: Promise<unknown>) => {
    if (waitUntil) {
      waitUntil(task);
      return;
    }
    // Non-Worker callers (tests): still await via floating promise is unsafe —
    // prefer waitUntil in production paths; tests don't send mail.
    void task;
  };

  return betterAuth({
    database: drizzleAdapter(db, {
      provider: 'pg',
      schema: betterAuthSchema,
    }),
    secret,
    baseURL,
    trustedOrigins: [origin, baseURL, 'http://localhost:5173', 'http://localhost:8787'],
    user: {
      additionalFields: {
        role: {
          type: 'string',
          required: false,
          defaultValue: 'user',
          input: false,
        },
      },
    },
    databaseHooks: {
      user: {
        create: {
          before: async (user) => ({
            data: {
              ...user,
              // Force default — clients cannot request elevated roles.
              role: 'user',
            },
          }),
        },
      },
    },
    advanced: {
      database: {
        generateId: 'uuid',
      },
      defaultCookieAttributes: {
        sameSite: 'lax',
        secure: baseURL.startsWith('https'),
        path: '/',
      },
    },
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      minPasswordLength: 8,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, url }) => {
        if (!accountsEnabled(env)) return;
        const task = sendPasswordResetEmail(env, user.email, url);
        scheduleEmail(task);
        await task;
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      autoSignInAfterVerification: true,
      sendVerificationEmail: async ({ user, url }) => {
        if (!accountsEnabled(env)) return;
        // Await so sign-up/resend cannot return 200 before the send attempt finishes.
        // Also register waitUntil so the isolate does not tear down mid-fetch.
        const task = sendVerificationEmail(env, user.email, url);
        scheduleEmail(task);
        await task;
      },
    },
    plugins: [
      magicLink({
        expiresIn: 60 * 15,
        sendMagicLink: async ({ email, url }) => {
          if (!accountsEnabled(env)) return;
          const task = sendMagicLinkEmail(env, email, url);
          scheduleEmail(task);
          await task;
        },
      }),
    ],
  });
}

export type EncoreAuth = ReturnType<typeof createAuth>;
