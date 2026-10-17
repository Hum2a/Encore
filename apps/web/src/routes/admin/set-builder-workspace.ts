import { z } from 'zod';

export const cartSetSchema = z.object({
  key: z.string(),
  species: z.string(),
  showdown: z.string(),
  setId: z.string(),
  tags: z.string(),
  weight: z.string(),
});
export type CartSet = z.infer<typeof cartSetSchema>;
const workspaceSchema = z.object({
  ruleset: z.enum(['gen1', 'gen2', 'gen3', 'gen4', 'gen5', 'gen6', 'gen7', 'gen8', 'gen9']),
  cart: z.array(cartSetSchema),
  source: z.string(),
  paste: z.string(),
  poolId: z.string(),
  poolVersion: z.string(),
  poolName: z.string(),
  note: z.string(),
});
export type SetBuilderWorkspace = z.infer<typeof workspaceSchema>;
export const WORKSPACE_KEY = 'encore:admin-set-builder:v1';

export function readWorkspace(): SetBuilderWorkspace | null {
  try {
    const result = workspaceSchema.safeParse(
      JSON.parse(localStorage.getItem(WORKSPACE_KEY) ?? 'null'),
    );
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

export function setFingerprint(text: string): string {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'))
    .join('\n');
}

export function cartText(cart: readonly CartSet[]): string {
  return cart
    .map((item) => {
      const meta = [
        item.setId.trim() ? `id: ${item.setId.trim()}` : '',
        item.tags.trim() ? `tags: ${item.tags.trim()}` : '',
        item.weight.trim() ? `weight: ${item.weight.trim()}` : '',
      ].filter(Boolean);
      const text = item.showdown.trim();
      return meta.length
        ? `# ${meta.join(' | ')}\n${text.replace(/^#\s*(?:id|tags|weight)\b[^\n]*\n/, '')}`
        : text;
    })
    .join('\n\n');
}

/** Skip exact set duplicates while retaining genuinely different variants. */
export function mergeCart(cart: readonly CartSet[], incoming: readonly CartSet[]) {
  const seen = new Set(cart.map((item) => setFingerprint(item.showdown)));
  const added = incoming.filter((item) => {
    const fingerprint = setFingerprint(item.showdown);
    if (seen.has(fingerprint)) return false;
    seen.add(fingerprint);
    return true;
  });
  return {
    cart: [...cart, ...added],
    added: added.length,
    skipped: incoming.length - added.length,
  };
}
