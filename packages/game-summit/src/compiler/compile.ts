import { buildFormat } from '@encore/battle-engine';
import type { ZodError } from 'zod';
import { toSlug } from '../ids.js';
import { getRuleset, moveCategory, type Ruleset } from '../registry/ruleset.js';
import {
  challengeSourceSchema,
  locationSourceSchema,
  poolHeaderSchema,
  textTableSchema,
  trainerSourceSchema,
  TEXT_KINDS,
  parseContentRef,
  type CompiledMove,
  type CompiledSet,
  type FrozenArtifact,
  type FrozenChallenge,
  type FrozenLocation,
  type FrozenPool,
  type FrozenTrainer,
  type TextKind,
  type TextSnapshot,
} from '../registry/schemas.js';
import { engineModifiers } from '../registry/refs.js';
import { getTeamStrategy } from '../registry/team-strategy.js';
import { spriteStyleKey, type SpriteManifest } from '../sprites.js';
import {
  baseStatTotal,
  calcStats,
  fillStats,
  GB_DEFAULT_EV,
  GB_DEFAULT_IV,
  isNature,
  type StatTable,
} from '../stat-calc.js';
import { contentHash } from './canonical.js';
import { checkCoverage, coverageKey, type CoverageFile } from './coverage.js';
import { parseShowdownText, ShowdownParseError, type ParsedSet } from './showdown-text.js';

export interface DexSpecies {
  id: string;
  name: string;
  types: string[];
  baseStats: StatTable;
  /** Fixed max HP (Shedinja). */
  maxHP?: number;
}
export interface DexMove {
  id: string;
  name: string;
  type: string;
  category: 'Physical' | 'Special' | 'Status';
  basePower: number;
  accuracy: number | true;
  pp: number;
  priority: number;
  noPPBoosts?: boolean;
}
export interface DexNamed {
  id: string;
  name: string;
}

/**
 * Data and legality for one ruleset. The Node implementation wraps the FULL
 * `@pkmn/sim` dex and `TeamValidator`; tests may supply a fake.
 */
export interface ContentDex {
  species(name: string): DexSpecies | null;
  move(name: string): DexMove | null;
  ability(name: string): DexNamed | null;
  item(name: string): DexNamed | null;
  /** Readable legality problems for a team (empty when legal). */
  validateTeam(sets: readonly ParsedSet[]): string[];
}

export interface SourceFile {
  /** Path relative to the package, e.g. `content/pools/gen3-classic.txt`. */
  file: string;
  text: string;
}
export interface ModuleSource {
  file: string;
  value: unknown;
}
export interface ContentSources {
  pools: SourceFile[];
  trainers: Array<ModuleSource & { team: SourceFile | null }>;
  locations: ModuleSource[];
  challenges: ModuleSource[];
  text: Array<ModuleSource & { ruleset: string; kind: TextKind }>;
}

export interface CompileInput {
  sources: ContentSources;
  /** Artifacts already frozen in src/generated (any version). */
  frozen: readonly FrozenArtifact[];
  coverage: CoverageFile;
  dexFor(ruleset: Ruleset): ContentDex;
  /**
   * Mirrored sprite manifest (`summit:assets`). Every species needs its
   * ruleset's default style and every trainer its sprite; `null` means the
   * manifest is missing (an error). Omit only to skip the gate in unit tests.
   */
  sprites?: SpriteManifest | null;
}

export interface CompileOutput {
  /** Artifacts compiled from the current sources. */
  artifacts: FrozenArtifact[];
  /** Description snapshots for every ruleset in use (frozen plus new content). */
  texts: TextSnapshot[];
  /** coverage key -> where it is used. */
  coverageUse: Map<string, string[]>;
  missingCoverage: string[];
  errors: string[];
  warnings: string[];
}

function zodMessages(file: string, error: ZodError): string[] {
  return error.issues.map(
    (issue) => `${file}: ${issue.path.length ? `${issue.path.join('.')}: ` : ''}${issue.message}`,
  );
}

function baseName(file: string): string {
  return (file.split('/').pop() ?? file).replace(/\.[^.]+$/, '');
}

