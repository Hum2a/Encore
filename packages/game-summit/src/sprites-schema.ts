import { z } from 'zod';
import type { SpriteManifest } from './sprites.js';

/** Full schema for sprites-manifest.json (tooling and tests; the runtime does a light check). */
export const spriteEntrySchema = z
  .object({
    /** Same-origin URL path, e.g. `/summit/sprites/gen3/pikachu.png`. */
    path: z.string().regex(/^\/summit\/sprites\/[a-z0-9-]+\/[a-z0-9-]+\.(png|gif)$/),
    /** Intrinsic pixel size. Render at integer multiples only. */
    w: z.number().int().positive(),
    h: z.number().int().positive(),
    sha256: z.string().regex(/^[0-9a-f]{64}$/),
    /** Source actually used when the requested style was unavailable (e.g. `gen5-back`). */
    fallbackFrom: z.string().min(1).optional(),
  })
  .strict();
export const spriteManifestSchema = z.record(
  z.string().regex(/^[a-z0-9-]+$/),
  z.record(z.string().regex(/^[a-z0-9-]+$/), spriteEntrySchema),
);

/** Compile-time proof that the schema and the runtime types agree. */
export function asSpriteManifest(value: z.infer<typeof spriteManifestSchema>): SpriteManifest {
  return value;
}
