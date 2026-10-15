import type { ChallengeInfo } from '@encore/game-summit/challenges';
import { ruleCardsForChallenge, rulesetGlanceTags, type RuleCard } from './rule-cards.js';

export function RulesetGlance({ challenge }: { challenge: ChallengeInfo }) {
  const tags = rulesetGlanceTags(challenge);
  if (tags.length === 0) return null;
  return (
    <ul className="summit-rule-glance" aria-label="Ruleset at a glance">
      {tags.map((tag) => (
        <li key={tag} className="summit-rule-chip">
          {tag}
        </li>
      ))}
    </ul>
  );
}

export function RuleCardList({
  challenge,
  cards,
}: {
  challenge?: ChallengeInfo;
  cards?: readonly RuleCard[];
}) {
  const list = cards ?? (challenge ? ruleCardsForChallenge(challenge) : []);
  if (list.length === 0) return null;
  return (
    <div className="summit-rule-cards" aria-label="Challenge rules">
      {list.map((card) => (
        <article key={card.id} className="summit-rule-card">
          <h3 className="summit-rule-card__title">{card.title}</h3>
          <ul className="summit-rule-card__bullets">
            {card.bullets.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
        </article>
      ))}
    </div>
  );
}