/** The ability every Gen 1-2 set carries (the simulator's "No Ability"). */
export const NO_ABILITY: DexNamed = { id: 'noability', name: 'No Ability' };
/** Gen 1-2 sets are stored with the neutral Serious nature (natures do not exist there). */
const GB_NATURE = 'Serious';

function compileMove(ruleset: Ruleset, move: DexMove): CompiledMove {
  return {
    id: move.id,
    name: move.name,
    type: move.type,
    category: moveCategory(ruleset, move),
    power: move.basePower,
    accuracy: move.accuracy,
    pp: move.noPPBoosts ? move.pp : Math.floor((move.pp * 8) / 5),
    priority: move.priority,
  };
}

interface SetContext {
  file: string;
  ruleset: Ruleset;
  dex: ContentDex;
  errors: string[];
}

function compileSet(set: ParsedSet, ctx: SetContext): CompiledSet | null {
  const where = `${ctx.file}:${set.line} ${set.species}`;
  const fail = (reason: string) => ctx.errors.push(`${where}: ${reason}`);
  const before = ctx.errors.length;

  const gb = ctx.ruleset.generation <= 2;
  const species = ctx.dex.species(set.species);
  if (!species) fail(`unknown species "${set.species}" in ${ctx.ruleset.id}`);
  const item = set.item === undefined ? null : ctx.dex.item(set.item);
  if (set.item !== undefined && !item) fail(`unknown item "${set.item}" in ${ctx.ruleset.id}`);
  // Gen 1-2 have no abilities or natures: the sets carry neither.
  let ability: DexNamed | null = gb ? NO_ABILITY : null;
  if (gb) {
    if (set.ability !== undefined) fail(`abilities do not exist in ${ctx.ruleset.id}`);
    if (set.nature !== undefined) fail(`natures do not exist in ${ctx.ruleset.id}`);
    const odd = Object.entries(set.ivs).find(([, iv]) => iv % 2 !== 0);
    if (odd) fail(`${ctx.ruleset.id} IVs are DVs x 2 and must be even (${odd[0]} ${odd[1]})`);
  } else {
    ability = set.ability === undefined ? null : ctx.dex.ability(set.ability);
    if (set.ability === undefined) fail('missing "Ability:" line');
    else if (!ability) fail(`unknown ability "${set.ability}" in ${ctx.ruleset.id}`);
    if (set.nature === undefined) fail('missing "<Nature> Nature" line');
    else if (!isNature(set.nature)) fail(`unknown nature "${set.nature}"`);
  }
  const natureName = gb ? GB_NATURE : set.nature;
  if (set.moves.length < 1 || set.moves.length > 4)
    fail(`needs 1-4 moves, has ${set.moves.length}`);
  if (set.teraType !== undefined && ctx.ruleset.generation < 9) {
    fail(`Tera Type does not exist in ${ctx.ruleset.id}`);
  }
  if (set.happiness !== undefined) fail('Happiness is not supported by the content compiler yet');
  const moves: CompiledMove[] = [];
  const seenMoves = new Set<string>();
  for (const name of set.moves) {
    const move = ctx.dex.move(name);
    if (!move) {
      fail(`unknown move "${name}" in ${ctx.ruleset.id}`);
      continue;
    }
    if (seenMoves.has(move.id)) fail(`duplicate move "${move.name}"`);
    seenMoves.add(move.id);
    moves.push(compileMove(ctx.ruleset, move));
  }
  if (ctx.errors.length > before || !species || !ability || natureName === undefined) return null;

  const level = set.level ?? 100;
  const evs = fillStats(set.evs, gb ? GB_DEFAULT_EV : 0);
  const ivs = fillStats(set.ivs, gb ? GB_DEFAULT_IV : 31);
  let stats: StatTable;
  try {
    stats = calcStats(ctx.ruleset.generation, {
      base: species.baseStats,
      ivs,
      evs,
      level,
      nature: natureName,
      ...(species.maxHP !== undefined ? { fixedHp: species.maxHP } : {}),
    });
  } catch (error) {
    fail((error as Error).message);
    return null;
  }
  const compiled: CompiledSet = {
    id: set.id ?? toSlug(species.name),
    species: species.name,
    speciesId: species.id,
    types: species.types,
    item: item ? { id: item.id, name: item.name } : null,
    ability: { id: ability.id, name: ability.name },
    nature: natureName[0]!.toUpperCase() + natureName.slice(1).toLowerCase(),
    level,
    evs,
    ivs,
    baseStats: species.baseStats,
    bst: baseStatTotal(species.baseStats),
    stats,
    moves,
    tags: set.tags,
    weight: set.weight,
  };
  if (set.name !== undefined) compiled.name = set.name;
  if (set.gender !== undefined) compiled.gender = set.gender;
  if (set.shiny) compiled.shiny = true;
  return compiled;
}

