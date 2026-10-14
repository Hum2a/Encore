import { SUMMIT_CREDITS, SUMMIT_NOT_AFFILIATED } from '@encore/game-summit';

/** Summit's "not affiliated" notice plus engine and sprite credits (ADR 0003 addendum). */
export function SummitCredits({ headingLevel = 2 }: { headingLevel?: 2 | 3 }) {
  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  return (
    <section className="summit-credits" aria-labelledby="summit-credits-title">
      <Heading id="summit-credits-title" className="summit-credits__title">
        Summit notices and credits
      </Heading>
      <p>{SUMMIT_NOT_AFFILIATED}</p>
      <ul className="summit-credits__list">
        {SUMMIT_CREDITS.map((credit) => (
          <li key={credit.name}>
            <a href={credit.url} className="encore-focus-ring" rel="noreferrer" target="_blank">
              {credit.name}
            </a>{' '}
            - {credit.role}. {credit.notice} ({credit.license})
          </li>
        ))}
      </ul>
    </section>
  );
}
