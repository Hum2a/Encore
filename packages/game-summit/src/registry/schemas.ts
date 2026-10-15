import { z } from 'zod';
import { CONTENT_REF, isIsoDate, RULESET_IDS } from './refs.js';

export {
  CONTENT_REF,
  engineModifiers,
  isIsoDate,
  parseContentRef,
  RULESET_IDS,
  SUMMIT_ONLY_MODIFIERS,
  toEngineModifier,
} from './refs.js';
export type { ContentRef, RulesetId } from './refs.js';

const LONG_DASH = /[‐‒–—―]/;
export const isoDateSchema = z.string().refine(isIsoDate, 'Expected a calendar date (YYYY-MM-DD)');
export const contentIdSchema = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use a lowercase kebab-case id');
export const versionSchema = z.number().int().min(1);
/** Shipped copy: non-empty, ASCII hyphen-minus only (no long dashes). */
export const copySchema = z
  .string()
  .trim()
  .min(1)
  .refine((text) => !LONG_DASH.test(text), 'Use ASCII hyphen-minus (-), not long dashes');
export const hexColorSchema = z.string().regex(/^#[0-9a-f]{6}$/i, 'Expected #rrggbb');

export const rulesetIdSchema = z.enum(RULESET_IDS);

/** `id@version`, e.g. `gen3-classic@1`. */
export const contentRefSchema = z
  .string()
  .regex(CONTENT_REF, 'Expected a pinned reference like "red@1"');
export const resolvedRefSchema = z.object({ id: contentIdSchema, version: versionSchema }).strict();
export const statTableSchema = z
  .object({
    hp: z.number().int(),
    atk: z.number().int(),
    def: z.number().int(),
    spa: z.number().int(),
    spd: z.number().int(),
    spe: z.number().int(),
  })
  .strict();

// ---------------------------------------------------------------------------
// Modifiers and team strategies

const weatherSchema = z.enum(['sunnyday', 'raindance', 'sandstorm', 'hail', 'snow']);
export const modifierSchema = z.union([
  z.object({ kind: z.literal('levelOverride'), level: z.number().int().min(1).max(100) }).strict(),
  z.object({ kind: z.enum(['itemClause', 'sleepClause', 'speciesClause', 'inverse']) }).strict(),
  z.object({ kind: z.literal('startingWeather'), weather: weatherSchema }).strict(),
  /** Summit-only (not a Showdown rule): the trainer brings six random pool sets. */
  z.object({ kind: z.literal('randomFoe') }).strict(),
]);
export type ModifierConfig = z.infer<typeof modifierSchema>;

const teamCountSchema = z.number().int().min(1).max(6);
export const teamStrategySchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('random-n'), n: teamCountSchema }).strict(),
  z
    .object({
      kind: z.literal('role-balanced'),
      n: teamCountSchema,
      roles: z.array(z.string().min(1)).optional(),
    })
    .strict(),
  z
    .object({ kind: z.literal('draft'), offer: z.number().int().min(2), pick: teamCountSchema })
    .strict(),
  z
    .object({
      kind: z.literal('themed'),
      n: teamCountSchema,
      theme: z.union([
        z.object({ kind: z.literal('type'), type: z.string().min(1) }).strict(),
        z.object({ kind: z.literal('generation'), gen: z.number().int().min(1).max(9) }).strict(),
        z.object({ kind: z.literal('tag'), tag: z.string().min(1) }).strict(),
      ]),
    })
    .strict(),
  z.object({ kind: z.literal('fixed'), setIds: z.array(z.string().min(1)).min(1).max(6) }).strict(),
]);
export type TeamStrategyConfig = z.infer<typeof teamStrategySchema>;
export type TeamStrategyKind = TeamStrategyConfig['kind'];

/** Number of Pokémon a strategy hands the player. */
export function strategyTeamSize(config: TeamStrategyConfig): number {
  switch (config.kind) {
    case 'draft':
      return config.pick;
    case 'fixed':
      return config.setIds.length;
    default:
      return config.n;
  }
}

// ---------------------------------------------------------------------------
// Schedules

