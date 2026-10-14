import type { BattlerView, Snapshot } from '@encore/battle-engine';
import type { SnapshotDelta } from '@encore/game-summit';

/**
 * What the stage shows while messages play. Starts from the previous
 * record's snapshot and applies each message's delta, so HP drains and
 * faints line up with the text; the new snapshot replaces it at the end.
 */
export interface BattleView {
  p: BattlerView[];
  r: BattlerView[];
  /** Active slot per side (original team slot), -1 if none. */
  pa: number;
  ra: number;
  weather: string | null;
  /** Active side conditions (Reflect, Spikes, ...). */
  conditions: { p: string[]; r: string[] };
  turn: number;
}

export function viewFromSnapshot(snapshot: Snapshot, previous?: BattleView | null): BattleView {
  return {
    p: snapshot.p.map((mon) => ({ ...mon, boosts: { ...mon.boosts } })),
    r: snapshot.r.map((mon) => ({ ...mon, boosts: { ...mon.boosts } })),
    pa: snapshot.pa,
    ra: snapshot.ra,
    weather: previous?.weather ?? null,
    conditions: previous
      ? { p: [...previous.conditions.p], r: [...previous.conditions.r] }
      : { p: [], r: [] },
    turn: snapshot.turn,
  };
}

function updateMon(
  side: BattlerView[],
  name: string,
  update: (mon: BattlerView) => BattlerView,
): BattlerView[] {
  const index = side.findIndex((mon) => mon.name === name);
  if (index === -1) return side;
  return side.map((mon, i) => (i === index ? update(mon) : mon));
}

/** Pure: a new view with one message's delta applied. Unknown names are ignored. */
export function applyDelta(view: BattleView, delta: SnapshotDelta | null): BattleView {
  if (!delta) return view;
  let next = view;
  if (delta.turn !== undefined) next = { ...next, turn: delta.turn };
  if (delta.weather !== undefined) next = { ...next, weather: delta.weather };
  if (delta.sideCondition) {
    const { side, condition, active } = delta.sideCondition;
    const list = next.conditions[side].filter((c) => c !== condition);
    next = {
      ...next,
      conditions: { ...next.conditions, [side]: active ? [...list, condition] : list },
    };
  }
  if (delta.clearAllBoosts) {
    const clear = (mons: BattlerView[]) => mons.map((mon) => ({ ...mon, boosts: {} }));
    next = { ...next, p: clear(next.p), r: clear(next.r) };
  }
  const pokemon = delta.pokemon;
  if (pokemon) {
    const key = pokemon.side;
    const mons = updateMon(next[key], pokemon.name, (mon) => {
      const out: BattlerView = { ...mon, boosts: { ...mon.boosts } };
      if (pokemon.hp !== undefined) out.hp = pokemon.hp;
      if (pokemon.maxhp !== undefined) out.maxhp = pokemon.maxhp;
      if (pokemon.status !== undefined) out.status = pokemon.status;
      if (pokemon.fainted) {
        out.fainted = true;
        out.hp = 0;
      }
      if (pokemon.clearBoosts) out.boosts = {};
      for (const [stat, change] of Object.entries(pokemon.boosts ?? {})) {
        out.boosts[stat] = Math.max(-6, Math.min(6, (out.boosts[stat] ?? 0) + change));
      }
      if (pokemon.switchIn) out.boosts = {};
      return out;
    });
    next = { ...next, [key]: mons };
    if (pokemon.switchIn) {
      const slot = mons.find((mon) => mon.name === pokemon.name)?.slot;
      if (slot !== undefined) next = key === 'p' ? { ...next, pa: slot } : { ...next, ra: slot };
    }
  }
  return next;
}

export type HpBand = 'high' | 'mid' | 'low';

export function hpBand(hp: number, maxhp: number): HpBand {
  const share = maxhp > 0 ? hp / maxhp : 0;
  return share > 0.5 ? 'high' : share > 0.2 ? 'mid' : 'low';
}

/** "61%" style share for the trainer's HP (never 0% while standing). */
export function hpPercent(hp: number, maxhp: number): number {
  if (hp <= 0 || maxhp <= 0) return 0;
  return Math.max(1, Math.round((hp * 100) / maxhp));
}
