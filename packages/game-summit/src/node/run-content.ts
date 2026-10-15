/** Node-only driver for `npm run summit:content` (fs, freezing, changelog). */
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { toJsonFile, stableStringify } from '../compiler/canonical.js';
import {
  changelogLine,
  compileContent,
  type CompileOutput,
  type ContentDex,
  type ContentSources,
} from '../compiler/compile.js';
import { coverageFileSchema, seedCoverage, type CoverageFile } from '../compiler/coverage.js';
import { artifactFileName, planFreeze } from '../compiler/freeze.js';
import type { Ruleset } from '../registry/ruleset.js';
import {
  RULESET_IDS,
  TEXT_KINDS,
  frozenArtifactSchema,
  type FrozenArtifact,
  type FrozenChallenge,
  type TextSnapshot,
} from '../registry/schemas.js';
import type { SpriteManifest } from '../sprites.js';
import { spriteManifestSchema } from '../sprites-schema.js';
import { createSimContentDex } from './sim-dex.js';

export interface RunContentOptions {
  /** Absolute path to packages/game-summit. */
  packageDir: string;
  /** `check` validates and reports what would change without writing (CI). */
  mode: 'write' | 'check';
  /** Date stamped on changelog lines (YYYY-MM-DD). */
  date: string;
  /** Add ids missing from mechanics-coverage.json as `pending`. */
  seedCoverage?: boolean;
  /** Load an authored `.ts` module. Default: its compiled twin under dist/. */
  importModule?: (absSourcePath: string) => Promise<unknown>;
  dexFor?: (ruleset: Ruleset) => ContentDex;
}

export interface RunContentResult {
  ok: boolean;
  errors: string[];
  warnings: string[];
  /** Files written (or that would be written in check mode), relative to the package. */
  written: string[];
  unchanged: string[];
  changelog: string[];
  coverageSeeded: string[];
}

const ARTIFACT_FILE = /^(pool|trainer|location|challenge)-[a-z0-9-]+-v\d+\.json$/;
const CHANGELOG_HEADER =
  '# Summit content changelog\n\nOne line per frozen content version, written by `npm run summit:content`. Manual notes (such as legality substitutions) go under the version they explain.\n';

function rel(...parts: string[]): string {
  return parts.join('/');
}

async function listFiles(dir: string, ext: string): Promise<string[]> {
  if (!existsSync(dir)) return [];
  const entries = await readdir(dir, { withFileTypes: true });
  return entries
    .filter((e) => e.isFile() && e.name.endsWith(ext))
    .map((e) => e.name)
    .sort();
}

function defaultImporter(packageDir: string) {
  return async (absSourcePath: string) => {
    const relative = absSourcePath.slice(packageDir.length + 1).replace(/\\/g, '/');
    const compiled = join(packageDir, 'dist', relative.replace(/\.ts$/, '.js'));
    if (!existsSync(compiled)) {
      throw new Error(
        `${relative} is not built (${compiled} missing). Run "npm run build -w @encore/game-summit" first.`,
      );
    }
    return import(pathToFileURL(compiled).href);
  };
}

async function loadModuleDefault(
  importer: (path: string) => Promise<unknown>,
  path: string,
): Promise<unknown> {
  const mod = (await importer(path)) as { default?: unknown };
  return mod.default;
}

/** Read every authored source under content/. */
export async function readContentSources(
  packageDir: string,
  importer: (path: string) => Promise<unknown> = defaultImporter(packageDir),
): Promise<ContentSources> {
  const contentDir = join(packageDir, 'content');
  const sources: ContentSources = {
    pools: [],
    trainers: [],
    locations: [],
    challenges: [],
    text: [],
  };
  for (const name of await listFiles(join(contentDir, 'pools'), '.txt')) {
    sources.pools.push({
      file: rel('content', 'pools', name),
      text: await readFile(join(contentDir, 'pools', name), 'utf8'),
    });
  }
  for (const name of await listFiles(join(contentDir, 'trainers'), '.ts')) {
    const value = await loadModuleDefault(importer, join(contentDir, 'trainers', name));
    const teamRef = (value as { team?: unknown } | undefined)?.team;
    let team: ContentSources['trainers'][number]['team'] = null;
    if (typeof teamRef === 'string' && !teamRef.includes('..')) {
      const teamPath = join(contentDir, 'trainers', teamRef);
      if (existsSync(teamPath)) {
        team = {
          file: rel('content', 'trainers', teamRef),
          text: await readFile(teamPath, 'utf8'),
        };
      }
    }
    sources.trainers.push({ file: rel('content', 'trainers', name), value, team });
  }
  for (const kind of ['locations', 'challenges'] as const) {
    for (const name of await listFiles(join(contentDir, kind), '.ts')) {
      sources[kind].push({
        file: rel('content', kind, name),
        value: await loadModuleDefault(importer, join(contentDir, kind, name)),
      });
    }
  }
  for (const ruleset of RULESET_IDS) {
    for (const kind of TEXT_KINDS) {
      const path = join(contentDir, 'text', ruleset, `${kind}.ts`);
      if (!existsSync(path)) continue;
      sources.text.push({
        file: rel('content', 'text', ruleset, `${kind}.ts`),
        ruleset,
        kind,
        value: await loadModuleDefault(importer, path),
      });
    }
  }
  return sources;
}

