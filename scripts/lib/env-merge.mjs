import { readFileSync, writeFileSync, existsSync, appendFileSync } from 'node:fs';

/**
 * Parse KEY=VALUE lines from an env file. Preserves comment-only and blank lines
 * only when reading keys; returns a Map of key → raw value string.
 */
export function parseEnvKeys(content) {
  const keys = new Map();
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const value = trimmed.slice(eq + 1);
    keys.set(key, value);
  }
  return keys;
}

export function hasEnvValue(keys, name) {
  const value = keys.get(name);
  return value !== undefined && value.trim() !== '';
}

/**
 * Extract lines from example that are missing in target. Appends comment header + missing lines.
 * Never overwrites existing keys in target.
 */
export function mergeEnvFiles({
  examplePath,
  targetPath,
  header = '# Added by setup — missing keys from example',
}) {
  if (!existsSync(examplePath)) {
    throw new Error(`Example file not found: ${examplePath}`);
  }

  const exampleContent = readFileSync(examplePath, 'utf8');

  let targetContent = '';
  let targetKeys = new Map();

  if (existsSync(targetPath)) {
    targetContent = readFileSync(targetPath, 'utf8');
    targetKeys = parseEnvKeys(targetContent);
  } else {
    writeFileSync(targetPath, '', 'utf8');
  }

  const additions = [];

  for (const line of exampleContent.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    if (!targetKeys.has(key)) {
      additions.push(line);
    }
  }

  if (additions.length === 0) {
    return { added: [], targetPath };
  }

  const block = [header, ...additions, ''].join('\n');
  if (targetContent.length > 0 && !targetContent.endsWith('\n')) {
    appendFileSync(targetPath, '\n');
  }
  appendFileSync(targetPath, block);

  return {
    added: additions.map((l) => l.split('=')[0].trim()),
    targetPath,
  };
}
