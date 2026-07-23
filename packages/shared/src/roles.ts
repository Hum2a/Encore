import { z } from 'zod';

/** Application identity roles (Better Auth `users.role`). */
export const ROLES = ['user', 'admin', 'developer'] as const;
export type Role = (typeof ROLES)[number];

export const roleSchema = z.enum(ROLES);
export type RoleParsed = z.infer<typeof roleSchema>;

const ROLE_RANK: Record<Role, number> = {
  user: 0,
  admin: 1,
  developer: 2,
};

export function isRole(value: unknown): value is Role {
  return typeof value === 'string' && (ROLES as readonly string[]).includes(value);
}

/** Coerce unknown DB/API values; invalid → `user`. */
export function parseRole(value: unknown): Role {
  const parsed = roleSchema.safeParse(value);
  return parsed.success ? parsed.data : 'user';
}

export function roleAtLeast(role: Role, minimum: Role): boolean {
  return ROLE_RANK[role] >= ROLE_RANK[minimum];
}

/** Admin panel + privileged site controls (admin and developer). */
export function canAccessAdminPanel(role: Role): boolean {
  return role === 'admin' || role === 'developer';
}

export function isStaff(role: Role): boolean {
  return canAccessAdminPanel(role);
}

/** True if `next` is a privilege increase over `current`. */
export function isRoleElevation(current: Role, next: Role): boolean {
  return ROLE_RANK[next] > ROLE_RANK[current];
}

/** True if actor may assign `next` role (developer-only for developer grants). */
export function canAssignRole(actor: Role, next: Role): boolean {
  if (next === 'developer') return actor === 'developer';
  return canAccessAdminPanel(actor);
}