const windowShape = { from: isoDateSchema, until: isoDateSchema.optional() };
export const scheduleSchema = z
  .discriminatedUnion('kind', [
    z.object({ kind: z.literal('daily'), ...windowShape }).strict(),
    z
      .object({
        kind: z.literal('weekly'),
        ...windowShape,
        /** UTC weekdays, 0 = Sunday. */
        weekdays: z.array(z.number().int().min(0).max(6)).min(1),
      })
      .strict(),
    z.object({ kind: z.literal('dates'), dates: z.array(isoDateSchema).min(1) }).strict(),
    z
      .object({
        /** Trainer-of-the-week: block `slot` of every `of` blocks of `days` days from `from`. */
        kind: z.literal('rotation'),
        ...windowShape,
        days: z.number().int().min(1).max(31),
        slot: z.number().int().min(0),
        of: z.number().int().min(1),
      })
      .strict(),
  ])
  .refine((s) => s.kind === 'dates' || s.until === undefined || s.until >= s.from, {
    message: 'Schedule "until" must not be before "from"',
  })
  .refine((s) => s.kind !== 'rotation' || s.slot < s.of, {
    message: 'Rotation "slot" must be less than "of"',
  });
export type Schedule = z.infer<typeof scheduleSchema>;

// ---------------------------------------------------------------------------
// Authored sources (content/*.ts)

export const leadPolicySchema = z.discriminatedUnion('policy', [
  z.object({ policy: z.literal('fixed'), slot: z.number().int().min(0).max(5) }).strict(),
  z.object({ policy: z.literal('random-seeded') }).strict(),
  z.object({ policy: z.literal('ai-counter') }).strict(),
]);
export type LeadPolicy = z.infer<typeof leadPolicySchema>;

export const AI_PROFILES = ['greedy', 'heuristic', 'scripted', 'random'] as const;
export const trainerAiSchema = z
  .object({
    profile: z.enum(AI_PROFILES),
    params: z.record(z.string(), z.number()).optional(),
  })
  .strict();
export type TrainerAi = z.infer<typeof trainerAiSchema>;

export const challengeTiersSchema = z
  .object({ easy: trainerAiSchema.optional(), hard: trainerAiSchema.optional() })
  .strict();

export const trainerLinesSchema = z
  .object({
    intro: copySchema,
    outro: copySchema,
    win: copySchema.optional(),
    lose: copySchema.optional(),
  })
  .strict();

export const trainerSourceSchema = z
  .object({
    id: contentIdSchema,
    version: versionSchema,
    name: copySchema,
    sprite: contentIdSchema,
    ruleset: rulesetIdSchema,
    /** Showdown export file, relative to `content/trainers/`. */
    team: z.string().regex(/^[\w./-]+\.txt$/, 'Expected a .txt team file'),
    lead: leadPolicySchema,
    ai: trainerAiSchema,
    lines: trainerLinesSchema,
  })
  .strict();
export type TrainerSource = z.input<typeof trainerSourceSchema>;

export const OVERLAY_KINDS = ['snowfall', 'rain', 'sandstorm', 'sunlight', 'fog'] as const;
export const overlaySchema = z
  .object({
    kind: z.enum(OVERLAY_KINDS),
    intensity: z.enum(['light', 'medium', 'heavy']),
    /** What the overlay does under prefers-reduced-motion. */
    reducedMotion: z.enum(['hide', 'static']),
  })
  .strict();

export const paletteSchema = z
  .object({
    sky: hexColorSchema,
    horizon: hexColorSchema,
    ground: hexColorSchema,
    accent: hexColorSchema,
    ink: hexColorSchema,
  })
  .strict();

export const locationSourceSchema = z
  .object({
    id: contentIdSchema,
    version: versionSchema,
    name: copySchema,
    blurb: copySchema,
    stage: contentIdSchema,
    palette: paletteSchema,
    overlays: z.array(overlaySchema),
  })
  .strict();
export type LocationSource = z.input<typeof locationSourceSchema>;

/**
 * Gauntlet (v2): trainers fought in order before the challenge's own trainer
 * (the champion), with the player's HP and PP carried between battles.
 * `restore` is the share of max HP (0-100) each surviving Pokémon gets back
 * between battles, `revive` the share a fainted one comes back with;
 * statuses always clear.
 */
