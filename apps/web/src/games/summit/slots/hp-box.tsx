import { hpBand, hpPercent } from '../battle-view.js';
import { hpReadout } from '../qol-wave.js';

export interface HpBoxProps {
  /** Display name (already "Red's X" style is not used here; the box sits on its side). */
  name: string;
  level: number;
  hp: number;
  maxhp: number;
  status: string;
  /** Player boxes show exact HP; the trainer's show a percentage. */
  exact: boolean;
  /** Extra numeric percent on the exact readout. Off unless the pref is on (SU10). */
  numericPercent?: boolean;
  side: 'p' | 'r';
}

const STATUS_LABEL: Record<string, string> = {
  par: 'PAR',
  slp: 'SLP',
  frz: 'FRZ',
  brn: 'BRN',
  psn: 'PSN',
  tox: 'TOX',
};
const STATUS_TEXT: Record<string, string> = {
  par: 'paralysed',
  slp: 'asleep',
  frz: 'frozen',
  brn: 'burned',
  psn: 'poisoned',
  tox: 'badly poisoned',
};

export function HpBox({ name, level, hp, maxhp, status, exact, numericPercent, side }: HpBoxProps) {
  const band = hpBand(hp, maxhp);
  const share = maxhp > 0 ? Math.max(0, Math.min(1, hp / maxhp)) : 0;
  const percent = hpPercent(hp, maxhp);
  const readout = hpReadout(hp, maxhp, exact, numericPercent === true, percent);
  return (
    <div className={`summit-hpbox summit-hpbox--${side}`}>
      <div className="summit-hpbox__row">
        <span className="summit-hpbox__name">{name}</span>
        <span className="summit-hpbox__level">Lv{level}</span>
      </div>
      <div className="summit-hpbox__row">
        {status && STATUS_LABEL[status] ? (
          <span className={`summit-status summit-status--${status}`} title={STATUS_TEXT[status]}>
            {STATUS_LABEL[status]}
          </span>
        ) : null}
        <span
          className="summit-hpbar"
          role="meter"
          aria-label={`${name} HP`}
          aria-valuemin={0}
          aria-valuemax={maxhp}
          aria-valuenow={hp}
          aria-valuetext={`${readout}${status && STATUS_TEXT[status] ? `, ${STATUS_TEXT[status]}` : ''}`}
        >
          <span
            className={`summit-hpbar__fill summit-hpbar__fill--${band}`}
            style={{ transform: `scaleX(${share})` }}
          />
        </span>
      </div>
      <div className="summit-hpbox__readout">{readout}</div>
    </div>
  );
}