function compileSets(
  sets: readonly ParsedSet[],
  ctx: SetContext,
  { team }: { team: boolean },
): CompiledSet[] {
  const out: CompiledSet[] = [];
  const ids = new Set<string>();
  const reported = new Set<string>();
  for (const set of sets) {
    for (const problem of ctx.dex.validateTeam([set])) {
      reported.add(problem);
      ctx.errors.push(`${ctx.file}:${set.line} ${set.species}: ${problem}`);
    }
    const compiled = compileSet(set, ctx);
    if (!compiled) continue;
    if (ids.has(compiled.id)) {
      ctx.errors.push(
        `${ctx.file}:${set.line} ${set.species}: duplicate set id "${compiled.id}"; add "# id: <unique-id>" above the set`,
      );
      continue;
    }
    ids.add(compiled.id);
    out.push(compiled);
  }
  if (team) {
    for (const problem of ctx.dex.validateTeam(sets)) {
      if (!reported.has(problem)) ctx.errors.push(`${ctx.file}: team: ${problem}`);
    }
  }
  return out;
}

function parseFile(source: SourceFile, errors: string[]) {
  try {
    return parseShowdownText(source.text, source.file);
  } catch (error) {
    if (error instanceof ShowdownParseError) {
      errors.push(error.message);
      return null;
    }
    throw error;
  }
}

function withHash<T extends FrozenArtifact>(artifact: Omit<T, 'hash'>): T {
  return { ...artifact, hash: contentHash(artifact as Record<string, unknown>) } as T;
}

function artifactKey(kind: string, id: string, version: number): string {
  return `${kind}:${id}@${version}`;
}

