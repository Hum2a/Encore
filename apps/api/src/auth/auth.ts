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

export function createAuth(env: ApiEnv, pool: Pool) {
  const origin = webOrigin(env);
  const isDev = (env.ENVIRONMENT ?? 'development') === 'development';
  // Auth handler lives on the API Worker; local Vite is a different origin.
  const baseURL = isDev ? 'http://localhost:8787' : origin;
  const secret = env.BETTER_AUTH_SECRET ?? env.SESSION_SECRET ?? 'dev-insecure-auth-secret';
  const db = drizzle(pool, { schema: betterAuthSchema });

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
        void sendPasswordResetEmail(env, user.email, url);
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      autoSignInAfterVerification: true,
      sendVerificationEmail: async ({ user, url }) => {
        if (!accountsEnabled(env)) return;
        void sendVerificationEmail(env, user.email, url);
      },
    },
    plugins: [
      magicLink({
        expiresIn: 60 * 15,
        sendMagicLink: async ({ email, url }) => {
          if (!accountsEnabled(env)) return;
          void sendMagicLinkEmail(env, email, url);
        },
      }),
    ],
  });
}

export type EncoreAuth = ReturnType<typeof createAuth>;
