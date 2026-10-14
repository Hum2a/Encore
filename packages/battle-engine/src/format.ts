import type { Modifier, RulesetId, Weather } from './types.js';
const RULES = {
  itemClause: 'Item Clause = 1',
  sleepClause: 'Sleep Clause Mod',
  speciesClause: 'Species Clause',
  inverse: 'Inverse Mod',
} as const;
export function buildFormat(ruleset: RulesetId, modifiers: readonly Modifier[] = []): string {
  if (!/^gen[1-9]$/.test(ruleset)) throw new Error(`Unsupported ruleset: ${ruleset}`);
  const rules: string[] = [];
  const seen = new Set<string>();
  for (const modifier of modifiers) {
    if (seen.has(modifier.kind)) throw new Error(`Duplicate modifier: ${modifier.kind}`);
    seen.add(modifier.kind);
    if (modifier.kind === 'levelOverride') {
      if (!Number.isInteger(modifier.level) || modifier.level < 1 || modifier.level > 100)
        throw new Error('Level must be 1-100');
      rules.push(`Adjust Level = ${modifier.level}`);
    } else if (modifier.kind === 'startingWeather') {
      if (!['sunnyday', 'raindance', 'sandstorm', 'hail', 'snow'].includes(modifier.weather))
        throw new Error('Unknown weather');
    } else if (Object.hasOwn(RULES, modifier.kind)) {
      rules.push(RULES[modifier.kind]);
    } else {
      throw new Error(`Unknown modifier: ${String((modifier as { kind: string }).kind)}`);
    }
  }
  return `${ruleset}customgame${rules.length ? `@@@${rules.join(',')}` : ''}`;
}
export function runtimeOptions(modifiers: readonly Modifier[]): { startingWeather?: Weather } {
  // Validate all modifiers even when only runtime options are requested.
  buildFormat('gen3', modifiers);
  const weather = modifiers.find((m) => m.kind === 'startingWeather');
  return weather?.kind === 'startingWeather' ? { startingWeather: weather.weather } : {};
}
