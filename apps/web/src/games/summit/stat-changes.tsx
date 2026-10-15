import { statStageMultiplier } from '@encore/game-summit';
import type { BattlerView } from '@encore/battle-engine';

const STATS = [
  ['atk', 'Attack'],
  ['def', 'Defence'],
  ['spa', 'Sp. Attack'],
  ['spd', 'Sp. Defence'],
  ['spe', 'Speed'],
  ['accuracy', 'Accuracy'],
  ['evasion', 'Evasion'],
] as const;

export function StatChanges({
  mon,
  label,
  generation = 3,
  open,
  onToggle,
}: {
  mon: BattlerView;
  label: string;
  generation?: number;
  open?: boolean;
  onToggle?: (open: boolean) => void;
}) {
  const changes = STATS.filter(([stat]) => (mon.boosts[stat] ?? 0) !== 0);
  return (
    <details
      className="summit-collapse summit-stat-changes"
      open={open ?? true}
      onToggle={(event) => onToggle?.(event.currentTarget.open)}
    >
      <summary className="encore-focus-ring">
        {label}: {changes.length ? 'stat changes' : 'no stat changes'}
      </summary>
      {changes.length ? (
        <ul aria-label={`${label} stat changes`}>
          {changes.map(([stat, name]) => {
            const stage = mon.boosts[stat]!;
            const multiplier = statStageMultiplier(stat, stage, generation);
            return (
              <li
                key={stat}
                className={stage > 0 ? 'summit-stat-changes__up' : 'summit-stat-changes__down'}
              >
                {name} {stage > 0 ? '+' : ''}
                {stage} ({Number(multiplier.toFixed(2))}x)
              </li>
            );
          })}
        </ul>
      ) : (
        <p>All stat stages are neutral.</p>
      )}
    </details>
  );
}