/** Read already frozen artifacts (parsed) and their raw bodies. */
export async function readFrozen(generatedDir: string): Promise<{
  artifacts: FrozenArtifact[];
  raw: Map<string, string>;
  errors: string[];
}> {
  const artifacts: FrozenArtifact[] = [];
  const raw = new Map<string, string>();
  const errors: string[] = [];
  for (const name of await listFiles(generatedDir, '.json')) {
    if (!ARTIFACT_FILE.test(name)) continue;
    const body = await readFile(join(generatedDir, name), 'utf8');
    raw.set(name, body);
    const parsed = frozenArtifactSchema.safeParse(JSON.parse(body));
    if (!parsed.success) {
      errors.push(
        `src/generated/${name}: invalid frozen artifact: ${parsed.error.issues[0]?.message}`,
      );
    } else if (artifactFileName(parsed.data) !== name) {
      errors.push(`src/generated/${name}: file name does not match its kind/id/version`);
    } else {
      artifacts.push(parsed.data);
    }
  }
  return { artifacts, raw, errors };
}

function identifier(file: string): string {
  return file.replace(/\.json$/, '').replace(/[^a-zA-Z0-9]+/g, '_');
}

/** Body of src/generated/index.ts for the given generated JSON files. */
export function generatedIndex(artifactFiles: string[], textFiles: string[]): string {
  const sortedArtifacts = [...artifactFiles].sort();
  const sortedText = [...textFiles].sort();
  const imports = [...sortedArtifacts, ...sortedText].map(
    (file) => `import ${identifier(file)} from './${file}' with { type: 'json' };`,
  );
  const list = (files: string[]) =>
    files.length ? `[\n${files.map((f) => `  ${identifier(f)},`).join('\n')}\n]` : '[]';
  return [
    '// Generated by `npm run summit:content`. Do not edit by hand.',
    ...imports,
    '',
    '/** Frozen pool, trainer, location and challenge versions (append-only). */',
    `export const FROZEN_CONTENT: readonly unknown[] = ${list(sortedArtifacts)};`,
    '',
    '/** Description text per ruleset (display only; not versioned). */',
    `export const TEXT_SNAPSHOTS: readonly unknown[] = ${list(sortedText)};`,
    '',
  ].join('\n');
}

/** Browser import graph: lightweight challenge metadata, lazy pinned dependencies. */
export function generatedLazyIndex(
  artifactFiles: string[],
  textFiles: string[],
  trainerGroups: Readonly<Record<string, string>> = {},
): string {
  const challenges = artifactFiles.filter((f) => f.startsWith('challenge-')).sort();
  const dependencies = artifactFiles.filter((f) => !f.startsWith('challenge-')).sort();
  const loaders = (files: string[]) =>
    `{\n${files.map((f) => `  '${f}': () => fetchSnapshot(new URL('./${trainerGroups[f] ?? f}', import.meta.url)${trainerGroups[f] ? `, '${f}'` : ''}),`).join('\n')}\n}`;
  return [
    '// Generated by `npm run summit:content`. Do not edit by hand.',
    "import { fetchSnapshot } from '../registry/lazy-content.js';",
    ...challenges.map((f) => `import ${identifier(f)} from './${f}' with { type: 'json' };`),
    '',
    `export const CHALLENGES = [\n${challenges.map((f) => `  ${identifier(f)},`).join('\n')}\n];`,
    '// prettier-ignore',
    `export const ARTIFACT_LOADERS = ${loaders(dependencies)};`,
    '// prettier-ignore',
    `export const TEXT_LOADERS = ${loaders([...textFiles].sort())};`,
    '',
  ].join('\n');
}

