import { expectedDamage, type AiProfile } from './registry.js';
/**
 * `greedy`: the best expected damage, any sure KO first. Param `mistake`
 * (the easy difficulty tier) is the chance of a random move instead; no RNG
 * is drawn for it when it is 0, so the default behaviour never changes.
 */
export const greedyAi: AiProfile = ({ needSwitch, switches, moves, rng, params }) => {
  if (needSwitch) {
    const best = [...switches].sort(
      (a, b) =>
        Math.max(0, ...b.moves.map(expectedDamage)) - Math.max(0, ...a.moves.map(expectedDamage)) ||
        a.idx - b.idx,
    )[0];
    if (!best) throw new Error('AI has no legal switch');
    return { type: 'switch', idx: best.idx };
  }
  const mistake = params.mistake ?? 0;
  if (mistake > 0 && moves.length && rng.next() < mistake) {
    return { type: 'move', idx: rng.pick(moves).idx };
  }
  const damaging = moves.filter((m) => !m.status);
  const kos = damaging
    .filter((m) => m.max >= m.targetHp)
    .sort(
      (a, b) => b.accuracy - a.accuracy || expectedDamage(b) - expectedDamage(a) || a.idx - b.idx,
    );
  if (kos[0]) return { type: 'move', idx: kos[0].idx };
  const status = moves.filter((m) => m.status);
  if (!damaging.some((m) => m.effectiveness > 1) && status.length && rng.next() < 0.12) {
    return { type: 'move', idx: rng.pick(status).idx };
  }
  const best = [...damaging].sort(
    (a, b) => expectedDamage(b) - expectedDamage(a) || a.idx - b.idx,
  )[0];
  return { type: 'move', idx: best?.idx ?? rng.pick(moves).idx };
};
