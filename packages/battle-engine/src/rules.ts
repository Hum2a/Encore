import { Dex, toID } from '@pkmn/sim';

/** The pinned extraction has no inverse rule; install this deterministic adapter rule. */
export function installAdapterRules(generation: string): void {
  const rule: NonNullable<(typeof Dex.data.Rulesets)[string]> = {
    name: 'Inverse Mod',
    effectType: 'Rule',
    onBegin() {
      this.add('rule', 'Inverse Mod: Type weaknesses and resistances are reversed');
    },
    onNegateImmunity() {
      return false;
    },
    onEffectiveness(typeMod, _target, type, move) {
      if (move.type === '???' || move.category === 'Status') return typeMod;
      if (!this.dex.getImmunity(move.type, type)) return 1;
      return -typeMod;
    },
  };
  const id = toID('inversemod');
  Dex.data.Rulesets[id] ??= rule;
  // Also support a generation whose data was loaded by other Node tooling already.
  Dex.mod(generation).data.Rulesets[id] ??= rule;
}
