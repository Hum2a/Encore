import type { ChallengeInfo } from '@encore/game-summit/challenges';
import { nextChallengeDay } from '@encore/game-summit/challenges';

/** Short chips for the hub ruleset glance (H04). */
export function rulesetGlanceTags(challenge: ChallengeInfo): string[] {
  const tags: string[] = [];
  const gen = Number(challenge.ruleset.replace(/^gen/i, ''));
  if (Number.isFinite(gen) && gen > 0) tags.push(`Gen ${gen}`);

  if (challenge.modifiers.includes('inverse')) tags.push('Inverse');
  if (challenge.id.includes('little-cup')) tags.push('Little Cup');
  if (challenge.id.includes('monotype')) tags.push('Monotype');
  if (challenge.id.includes('hail') || weatherKind(challenge) === 'hail') tags.push('Hail');
  if (challenge.id.includes('rain') || weatherKind(challenge) === 'rain') tags.push('Rain');
  if (challenge.modifiers.includes('randomFoe')) tags.push('Random foe');
  if (challenge.strategy === 'draft') tags.push('Draft');
  if (challenge.ruleset === 'gen9') tags.push('World Tour');
  if (challenge.gauntlet?.length) tags.push('Gauntlet');

  return tags;
}

export interface RuleCard {
  id: string;
  title: string;
  bullets: readonly string[];
}

/** Rule cards for hub + pre-battle (C01, C02, C03). Empty when nothing special. */
export function ruleCardsForChallenge(challenge: ChallengeInfo): RuleCard[] {
  const cards: RuleCard[] = [];

  if (challenge.modifiers.includes('inverse') || challenge.id.includes('inverse')) {
    cards.push({
      id: 'inverse',
      title: 'Inverse battle',
      bullets: [
        'The type chart is flipped: resistances become weaknesses and the other way around.',
        'Immunities become 2x weaknesses. Plan coverage as if the chart were upside down.',
        'STAB and move power still work the usual way - only effectiveness is inverted.',
      ],
    });
  }

  if (challenge.id.includes('little-cup')) {
    cards.push({
      id: 'little-cup',
      title: 'Little Cup',
      bullets: [
        'Only first-stage unevolved Pokémon, held at a low level.',
        'Eviolite and baby-friendly sets matter more than raw BST.',
        'Speed control and priority decide many leads.',
      ],
    });
  }

  if (weatherKind(challenge) === 'hail') {
    cards.push({
      id: 'hail',
      title: 'Starting hail',
      bullets: [
        'The battle opens in hail and stays until weather is changed.',
        'Non-Ice Pokémon take residual hail damage each turn.',
        'Blizzard never misses in hail; Ice types shrug the chip off.',
      ],
    });
  }

  if (weatherKind(challenge) === 'rain') {
    cards.push({
      id: 'rain',
      title: 'Starting rain',
      bullets: [
        'The battle opens in rain and stays until weather is changed.',
        'Water moves are boosted; Fire moves are weakened.',
        'Thunder never misses in rain - watch Electric coverage.',
      ],
    });
  }

  if (challenge.id.includes('monotype')) {
    cards.push({
      id: 'monotype',
      title: 'Monotype six',
      bullets: [
        'Your six share one type for this challenge.',
        'Shared weaknesses stack - one super-effective hit can cut through several.',
        'Coverage moves off that type are how you break walls.',
      ],
    });
  }

  if (challenge.ruleset === 'gen9') {
    cards.push({
      id: 'world-tour',
      title: 'World Tour rules',
      bullets: [
        'Gen 9 singles with Encore exhibition teams spanning many generations.',
        'No Mega Evolutions, Z-Moves, Dynamax or Terastallization.',
        'Abilities, items and the modern type chart (including Fairy) are in play.',
      ],
    });
  }

  const quirks = genQuirkCard(challenge.ruleset);
  if (quirks) cards.push(quirks);

  return cards;
}

/** Gen 1-2 quirk callouts when those rulesets are live (C02). */
export function genQuirkCard(ruleset: string): RuleCard | null {
  if (ruleset === 'gen1') {
    return {
      id: 'gen1-quirks',
      title: 'Gen 1 quirks',
      bullets: [
        'No abilities or held items. There is one Special stat, not SpA and SpD.',
        'Critical hits ignore your Attack boosts; freeze and sleep last longer.',
        'Ghost does nothing to Psychic - plan around that old chart quirk.',
      ],
    };
  }
  if (ruleset === 'gen2') {
    return {
      id: 'gen2-quirks',
      title: 'Gen 2 quirks',
      bullets: [
        'Held items arrive, but abilities do not exist yet.',
        'Steel and Dark are new; the special split is still by type, not by move.',
        'Berry and Leftovers timing follow cartridge Gen 2 rules.',
      ],
    };
  }
  return null;
}

/**
 * One-line "legal in this challenge" tooltip for sandbox and draft (C05).
 */
export function challengeLegalityHint(challenge: ChallengeInfo): string {
  const gen = Number(challenge.ruleset.replace(/^gen/i, ''));
  const genLabel = Number.isFinite(gen) && gen > 0 ? `Gen ${gen}` : challenge.ruleset;
  const bits = [`Legal in this challenge: ${genLabel} singles`];
  if (challenge.ruleset === 'gen9') {
    bits.push('no Mega, Z-Moves, Dynamax or Terastallization');
  }
  if (challenge.id.includes('little-cup')) bits.push('Little Cup species only');
  if (challenge.modifiers.includes('inverse')) bits.push('inverse type chart');
  if (weatherKind(challenge) === 'hail') bits.push('starts in hail');
  if (weatherKind(challenge) === 'rain') bits.push('starts in rain');
  if (challenge.id.includes('monotype')) bits.push('shared monotype six');
  return `${bits.join(' - ')}.`;
}

/** Sandbox / free-battle legality when only a ruleset id is known. */
export function rulesetLegalityHint(ruleset: string, extra: readonly string[] = []): string {
  const gen = Number(ruleset.replace(/^gen/i, ''));
  const genLabel = Number.isFinite(gen) && gen > 0 ? `Gen ${gen}` : ruleset;
  const bits = [`Legal in this challenge: ${genLabel} singles`, ...extra];
  if (ruleset === 'gen9') bits.push('no Mega, Z-Moves, Dynamax or Terastallization');
  return `${bits.join(' - ')}.`;
}

/** Next official days on or after `from` (skips `from` itself when it is official). */
export function upcomingChallengeDays(
  challengeId: string,
  from: string,
  count = 3,
): string[] {
  const out: string[] = [];
  let cursor = from;
  while (out.length < count) {
    const next = nextChallengeDay(challengeId, cursor);
    if (!next) break;
    if (next === cursor) {
      cursor = addUtcDays(cursor, 1);
      continue;
    }
    out.push(next);
    cursor = addUtcDays(next, 1);
  }
  return out;
}

function weatherKind(challenge: ChallengeInfo): 'hail' | 'rain' | null {
  if (challenge.id.includes('hail')) return 'hail';
  if (challenge.id.includes('rain')) return 'rain';
  // Manifest only stores the modifier kind, not the weather id.
  if (challenge.modifiers.includes('startingWeather')) {
    if (challenge.id.includes('wallace')) return 'rain';
  }
  return null;
}

function addUtcDays(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}
