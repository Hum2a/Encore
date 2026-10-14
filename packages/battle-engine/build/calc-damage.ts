/** Spike only: deliberately absent from the runtime/worker import graph. */
import {
  calculate,
  Pokemon as CalcPokemon,
  Move,
  Field,
  type GenerationNum,
  type State,
} from '@smogon/calc';
import type { Pokemon } from '@pkmn/sim';
import type { DamageSource } from '../src/ai/damage.js';
const weatherNames = {
  sunnyday: 'Sun',
  raindance: 'Rain',
  sandstorm: 'Sand',
  hail: 'Hail',
  snow: 'Snow',
  desolateland: 'Harsh Sunshine',
  primordialsea: 'Heavy Rain',
  deltastream: 'Strong Winds',
} as const;
export const calcDamage: DamageSource = ({ battle, attacker, defender, move: id }) => {
  const gen = battle.gen as GenerationNum;
  const pokemon = (p: Pokemon) =>
    new CalcPokemon(gen, p.species.name, {
      level: p.level,
      nature: p.set.nature,
      evs: p.set.evs,
      ivs: p.set.ivs,
      ability: battle.dex.abilities.get(p.ability).name,
      abilityOn: !!p.volatiles.flashfire,
      item: battle.dex.items.get(p.item).name,
      curHP: p.hp,
      boosts: p.boosts,
      status: p.status as State.Pokemon['status'],
    });
  const dexMove = battle.dex.moves.get(id);
  const weather = weatherNames[battle.field.weather as keyof typeof weatherNames];
  const field = new Field({
    gameType: 'Singles',
    ...(weather ? { weather } : {}),
    attackerSide: {
      isReflect: !!attacker.side.sideConditions.reflect,
      isLightScreen: !!attacker.side.sideConditions.lightscreen,
    },
    defenderSide: {
      isReflect: !!defender.side.sideConditions.reflect,
      isLightScreen: !!defender.side.sideConditions.lightscreen,
    },
  });
  const range = calculate(
    gen,
    pokemon(attacker),
    pokemon(defender),
    new Move(gen, dexMove.name),
    field,
  ).range();
  return {
    min: range[0],
    max: range[1],
    accuracy: dexMove.accuracy === true ? 100 : dexMove.accuracy,
    effectiveness:
      range[1] === 0 ? 0 : Math.pow(2, battle.dex.getEffectiveness(dexMove.type, defender)),
  };
};