export const gauntletSourceSchema = z
  .object({
    stages: z.array(contentRefSchema).min(1).max(6),
    restore: z.number().int().min(0).max(100),
    /** Fainted Pokémon return between battles with this share of max HP (0 = they stay down). */
    revive: z.number().int().min(0).max(100).optional(),
  })
  .strict();
export const frozenGauntletSchema = z
  .object({
    stages: z.array(resolvedRefSchema).min(1).max(6),
    restore: z.number().int().min(0).max(100),
    revive: z.number().int().min(0).max(100).optional(),
  })
  .strict();
export type FrozenGauntlet = z.infer<typeof frozenGauntletSchema>;

/** Challenge series, shown as the mode chip on cards. */
export const SERIES = [
  'classic',
  'draft',
  'trainer-of-the-week',
  'weekly-twist',
  'event',
  'throwback',
  'gauntlet',
] as const;
export type Series = (typeof SERIES)[number];

/** Challenge ids are Encore game ids: `summit` or `summit-<name>`. */
export const challengeIdSchema = z
  .string()
  .regex(/^summit(?:-[a-z0-9]+)*$/, 'Challenge ids are game ids: "summit" or "summit-<name>"');

export const challengeSourceSchema = z
  .object({
    id: challengeIdSchema,
    version: versionSchema,
    name: copySchema,
    /** One line for the catalog and hub (optional; the location blurb is the fallback). */
    blurb: copySchema.optional(),
    /** Which series the challenge belongs to (the mode chip on its card). */
    series: z.enum(SERIES).optional(),
    /** Pastel card tint (#rrggbb) on the home page and hub. */
    tint: hexColorSchema.optional(),
    ruleset: rulesetIdSchema,
    trainer: contentRefSchema,
    location: contentRefSchema,
    pool: contentRefSchema,
    teamStrategy: teamStrategySchema,
    level: z.number().int().min(1).max(100),
    teamSize: z.number().int().min(1).max(6),
    modifiers: z.array(modifierSchema),
    schedule: scheduleSchema,
    /** Difficulty tiers: override the default easy or hard AI (medium is the trainer's own). */
    tiers: challengeTiersSchema.optional(),
    /** Gauntlet: trainers before the champion (`trainer`), with HP and PP carried over. */
    gauntlet: gauntletSourceSchema.optional(),
  })
  .strict()
  .refine((c) => strategyTeamSize(c.teamStrategy) === c.teamSize, {
    message: 'teamSize must match the team strategy size',
    path: ['teamSize'],
  });
export type ChallengeSource = z.input<typeof challengeSourceSchema>;

export const poolHeaderSchema = z
  .object({
    id: contentIdSchema,
    ruleset: rulesetIdSchema,
    version: z.coerce.number().int().min(1),
    name: copySchema.optional(),
  })
  .strict();

export const TEXT_KINDS = ['species', 'abilities', 'items', 'moves'] as const;
export type TextKind = (typeof TEXT_KINDS)[number];
/** Description table keyed by Showdown id. */
export const textTableSchema = z.record(z.string().regex(/^[a-z0-9]+$/), copySchema);
export type TextTable = Record<string, string>;

// ---------------------------------------------------------------------------
// Frozen (compiled) content, src/generated/*.json

const hashSchema = z.string().regex(/^[0-9a-f]{14}$/);
const namedSchema = z.object({ id: z.string().min(1), name: z.string().min(1) }).strict();

export const compiledMoveSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1),
    type: z.string().min(1),
    category: z.enum(['Physical', 'Special', 'Status']),
    power: z.number().int().min(0),
    accuracy: z.union([z.number().int().min(1).max(100), z.literal(true)]),
    /** Max PP including PP Ups. */
    pp: z.number().int().min(1),
    priority: z.number().int(),
  })
  .strict();
export type CompiledMove = z.infer<typeof compiledMoveSchema>;