function textFileName(snapshot: TextSnapshot): string {
  return `text-${snapshot.ruleset}.json`;
}

/**
 * `src/generated/challenges.json`: every frozen challenge version with the
 * names the app shell needs (catalog, hub, intros, schedule). Small and
 * zod-free, so the web shell can list challenges without the Summit chunk.
 */
export function challengeManifest(artifacts: readonly FrozenArtifact[]): unknown[] {
  const find = (kind: string, ref: { id: string; version: number }) =>
    artifacts.find((a) => a.kind === kind && a.id === ref.id && a.version === ref.version) as
      | (FrozenArtifact & {
          name: string;
          blurb?: string;
          sprite?: string;
          team?: Array<{ speciesId: string }>;
        })
      | undefined;
  return artifacts
    .filter((a): a is FrozenChallenge => a.kind === 'challenge')
    .sort((a, b) => (a.id === b.id ? a.version - b.version : a.id < b.id ? -1 : 1))
    .map((c) => {
      const trainer = find('trainer', c.trainer);
      const location = find('location', c.location);
      return {
        id: c.id,
        version: c.version,
        name: c.name,
        blurb: c.blurb ?? location?.blurb ?? c.name,
        series:
          c.series ??
          (c.teamStrategy.kind === 'draft'
            ? 'draft'
            : c.schedule.kind === 'daily'
              ? 'classic'
              : 'event'),
        tint: c.tint ?? null,
        trainer: {
          id: c.trainer.id,
          name: trainer?.name ?? c.trainer.id,
          sprite: trainer?.sprite ?? '',
          team: (trainer?.team ?? []).map((set) => set.speciesId),
        },
        location: { id: c.location.id, name: location?.name ?? c.location.id },
        ruleset: c.ruleset,
        strategy: c.teamStrategy.kind,
        teamSize: c.teamSize,
        modifiers: c.modifiers.map((m) => m.kind),
        schedule: c.schedule,
        ...(c.gauntlet
          ? {
              gauntlet: c.gauntlet.stages.map((ref) => {
                const stage = find('trainer', ref);
                return {
                  id: ref.id,
                  name: stage?.name ?? ref.id,
                  sprite: stage?.sprite ?? '',
                  team: (stage?.team ?? []).map((set) => set.speciesId),
                };
              }),
            }
          : {}),
      };
    });
}