/** Compile authored sources into frozen artifacts and diagnostics. Pure given `dexFor`. */
export function compileContent(input: CompileInput): CompileOutput {
  const errors: string[] = [];
  const warnings: string[] = [];
  const artifacts: FrozenArtifact[] = [];
  const dexCache = new Map<string, ContentDex>();
  const dexFor = (ruleset: Ruleset) => {
    let dex = dexCache.get(ruleset.id);
    if (!dex) dexCache.set(ruleset.id, (dex = input.dexFor(ruleset)));
    return dex;
  };
  const seen = new Set<string>();
  const add = (artifact: FrozenArtifact, file: string) => {
    const key = artifactKey(artifact.kind, artifact.id, artifact.version);
    if (seen.has(key)) {
      errors.push(
        `${file}: ${artifact.kind} "${artifact.id}" v${artifact.version} is defined twice`,
      );
      return;
    }
    seen.add(key);
    artifacts.push(artifact);
  };

  // Pools
  for (const source of input.sources.pools) {
    const parsed = parseFile(source, errors);
    if (!parsed) continue;
    const header = poolHeaderSchema.safeParse(Object.fromEntries(parsed.header));
    if (!header.success) {
      errors.push(...zodMessages(`${source.file} header`, header.error));
      continue;
    }
    if (header.data.id !== baseName(source.file)) {
      errors.push(`${source.file}: header id "${header.data.id}" must match the file name`);
      continue;
    }
    const ruleset = getRuleset(header.data.ruleset);
    const sets = compileSets(
      parsed.sets,
      { file: source.file, ruleset, dex: dexFor(ruleset), errors },
      { team: false },
    );
    add(
      withHash<FrozenPool>({
        kind: 'pool',
        id: header.data.id,
        version: header.data.version,
        name: header.data.name ?? header.data.id,
        ruleset: ruleset.id,
        sets,
      }),
      source.file,
    );
  }

  // Trainers
  for (const source of input.sources.trainers) {
    const parsedSource = trainerSourceSchema.safeParse(source.value);
    if (!parsedSource.success) {
      errors.push(...zodMessages(source.file, parsedSource.error));
      continue;
    }
    const trainer = parsedSource.data;
    if (trainer.id !== baseName(source.file)) {
      errors.push(`${source.file}: trainer id "${trainer.id}" must match the file name`);
      continue;
    }
    if (!source.team) {
      errors.push(`${source.file}: team file "${trainer.team}" not found`);
      continue;
    }
    const parsed = parseFile(source.team, errors);
    if (!parsed) continue;
    const ruleset = getRuleset(trainer.ruleset);
    const team = compileSets(
      parsed.sets,
      { file: source.team.file, ruleset, dex: dexFor(ruleset), errors },
      { team: true },
    );
    if (parsed.sets.length < 1 || parsed.sets.length > 6) {
      errors.push(`${source.team.file}: a trainer team needs 1-6 sets`);
    }
    if (trainer.lead.policy === 'fixed' && trainer.lead.slot >= parsed.sets.length) {
      errors.push(`${source.file}: lead slot ${trainer.lead.slot} is outside the team`);
    }
    add(
      withHash<FrozenTrainer>({
        kind: 'trainer',
        id: trainer.id,
        version: trainer.version,
        name: trainer.name,
        sprite: trainer.sprite,
        ruleset: trainer.ruleset,
        lead: trainer.lead,
        ai: trainer.ai,
        lines: trainer.lines,
        team,
      }),
      source.file,
    );
  }

  // Locations
  for (const source of input.sources.locations) {
    const parsed = locationSourceSchema.safeParse(source.value);
    if (!parsed.success) {
      errors.push(...zodMessages(source.file, parsed.error));
      continue;
    }
    if (parsed.data.id !== baseName(source.file)) {
      errors.push(`${source.file}: location id "${parsed.data.id}" must match the file name`);
      continue;
    }
    add(withHash<FrozenLocation>({ kind: 'location', ...parsed.data }), source.file);
  }

  // Challenges (resolve pinned references against new and already frozen content)
  const known = new Map<string, FrozenArtifact>();
  for (const artifact of [...input.frozen, ...artifacts]) {
    known.set(artifactKey(artifact.kind, artifact.id, artifact.version), artifact);
  }
  for (const source of input.sources.challenges) {
    const parsed = challengeSourceSchema.safeParse(source.value);
    if (!parsed.success) {
      errors.push(...zodMessages(source.file, parsed.error));
      continue;
    }
    const challenge = parsed.data;
    const before = errors.length;
    const resolve = <K extends FrozenArtifact['kind']>(kind: K, ref: string) => {
      const { id, version } = parseContentRef(ref);
      const found = known.get(artifactKey(kind, id, version));
      if (!found) errors.push(`${source.file}: ${kind} "${ref}" does not exist`);
      return found as Extract<FrozenArtifact, { kind: K }> | undefined;
    };
    const pool = resolve('pool', challenge.pool);
    const trainer = resolve('trainer', challenge.trainer);
    const location = resolve('location', challenge.location);
    const stages = (challenge.gauntlet?.stages ?? []).map((ref) => resolve('trainer', ref));
    for (const dep of [pool, trainer, ...stages]) {
      if (dep && dep.ruleset !== challenge.ruleset) {
        errors.push(
          `${source.file}: ${dep.kind} "${dep.id}" is ${dep.ruleset} but the challenge is ${challenge.ruleset}`,
        );
      }
    }
    const strategy = getTeamStrategy(challenge.teamStrategy.kind);
    if (!strategy.implemented) {
      errors.push(
        `${source.file}: team strategy "${strategy.kind}" is declared but not implemented yet`,
      );
    }
    const offer =
      challenge.teamStrategy.kind === 'draft' ? challenge.teamStrategy.offer : challenge.teamSize;
    if (pool && new Set(pool.sets.map((s) => s.speciesId)).size < offer) {
      errors.push(
        `${source.file}: pool "${pool.id}" has fewer species than ${challenge.teamStrategy.kind === 'draft' ? 'the draft offer' : 'teamSize'}`,
      );
    }
    try {
      buildFormat(challenge.ruleset, engineModifiers(challenge.modifiers));
    } catch (error) {
      errors.push(`${source.file}: modifiers: ${(error as Error).message}`);
    }
    const levelOverride = challenge.modifiers.some((m) => m.kind === 'levelOverride');
    const offLevel = [
      ...(pool?.sets ?? []),
      ...(trainer?.team ?? []),
      ...stages.flatMap((stage) => stage?.team ?? []),
    ].find((set) => set.level !== challenge.level);
    if (!levelOverride && offLevel) {
      errors.push(
        `${source.file}: ${offLevel.species} is level ${offLevel.level} but the challenge is level ${challenge.level}; add a levelOverride modifier`,
      );
    }
    if (challenge.gauntlet && challenge.teamStrategy.kind === 'draft') {
      errors.push(`${source.file}: a gauntlet cannot also be a draft`);
    }
    if (errors.length > before || !pool || !trainer || !location || stages.some((s) => !s)) {
      continue;
    }
    add(
      withHash<FrozenChallenge>({
        kind: 'challenge',
        id: challenge.id,
        version: challenge.version,
        name: challenge.name,
        ...(challenge.blurb ? { blurb: challenge.blurb } : {}),
        ...(challenge.series ? { series: challenge.series } : {}),
        ...(challenge.tint ? { tint: challenge.tint } : {}),
        ruleset: challenge.ruleset,
        trainer: { id: trainer.id, version: trainer.version },
        location: { id: location.id, version: location.version },
        pool: { id: pool.id, version: pool.version },
        teamStrategy: challenge.teamStrategy,
        level: challenge.level,
        teamSize: challenge.teamSize,
        modifiers: challenge.modifiers,
        schedule: challenge.schedule,
        ...(challenge.tiers ? { tiers: challenge.tiers } : {}),
        ...(challenge.gauntlet
          ? {
              gauntlet: {
                stages: stages.map((s) => ({ id: s!.id, version: s!.version })),
                restore: challenge.gauntlet.restore,
                ...(challenge.gauntlet.revive ? { revive: challenge.gauntlet.revive } : {}),
              },
            }
          : {}),
      }),
      source.file,
    );
  }

  // Everything that will be in the bundle: frozen versions plus new ones.
  const bundle = new Map<string, FrozenArtifact>();
  for (const artifact of [...input.frozen, ...artifacts]) {
    bundle.set(artifactKey(artifact.kind, artifact.id, artifact.version), artifact);
  }

  // Description text and coverage use, per ruleset
  const textUse = new Map<string, Record<TextKind, Map<string, string[]>>>();
  const coverageUse = new Map<string, string[]>();
  const note = (map: Map<string, string[]>, key: string, user: string) => {
    const users = map.get(key) ?? [];
    if (!users.includes(user)) users.push(user);
    map.set(key, users);
  };
  for (const artifact of bundle.values()) {
    const sets =
      artifact.kind === 'pool' ? artifact.sets : artifact.kind === 'trainer' ? artifact.team : [];
    if (!sets.length || (artifact.kind !== 'pool' && artifact.kind !== 'trainer')) continue;
    let use = textUse.get(artifact.ruleset);
    if (!use) {
      use = { species: new Map(), abilities: new Map(), items: new Map(), moves: new Map() };
      textUse.set(artifact.ruleset, use);
    }
    for (const set of sets) {
      const user = `${artifact.kind} ${artifact.id}@${artifact.version} ${set.id}`;
      const ruleset = artifact.ruleset;
      note(use.species, set.speciesId, user);
      if (set.ability.id !== NO_ABILITY.id) {
        note(use.abilities, set.ability.id, user);
        note(coverageUse, coverageKey('ability', set.ability.id, ruleset), user);
      }
      if (set.item) {
        note(use.items, set.item.id, user);
        note(coverageUse, coverageKey('item', set.item.id, ruleset), user);
      }
      for (const move of set.moves) {
        note(use.moves, move.id, user);
        note(coverageUse, coverageKey('move', move.id, ruleset), user);
      }
    }
  }

  const texts: TextSnapshot[] = [];
  for (const [rulesetId, use] of [...textUse].sort(([a], [b]) => (a < b ? -1 : 1))) {
    const snapshot: TextSnapshot = {
      kind: 'text',
      ruleset: getRuleset(rulesetId).id,
      species: {},
      abilities: {},
      items: {},
      moves: {},
    };
    for (const kind of TEXT_KINDS) {
      const source = input.sources.text.find((t) => t.ruleset === rulesetId && t.kind === kind);
      const file = source?.file ?? `content/text/${rulesetId}/${kind}.ts`;
      let table: Record<string, string> = {};
      if (source) {
        const parsed = textTableSchema.safeParse(source.value);
        if (parsed.success) table = parsed.data;
        else errors.push(...zodMessages(file, parsed.error));
      }
      for (const [id, users] of [...use[kind]].sort(([a], [b]) => (a < b ? -1 : 1))) {
        const text = table[id];
        if (text === undefined) {
          errors.push(
            `${file}: missing ${rulesetId} description for "${id}" (used by ${users[0]})`,
          );
        } else {
          snapshot[kind][id] = text;
        }
      }
    }
    texts.push(snapshot);
  }

  if (input.sprites === null) {
    errors.push(
      'src/generated/sprites-manifest.json is missing. Run "npm run summit:assets" first.',
    );
  } else if (input.sprites) {
    const manifest = input.sprites;
    const missing = (what: string) =>
      errors.push(`Sprites: ${what} is not mirrored. Run "npm run summit:assets", then retry.`);
    const reported = new Set<string>();
    for (const artifact of bundle.values()) {
      if (artifact.kind !== 'pool' && artifact.kind !== 'trainer') continue;
      const style = spriteStyleKey({ style: getRuleset(artifact.ruleset).spriteGen });
      const where = `${artifact.kind} ${artifact.id}@${artifact.version}`;
      if (artifact.kind === 'trainer' && !manifest[artifact.sprite]?.trainers) {
        missing(`trainer sprite "${artifact.sprite}" (${where})`);
      }
      for (const set of artifact.kind === 'pool' ? artifact.sets : artifact.team) {
        const key = `${set.speciesId}:${style}`;
        if (manifest[set.speciesId]?.[style] || reported.has(key)) continue;
        reported.add(key);
        missing(`species "${set.speciesId}" ${style} sprite (${where} ${set.id})`);
      }
    }
  }

  const coverage = checkCoverage(coverageUse, input.coverage);
  errors.push(...coverage.errors);
  warnings.push(...coverage.warnings);

  return {
    artifacts,
    texts,
    coverageUse,
    missingCoverage: coverage.missing,
    errors,
    warnings,
  };
}