export const compiledSetSchema = z
  .object({
    id: contentIdSchema,
    species: z.string().min(1),
    speciesId: z.string().min(1),
    name: z.string().min(1).optional(),
    gender: z.enum(['M', 'F']).optional(),
    shiny: z.boolean().optional(),
    types: z.array(z.string().min(1)).min(1).max(2),
    item: namedSchema.nullable(),
    ability: namedSchema,
    nature: z.string().min(1),
    level: z.number().int().min(1).max(100),
    evs: statTableSchema,
    ivs: statTableSchema,
    baseStats: statTableSchema,
    bst: z.number().int().min(1),
    stats: statTableSchema,
    moves: z.array(compiledMoveSchema).min(1).max(4),
    tags: z.array(z.string().min(1)),
    weight: z.number().positive(),
  })
  .strict();
export type CompiledSet = z.infer<typeof compiledSetSchema>;

export const frozenPoolSchema = z
  .object({
    kind: z.literal('pool'),
    id: contentIdSchema,
    version: versionSchema,
    name: z.string().min(1),
    ruleset: rulesetIdSchema,
    sets: z.array(compiledSetSchema).min(1),
    hash: hashSchema,
  })
  .strict();
export type FrozenPool = z.infer<typeof frozenPoolSchema>;

export const frozenTrainerSchema = z
  .object({
    kind: z.literal('trainer'),
    id: contentIdSchema,
    version: versionSchema,
    name: z.string().min(1),
    sprite: contentIdSchema,
    ruleset: rulesetIdSchema,
    lead: leadPolicySchema,
    ai: trainerAiSchema,
    lines: trainerLinesSchema,
    team: z.array(compiledSetSchema).min(1).max(6),
    hash: hashSchema,
  })
  .strict();
export type FrozenTrainer = z.infer<typeof frozenTrainerSchema>;

export const frozenLocationSchema = locationSourceSchema
  .extend({ kind: z.literal('location'), hash: hashSchema })
  .strict();
export type FrozenLocation = z.infer<typeof frozenLocationSchema>;

export const frozenChallengeSchema = z
  .object({
    kind: z.literal('challenge'),
    id: challengeIdSchema,
    version: versionSchema,
    name: z.string().min(1),
    blurb: z.string().min(1).optional(),
    series: z.enum(SERIES).optional(),
    tint: z
      .string()
      .regex(/^#[0-9a-f]{6}$/i)
      .optional(),
    ruleset: rulesetIdSchema,
    trainer: resolvedRefSchema,
    location: resolvedRefSchema,
    pool: resolvedRefSchema,
    teamStrategy: teamStrategySchema,
    level: z.number().int().min(1).max(100),
    teamSize: z.number().int().min(1).max(6),
    modifiers: z.array(modifierSchema),
    schedule: scheduleSchema,
    tiers: challengeTiersSchema.optional(),
    gauntlet: frozenGauntletSchema.optional(),
    hash: hashSchema,
  })
  .strict();
export type FrozenChallenge = z.infer<typeof frozenChallengeSchema>;

export const frozenArtifactSchema = z.discriminatedUnion('kind', [
  frozenPoolSchema,
  frozenTrainerSchema,
  frozenLocationSchema,
  frozenChallengeSchema,
]);
export type FrozenArtifact = z.infer<typeof frozenArtifactSchema>;
export type ArtifactKind = FrozenArtifact['kind'];

export const textSnapshotSchema = z
  .object({
    kind: z.literal('text'),
    ruleset: rulesetIdSchema,
    species: textTableSchema,
    abilities: textTableSchema,
    items: textTableSchema,
    moves: textTableSchema,
  })
  .strict();
export type TextSnapshot = z.infer<typeof textSnapshotSchema>;

export const rulesetSchema = z
  .object({
    id: rulesetIdSchema,
    generation: z.number().int().min(1).max(9),
    name: z.string().min(1),
    formatId: z.string().regex(/^gen[1-9]customgame$/),
    validatorFormat: z.string().min(1),
    categorySplit: z.enum(['by-type', 'per-move']),
    typeChart: z.object({ source: z.literal('pkmn-sim'), mod: rulesetIdSchema }).strict(),
    spriteGen: z.string().min(1),
  })
  .strict();
