import { createAuthClient } from 'better-auth/react';
import { passkeyClient } from '@better-auth/passkey/client';
import { magicLinkClient, twoFactorClient } from 'better-auth/client/plugins';
import type { Role } from '@encore/shared';
import { apiUrl } from './session.js';

export const authBaseUrl =
  apiUrl ||
  (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173');

export const authClient = createAuthClient({
  baseURL: authBaseUrl,
  plugins: [magicLinkClient(), twoFactorClient(), passkeyClient()],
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
