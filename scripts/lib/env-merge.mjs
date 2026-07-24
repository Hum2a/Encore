import { readFileSync, writeFileSync, existsSync, appendFileSync } from 'node:fs';

/**
 * Parse active KEY=VALUE lines from an env file.
 * Comment-only lines are ignored (use {@link parseEnvKeyNames} for merge presence).
 * @returns {Map<string, string>}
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

/**
 * Match `# KEY=...` template lines (optional keys in *.example files).
 * Trailing `# comment` after the value is allowed.
 * @param {string} trimmed
 * @returns {{ key: string, line: string } | null}
 */
export function parseCommentedEnvLine(trimmed) {
  if (!trimmed.startsWith('#')) return null;
  const body = trimmed.slice(1).trimStart();
  if (!body || body.startsWith('#') || body.startsWith('──') || body.startsWith('-')) return null;
  const eq = body.indexOf('=');
  if (eq === -1) return null;
  const key = body.slice(0, eq).trim();
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) return null;
  return { key, line: trimmed };
}

/**
 * All env key names present in a file — active `KEY=` and commented `# KEY=` templates.
 * @param {string} content
 * @returns {Set<string>}
 */
export function parseEnvKeyNames(content) {
  const names = new Set();
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (trimmed.startsWith('#')) {
      const commented = parseCommentedEnvLine(trimmed);
      if (commented) names.add(commented.key);
      continue;
    }
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    names.add(trimmed.slice(0, eq).trim());
  }
  return names;
}

export function hasEnvValue(keys, name) {
  const value = keys.get(name);
  return value !== undefined && value.trim() !== '';
}

/**
 * Set or replace KEY=value in an env file (activates `# KEY=` templates).
 * Creates the file if missing. Preserves other lines and ordering when possible.
 * @param {string} filePath
 * @param {string} key
 * @param {string} value
 * @returns {'created' | 'updated' | 'appended'}
 */
export function upsertEnvValue(filePath, key, value) {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) {
    throw new Error(`Invalid env key: ${key}`);
  }
  const line = `${key}=${value}`;
  if (!existsSync(filePath)) {
    writeFileSync(filePath, `${line}\n`, 'utf8');
    return 'created';
  }

  const content = readFileSync(filePath, 'utf8');
  const lines = content.split(/\r?\n/);
  let replaced = false;
  const next = lines.map((raw) => {
    const trimmed = raw.trim();
    if (!trimmed) return raw;

    if (trimmed.startsWith('#')) {
      const commented = parseCommentedEnvLine(trimmed);
      if (commented && commented.key === key) {
        replaced = true;
        return line;
      }
      return raw;
    }

    const eq = trimmed.indexOf('=');
    if (eq === -1) return raw;
    const existing = trimmed.slice(0, eq).trim();
    if (existing === key) {
      replaced = true;
      return line;
    }
    return raw;
  });

  if (replaced) {
    let out = next.join('\n');
    if (!out.endsWith('\n')) out += '\n';
    writeFileSync(filePath, out, 'utf8');
    return 'updated';
  }

  let out = content;
  if (out.length > 0 && !out.endsWith('\n')) out += '\n';
  out += `${line}\n`;
  writeFileSync(filePath, out, 'utf8');
  return 'appended';
}

/**
 * Extract lines from example that are missing in target. Appends comment header + missing lines.
 * Never overwrites existing keys in target (active or commented templates).
 * Includes both active `KEY=` and commented `# KEY=` lines from the example.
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
  let targetKeyNames = new Set();

  if (existsSync(targetPath)) {
    targetContent = readFileSync(targetPath, 'utf8');
    targetKeyNames = parseEnvKeyNames(targetContent);
  } else {
    writeFileSync(targetPath, '', 'utf8');
  }

  /** @type {string[]} */
  const additions = [];
  /** @type {string[]} */
  const addedKeys = [];

  for (const line of exampleContent.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    if (trimmed.startsWith('#')) {
      const commented = parseCommentedEnvLine(trimmed);
      if (!commented) continue;
      if (targetKeyNames.has(commented.key)) continue;
      additions.push(trimmed);
      addedKeys.push(commented.key);
      targetKeyNames.add(commented.key);
      continue;
    }

    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    if (targetKeyNames.has(key)) continue;
    additions.push(line);
    addedKeys.push(key);
    targetKeyNames.add(key);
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
    added: addedKeys,
    targetPath,
  };
}
