import type { MoveView } from '@encore/battle-engine';
import { forecastEstimateLabel } from '../qol-wave.js';
import { effectivenessLabel } from './labels.js';
import { CategoryBadge, TypeBadge } from './type-badge.js';

export interface MoveInfoProps {
  move: MoveView | null;
  /** Multiplier against the current foe (abilities included), or null when unknown. */
  effectiveness: number | null;
  /** Expected damage as % of the foe's HP (pref-gated; computed by the worker). */
  damageRange?: { min: number; max: number } | null;
  description?: string | null;
}

function effectClass(multiplier: number): string {
  if (multiplier === 0) return 'none';
  if (multiplier < 1) return 'weak';
  return multiplier > 1 ? 'super' : 'normal';
}

export function MoveInfo({ move, effectiveness, damageRange, description }: MoveInfoProps) {
  if (!move) return <div className="summit-moveinfo" id="summit-move-info" />;
  const damaging = move.category !== 'Status';
  return (
    <div className="summit-moveinfo" id="summit-move-info">
      <div className="summit-moveinfo__row">
        <TypeBadge type={move.type} />
        <CategoryBadge category={move.category} />
      </div>
      <dl className="summit-moveinfo__stats">
        <div>
          <dt>Power</dt>
          <dd>{damaging && move.power > 0 ? move.power : '-'}</dd>
        </div>
        <div>
          <dt>Accuracy</dt>
          <dd>{move.accuracy === true ? 'Never misses' : `${move.accuracy}%`}</dd>
        </div>
        <div>
          <dt>PP</dt>
          <dd>
            {move.pp}/{move.maxpp}
          </dd>
        </div>
      </dl>
      {damaging && effectiveness !== null ? (
        <p
          className={`summit-moveinfo__effect summit-moveinfo__effect--${effectClass(effectiveness)} summit-a11y-eff summit-a11y-eff--${effectClass(effectiveness)}`}
        >
          <span className="summit-a11y-eff__mark" aria-hidden="true" />
          {effectivenessLabel(effectiveness)}
          {damageRange && effectiveness > 0
            ? `. Estimate: ${forecastEstimateLabel(damageRange.min, damageRange.max)} of its HP, not a promise`
            : ''}
        </p>
      ) : null}
      {description ? <p className="summit-moveinfo__desc">{description}</p> : null}
    </div>
  );
}
