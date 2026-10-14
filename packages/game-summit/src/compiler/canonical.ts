import { cyrb53 } from '@encore/engine-core';

/** JSON with object keys sorted recursively; `undefined` fields are dropped. */
export function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map((v) => stableStringify(v ?? null)).join(',')}]`;
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableStringify(v)}`).join(',')}}`;
}

/** Content hash over the canonical JSON, excluding any `hash` field. */
export function contentHash(value: Record<string, unknown>): string {
  const { hash: _ignored, ...rest } = value;
  void _ignored;
  return cyrb53(stableStringify(rest)).toString(16).padStart(14, '0');
}

/** File body for a generated JSON file (2-space indent, trailing newline). */
export function toJsonFile(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}