/** One human-readable changelog line for a newly frozen version. */
export function changelogLine(
  date: string,
  artifact: FrozenArtifact,
  previous?: FrozenArtifact,
): string {
  const label = `${artifact.kind} \`${artifact.id}\` v${artifact.version}`;
  if (artifact.kind === 'pool' || artifact.kind === 'trainer') {
    const sets = artifact.kind === 'pool' ? artifact.sets : artifact.team;
    const count = `${sets.length} set${sets.length === 1 ? '' : 's'}`;
    if (previous && (previous.kind === 'pool' || previous.kind === 'trainer')) {
      const before = new Map(
        (previous.kind === 'pool' ? previous.sets : previous.team).map((s) => [s.id, s]),
      );
      const after = new Map(sets.map((s) => [s.id, s]));
      const added = [...after.keys()].filter((id) => !before.has(id));
      const removed = [...before.keys()].filter((id) => !after.has(id));
      const changed = [...after.keys()].filter(
        (id) =>
          before.has(id) &&
          contentHash({ ...before.get(id)! }) !== contentHash({ ...after.get(id)! }),
      );
      const parts = [
        added.length ? `added ${added.join(', ')}` : '',
        removed.length ? `removed ${removed.join(', ')}` : '',
        changed.length ? `changed ${changed.join(', ')}` : '',
      ].filter(Boolean);
      return `- ${date}: ${label} (${count}; ${parts.join('; ') || 'metadata only'}).`;
    }
    return `- ${date}: ${label} (${count}).`;
  }
  if (artifact.kind === 'challenge') {
    const from =
      artifact.schedule.kind === 'dates' ? artifact.schedule.dates[0] : artifact.schedule.from;
    return `- ${date}: ${label} (${artifact.trainer.id}@${artifact.trainer.version}, ${artifact.pool.id}@${artifact.pool.version}, ${artifact.schedule.kind} from ${from}).`;
  }
  return `- ${date}: ${label} (${artifact.name}).`;
}