export async function runContentCompiler(options: RunContentOptions): Promise<RunContentResult> {
  const { packageDir, mode } = options;
  const generatedDir = join(packageDir, 'src', 'generated');
  const coveragePath = join(packageDir, 'src', 'mechanics-coverage.json');
  const changelogPath = join(packageDir, 'content-changelog.md');
  const result: RunContentResult = {
    ok: false,
    errors: [],
    warnings: [],
    written: [],
    unchanged: [],
    changelog: [],
    coverageSeeded: [],
  };

  const sources = await readContentSources(
    packageDir,
    options.importModule ?? defaultImporter(packageDir),
  );
  const frozen = await readFrozen(generatedDir);
  result.errors.push(...frozen.errors);

  let coverage: CoverageFile = { pendingSeverity: 'warning', entries: {} };
  const coverageParsed = coverageFileSchema.safeParse(
    existsSync(coveragePath) ? JSON.parse(await readFile(coveragePath, 'utf8')) : null,
  );
  if (coverageParsed.success) coverage = coverageParsed.data;
  else
    result.errors.push(`src/mechanics-coverage.json: ${coverageParsed.error.issues[0]?.message}`);

  const spritesPath = join(generatedDir, 'sprites-manifest.json');
  let sprites: SpriteManifest | null = null;
  if (existsSync(spritesPath)) {
    const parsed = spriteManifestSchema.safeParse(JSON.parse(await readFile(spritesPath, 'utf8')));
    if (parsed.success) sprites = parsed.data;
    else
      result.errors.push(`src/generated/sprites-manifest.json: ${parsed.error.issues[0]?.message}`);
  }

  const dexFor = options.dexFor ?? createSimContentDex;
  const compile = (cov: CoverageFile): CompileOutput =>
    compileContent({ sources, frozen: frozen.artifacts, coverage: cov, dexFor, sprites });
  let out = compile(coverage);

  let coverageBody: string | null = null;
  if (options.seedCoverage && out.missingCoverage.length) {
    const seeded = seedCoverage(coverage, out.missingCoverage);
    result.coverageSeeded = [...out.missingCoverage];
    coverageBody = toJsonFile(seeded);
    out = compile(seeded);
  }
  result.errors.push(...out.errors);
  result.warnings.push(...out.warnings);

  const plan = planFreeze(out.artifacts, frozen.raw);
  result.errors.push(...plan.conflicts);
  result.unchanged = plan.unchanged.map((f) => rel('src', 'generated', f));

  // Text snapshots and the generated index are derived, not frozen.
  const derived = new Map<string, string>();
  for (const snapshot of out.texts) derived.set(textFileName(snapshot), toJsonFile(snapshot));
  const artifactFiles = [...frozen.raw.keys(), ...plan.writes.map((w) => w.file)];
  const existingText = (await listFiles(generatedDir, '.json')).filter((f) =>
    f.startsWith('text-'),
  );
  const textFiles = [...new Set([...existingText, ...derived.keys()])];
  // Trainer payloads share a small per-ruleset download; all exact versions remain addressable.
  const trainerGroups: Record<string, string> = {};
  const bundles = new Map<string, Record<string, FrozenArtifact>>();
  for (const artifact of [...frozen.artifacts, ...plan.writes.map((w) => w.artifact)]) {
    if (artifact.kind !== 'trainer') continue;
    const file = artifactFileName(artifact);
    const group = `transport-trainers-${artifact.ruleset}.json`;
    trainerGroups[file] = group;
    if (!bundles.has(group)) bundles.set(group, {});
    bundles.get(group)![file] = artifact;
  }
  for (const [file, values] of bundles) derived.set(file, toJsonFile(values));
  derived.set('index.ts', generatedIndex(artifactFiles, textFiles));
  derived.set('lazy-index.ts', generatedLazyIndex(artifactFiles, textFiles, trainerGroups));
  derived.set(
    'challenges.json',
    toJsonFile(challengeManifest([...frozen.artifacts, ...plan.writes.map((w) => w.artifact)])),
  );

  const pendingWrites: Array<[path: string, body: string]> = [];
  for (const write of plan.writes) {
    pendingWrites.push([join(generatedDir, write.file), write.body]);
    const previous = frozen.artifacts
      .filter((a) => a.kind === write.artifact.kind && a.id === write.artifact.id)
      .filter((a) => a.version < write.artifact.version)
      .sort((a, b) => b.version - a.version)[0];
    result.changelog.push(changelogLine(options.date, write.artifact, previous));
  }
  for (const [file, body] of derived) {
    const path = join(generatedDir, file);
    const current = existsSync(path) ? await readFile(path, 'utf8') : null;
    const same =
      current !== null &&
      (file.endsWith('.json')
        ? stableStringify(JSON.parse(current)) === stableStringify(JSON.parse(body))
        : current.replace(/\r\n/g, '\n') === body);
    if (!same) pendingWrites.push([path, body]);
  }
  result.written = pendingWrites.map(([path]) =>
    path.slice(packageDir.length + 1).replace(/\\/g, '/'),
  );

  if (mode === 'check' && result.written.length) {
    result.errors.push(
      `Generated content is out of date (${result.written.join(', ')}). Run "npm run summit:content".`,
    );
  }
  // Seeding is bookkeeping: the new ids are written as pending even when the
  // (now strict) gate still fails, so the next step is writing their fixtures.
  if (coverageBody !== null) {
    if (mode === 'write') await writeFile(coveragePath, coverageBody);
    result.written.push('src/mechanics-coverage.json');
  }
  if (result.errors.length) return result;
  if (mode === 'write') {
    await mkdir(generatedDir, { recursive: true });
    for (const [path, body] of pendingWrites) await writeFile(path, body);
    if (result.changelog.length) {
      const current = existsSync(changelogPath)
        ? await readFile(changelogPath, 'utf8')
        : CHANGELOG_HEADER;
      const trimmed = current.replace(/\s*$/, '\n');
      const separator = /\n- [^\n]*\n$/.test(trimmed) ? '' : '\n';
      await writeFile(changelogPath, `${trimmed}${separator}${result.changelog.join('\n')}\n`);
      result.written.push('content-changelog.md');
    }
  }
  result.ok = true;
  return result;
}
