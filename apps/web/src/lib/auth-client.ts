import { createAuthClient } from 'better-auth/react';
import { magicLinkClient } from 'better-auth/client/plugins';
import type { Role } from '@encore/shared';
import { apiUrl } from './session.js';

/**
 * Better Auth base URL.
 * Empty apiUrl → same origin (Vite proxy in dev, unified Worker in prod).
 */
export const authBaseUrl =
  apiUrl ||
  (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173');

export const authClient = createAuthClient({
  baseURL: authBaseUrl,
  plugins: [magicLinkClient()],
  fetchOptions: {
    credentials: 'include',
  },
});

export type AuthUser = {
  id: string;
  email: string;
  emailVerified: boolean;
  name: string;
  role: Role;
};
