import type { ScoreBreakdown } from '@encore/game-summit';

const BREAKDOWN_LABELS: Array<[keyof ScoreBreakdown, string]> = [
  ['win', 'Win'],
  ['left', 'Pokémon left'],
  ['hp', 'Team HP'],
  ['pace', 'Pace'],
  ['kos', 'Knockouts'],
  ['coach', 'Coach'],
];

/** The non-zero parts of a Battle Score (section 10.1). */
export function ScoreBreakdownList({ breakdown }: { breakdown: ScoreBreakdown }) {
  return (
    <dl className="summit-breakdown">
      {BREAKDOWN_LABELS.filter(([key]) => breakdown[key] !== 0).map(([key, label]) => (
        <div key={key}>
          <dt>{label}</dt>
          <dd>{breakdown[key] > 0 ? `+${breakdown[key]}` : breakdown[key]}</dd>
        </div>
      ))}
    </dl>
  );
}
