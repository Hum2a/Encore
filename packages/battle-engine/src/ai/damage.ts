import { Battle, type Pokemon } from '@pkmn/sim';
export interface DamageRange {
  min: number;
  max: number;
  effectiveness: number;
  accuracy: number;
}
export interface DamageQuery {
  battle: Battle;
  attacker: Pokemon;
  defender: Pokemon;
  move: string;
}
export type DamageSource = (query: DamageQuery) => DamageRange;

/** Forecast on detached simulator copies: damage callbacks cannot touch live RNG/state. */
export const simDamage: DamageSource = ({ battle, attacker, defender, move: id }) => {
  // Showdown's serializer retains references to its log and authored sets.
  // Clone both at capture and per roll so forecast hooks cannot append to the live log.
  const state = structuredClone(battle.toJSON());
  const attackerIndex = attacker.side.pokemon.indexOf(attacker);
  const defenderIndex = defender.side.pokemon.indexOf(defender);
  let effectiveness = 0;
  let accuracy = 100;
  const roll = (maximum: boolean): number => {
    const copy = Battle.fromJSON(structuredClone(state));
    try {
      const source = copy.sides[attacker.side.n]!.pokemon[attackerIndex]!;
      const target = copy.sides[defender.side.n]!.pokemon[defenderIndex]!;
      const move = copy.dex.getActiveMove(id);
      // Forecast ordinary hits. Guaranteed-crit moves retain their cartridge rule.
      if (move.willCrit === undefined) move.willCrit = false;
      // Choice items add choicelock from ModifyMove, and that volatile reads activeMove.
      copy.activeMove = move;
      copy.singleEvent('ModifyMove', move, null, source, target, move, move);
      copy.runEvent('ModifyMove', source, target, move, move);
      let chance = copy.runEvent('ModifyAccuracy', target, source, move, move.accuracy) as
        number | true;
      if (chance !== true) {
        const sourceBoosts = copy.runEvent('ModifyBoost', source, null, null, {
          ...source.boosts,
        }) as Record<string, number>;
        const targetBoosts = copy.runEvent('ModifyBoost', target, null, null, {
          ...target.boosts,
        }) as Record<string, number>;
        const accuracyBoost =
          (move.ignoreAccuracy ? 0 : sourceBoosts.accuracy!) -
          (move.ignoreEvasion ? 0 : targetBoosts.evasion!);
        const boost = Math.max(-6, Math.min(6, accuracyBoost));
        chance = Math.floor(chance * (boost >= 0 ? (3 + boost) / 3 : 3 / (3 - boost)));
      }
      chance = copy.runEvent('Accuracy', target, source, move, chance) as number | true;
      accuracy = chance === true || move.alwaysHit ? 100 : Math.max(0, Math.min(100, chance));
      // Immunity/absorption abilities execute before getDamage in the hit pipeline.
      const tryHit = copy.runEvent('TryHit', target, source, move);
      if (!tryHit) {
        effectiveness = 0;
        return 0;
      }
      // Gen 1/2 use 217..255 over 255; later generations use 85..100 over 100.
      copy.randomizer = (base) =>
        Math.floor(base * (maximum ? 1 : copy.gen <= 2 ? 217 / 255 : 0.85));
      const damage = copy.actions.getDamage(source, target, move, true);
      effectiveness = damage === false ? 0 : Math.pow(2, target.runEffectiveness(move));
      return typeof damage === 'number' ? damage : 0;
    } finally {
      copy.destroy();
    }
  };
  const min = roll(false);
  const max = roll(true);
  return { min, max, effectiveness, accuracy };
};
