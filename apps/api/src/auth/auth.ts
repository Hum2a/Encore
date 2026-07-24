import { betterAuth } from 'better-auth';
import { drizzleAdapter } from '@better-auth/drizzle-adapter';
import { passkey } from '@better-auth/passkey';
import { magicLink, twoFactor } from 'better-auth/plugins';
import { betterAuthSchema } from '@encore/db';
import { drizzle } from 'drizzle-orm/neon-serverless';
import type { Pool } from '@neondatabase/serverless';
import type { ApiEnv } from '../env.js';
import { accountsEnabled, webOrigin } from '../env.js';
import { allowedOrigins, authSecret, isDevelopment } from '../lib/secrets.js';
import {
  sendMagicLinkEmail,
  sendPasswordResetEmail,
  sendVerificationEmail,
} from '../services/email.js';
import { assertPasswordAllowed } from '../services/password-policy.js';

function passkeyRp(env: ApiEnv): { rpID: string; rpName: string; origin: string } {
  const origin = webOrigin(env);
  try {
    const host = new URL(origin).hostname;
    return { rpID: host === '127.0.0.1' ? 'localhost' : host, rpName: 'Encore', origin };
  } catch {
    return { rpID: 'localhost', rpName: 'Encore', origin: 'http://localhost:5173' };
  }
}

type WaitUntil = (promise: Promise<unknown>) => void;

/**
 * @param waitUntil — Cloudflare `ExecutionContext.waitUntil`.
 */
export function createAuth(env: ApiEnv, pool: Pool, waitUntil?: WaitUntil) {
  const origin = webOrigin(env);
  const isDev = isDevelopment(env);
  const baseURL = isDev ? 'http://localhost:8787' : origin;
  const secret = authSecret(env);
  const db = drizzle(pool, { schema: betterAuthSchema });

  const scheduleEmail = (task: Promise<unknown>) => {
    if (waitUntil) {
      waitUntil(task);
      return;
    }
    void task;
  };

  const socialProviders =
    env.GOOGLE_CLIENT_ID?.trim() && env.GOOGLE_CLIENT_SECRET?.trim()
      ? {
          google: {
            clientId: env.GOOGLE_CLIENT_ID.trim(),
            clientSecret: env.GOOGLE_CLIENT_SECRET.trim(),
          },
        }
      : undefined;

  return betterAuth({
    database: drizzleAdapter(db, {
      provider: 'pg',
      schema: betterAuthSchema,
    }),
    secret,
    baseURL,
    trustedOrigins: allowedOrigins(env),
    user: {
      additionalFields: {
        role: {
          type: 'string',
          required: false,
          defaultValue: 'user',
          input: false,
        },
      },
      changeEmail: {
        enabled: true,
        sendChangeEmailVerification: async ({
          user,
          newEmail,
          url,
        }: {
          user: { email: string };
          newEmail: string;
          url: string;
        }) => {
          if (!accountsEnabled(env)) return;
          const task = sendVerificationEmail(env, newEmail, url);
          scheduleEmail(task);
          await task;
          void user;
        },
      },
    },
    session: {
      expiresIn: 60 * 60 * 24,
      updateAge: 60 * 5,
      freshAge: 60 * 5,
    },
    databaseHooks: {
      user: {
        create: {
          before: async (user) => ({
            data: {
              ...user,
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
        httpOnly: true,
      },
    },
    ...(socialProviders ? { socialProviders } : {}),
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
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
      twoFactor({
        issuer: 'Encore',
      }),
      passkey({
        ...passkeyRp(env),
      }),
    ],
  });
}

export type EncoreAuth = ReturnType<typeof createAuth>;

/** Shared password gate for custom account routes. */
export { assertPasswordAllowed };
