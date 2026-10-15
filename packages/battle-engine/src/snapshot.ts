import type { Battle, Pokemon, Side } from '@pkmn/sim';
import type { BattlerView, MoveView, Outcome, Snapshot } from './types.js';
export type Slots = Map<Pokemon, number>;
// Display names may collide; the winning side, not its name, determines the result.
export const finalOutcomes = new WeakMap<Battle, Outcome>();
export function availableMoves(battle: Battle, side: Side): MoveView[] {
  const request = side.activeRequest;
  if (!request || request.wait || !('active' in request)) return [];
  return (request.active[0]?.moves ?? []).map((slot) => {
    const move = battle.dex.moves.get(slot.id);
    return {
      id: slot.id,
      name: slot.move,
      pp: slot.pp ?? 1,
      maxpp: slot.maxpp ?? 1,
      disabled: !!slot.disabled || slot.pp === 0,
      type: move.type,
      category: battle.getCategory(move),
      power: move.basePower,
      accuracy: move.accuracy,
    };
  });
}
export function switchSlots(side: Side, slots: Slots): number[] {
  const request = side.activeRequest;
  if (!request || request.wait || ('active' in request && request.active[0]?.trapped)) return [];
  return side.pokemon
    .filter((p) => !p.fainted && p.hp > 0 && !p.isActive)
    .map((p) => slots.get(p)!)
    .sort((a, b) => a - b);
}
export function outcome(battle: Battle): Outcome {
  const result = finalOutcomes.get(battle);
  if (result) return result;
  return !battle.ended
    ? 'playing'
    : !battle.winner
      ? 'tie'
      : battle.winner === battle.p1.name
        ? 'won'
        : 'lost';
}
function battlers(side: Side, slots: Slots, reportPp = false): BattlerView[] {
  return side.pokemon
    .map((p) => ({
      slot: slots.get(p)!,
      species: p.species.name,
      name: p.name,
      hp: p.hp,
      maxhp: p.maxhp,
      status: p.status,
      fainted: p.fainted,
      item: p.item,
      ability: p.ability,
      boosts: { ...p.boosts },
      ...(reportPp ? { pp: p.baseMoveSlots.map((m) => m.pp) } : {}),
    }))
    .sort((a, b) => a.slot - b.slot);
}
export function snapshot(
  battle: Battle,
  slots: Slots,
  options: { reportPp?: boolean } = {},
): Snapshot {
  const needSwitch = !!battle.p1.activeRequest?.forceSwitch?.[0];
  const switches = battle.ended ? [] : switchSlots(battle.p1, slots);
  return {
    p: battlers(battle.p1, slots, options.reportPp),
    r: battlers(battle.p2, slots),
    pa: slots.get(battle.p1.active[0]!) ?? -1,
    ra: slots.get(battle.p2.active[0]!) ?? -1,
    turn: battle.turn,
    outcome: outcome(battle),
    needSwitch: !battle.ended && needSwitch,
    canSwitch: switches.length > 0,
    switches,
    moves: battle.ended ? [] : availableMoves(battle, battle.p1),
  };
}
