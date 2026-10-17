import { z } from 'zod';

export const CONTACT_KINDS = ['enquiry', 'bug', 'feature'] as const;
export type ContactKind = (typeof CONTACT_KINDS)[number];

export const CONTACT_STATUSES = ['new', 'open', 'resolved', 'spam'] as const;
export type ContactStatus = (typeof CONTACT_STATUSES)[number];

export const contactKindSchema = z.enum(CONTACT_KINDS);
export const contactStatusSchema = z.enum(CONTACT_STATUSES);

export const contactSubmitSchema = z.object({
  kind: contactKindSchema,
  email: z.string().trim().email().max(254),
  name: z.string().trim().max(100).optional().nullable(),
  subject: z.string().trim().min(1).max(200),
  body: z.string().trim().min(1).max(5000),
  turnstileToken: z.string().min(1).optional(),
});

export type ContactSubmitInput = z.infer<typeof contactSubmitSchema>;

const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/** Short Crockford-ish id from uuid hex (no sequential race). */
export function shortIdFromUuid(uuid: string, length = 6): string {
  const hex = uuid.replace(/-/g, '').toLowerCase();
  let out = '';
  for (let i = 0; i < length; i++) {
    const slice = hex.slice(i * 2, i * 2 + 2) || '00';
    const n = Number.parseInt(slice, 16) % CROCKFORD.length;
    out += CROCKFORD[n]!;
  }
  return out;
}

export function ticketNumberFor(kind: ContactKind, uuid: string): string {
  const prefix = kind === 'bug' ? 'BUG' : kind === 'feature' ? 'FEAT' : 'ENQ';
  return `${prefix}-${shortIdFromUuid(uuid)}`;
}

export const contactNotifyEmailsPutSchema = z.object({
  enquiry: z.array(z.string().trim().email().max(254)).max(10),
  bug: z.array(z.string().trim().email().max(254)).max(10),
});

// Only diagnostic fields are accepted. Never collect arbitrary storage, cookies or URLs.
export const ticketContextSchema = z.object({
  path: z
    .string()
    .max(500)
    .regex(/^\/[^?#]*$/),
  gameId: z.string().max(100).optional(),
  puzzle: z
    .object({
      difficulty: z.string().max(30),
      mode: z.string().max(30),
      generatorVersion: z.number().int().min(0),
      date: z.string().max(30).optional(),
    })
    .optional(),
  language: z.string().max(80),
  timezone: z.string().max(100),
  viewportWidth: z.number().int().min(0).max(100000),
  viewportHeight: z.number().int().min(0).max(100000),
  screenWidth: z.number().int().min(0).max(100000),
  screenHeight: z.number().int().min(0).max(100000),
  pixelRatio: z.number().min(0).max(100),
  touchPoints: z.number().int().min(0).max(100),
  online: z.boolean(),
  colorScheme: z.enum(['dark', 'light']),
  reducedMotion: z.boolean(),
});
export const ticketSubmitSchema = z.object({
  kind: z.enum(['bug', 'feature']),
  body: z.string().trim().min(1).max(5000),
  context: ticketContextSchema,
  turnstileToken: z.string().min(1).max(4096).optional(),
});

export type TicketContext = z.infer<typeof ticketContextSchema>;
