import type { FrozenPool, FrozenTrainer } from './schemas.js';
type PackedTrainer = Omit<FrozenTrainer, 'team'> & {
  teamPool: { file: string; hash: string; ids: string[] };
};

/** Build-only transport encoding. Frozen source files and their hashes stay unchanged. */
export function packTrainerSnapshot(
  trainer: FrozenTrainer,
  pool: FrozenPool,
  file: string,
): FrozenTrainer | PackedTrainer {
  const sets = new Map(pool.sets.map((set) => [set.id, set]));
  if (!trainer.team.every((set) => JSON.stringify(sets.get(set.id)) === JSON.stringify(set)))
    return trainer;
  return Object.fromEntries(
    Object.entries(trainer).map(([key, value]) =>
      key === 'team'
        ? ['teamPool', { file, hash: pool.hash, ids: trainer.team.map((set) => set.id) }]
        : [key, value],
    ),
  ) as PackedTrainer;
}

/** Restore the exact frozen shape before any registry, reducer or worker sees it. */
export async function unpackTrainerSnapshot(
  value: unknown,
  load: (file: string) => Promise<unknown>,
): Promise<unknown> {
  if (!value || typeof value !== 'object' || !('teamPool' in value)) return value;
  const packed = value as PackedTrainer;
  if (
    packed.kind !== 'trainer' ||
    !/^[\w.-]+\.json$/.test(packed.teamPool.file) ||
    !Array.isArray(packed.teamPool.ids) ||
    packed.teamPool.ids.length !== 6
  )
    throw new Error('Corrupt Summit team reference');
  const pool = (await load(packed.teamPool.file)) as FrozenPool;
  if (pool.kind !== 'pool' || pool.hash !== packed.teamPool.hash || pool.ruleset !== packed.ruleset)
    throw new Error('Summit team pool mismatch');
  const sets = new Map(pool.sets.map((set) => [set.id, set]));
  const team = packed.teamPool.ids.map((id) => {
    const set = sets.get(id);
    if (!set) throw new Error(`Missing Summit team set: ${id}`);
    return set;
  });
  return Object.fromEntries(
    Object.entries(packed).map(([key, value]) =>
      key === 'teamPool' ? ['team', team] : [key, value],
    ),
  );
}
