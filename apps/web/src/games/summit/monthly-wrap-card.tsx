import { useState } from 'react';
import { monthLabel, monthlyWrapText, type MonthlyWrap } from './monthly-wrap.js';

/**
 * Monthly Summit wrap card (D05): the player's month from local stats only.
 * Share uses the Web Share API where available and falls back to copying the
 * same plain text; nothing is sent anywhere by Encore itself.
 */
export function MonthlyWrapCard({ wrap }: { wrap: MonthlyWrap }) {
  const [shared, setShared] = useState<'shared' | 'copied' | 'failed' | null>(null);
  const text = monthlyWrapText(wrap);

  async function share() {
    try {
      if (typeof navigator !== 'undefined' && 'share' in navigator) {
        await navigator.share({ title: `Summit wrap - ${monthLabel(wrap.month)}`, text });
        setShared('shared');
        return;
      }
      throw new Error('no web share');
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      try {
        await navigator.clipboard.writeText(text);
        setShared('copied');
      } catch {
        setShared('failed');
      }
    }
  }

  return (
    <section className="summit-wrap" aria-labelledby="summit-wrap-title">
      <div className="summit-wrap__head">
        <h3 className="summit-wrap__title" id="summit-wrap-title">
          Your {monthLabel(wrap.month)} wrap
        </h3>
        <button
          type="button"
          className="summit-button summit-button--quiet encore-focus-ring"
          onClick={() => void share()}
        >
          Share wrap
        </button>
      </div>
      {wrap.battles === 0 ? (
        <p className="summit-wrap__empty">
          No finished Summit battles this month yet. Finish one and your wrap starts here - it is
          worked out on this device from your own battles.
        </p>
      ) : (
        <dl className="summit-today__tiles summit-wrap__tiles">
          <div>
            <dt>Wins - losses{wrap.draws ? ' - draws' : ''}</dt>
            <dd>
              {wrap.wins} - {wrap.losses}
              {wrap.draws ? ` - ${wrap.draws}` : ''}
            </dd>
          </div>
          <div>
            <dt>Win rate</dt>
            <dd>{wrap.winRate}%</dd>
          </div>
          <div>
            <dt>Days played</dt>
            <dd>{wrap.daysPlayed}</dd>
          </div>
          <div>
            <dt>Best winning streak</dt>
            <dd>
              {wrap.bestWinStreak} day{wrap.bestWinStreak === 1 ? '' : 's'}
            </dd>
          </div>
          <div>
            <dt>Turns battled</dt>
            <dd>{wrap.totalTurns}</dd>
          </div>
          <div>
            <dt>Coach asked</dt>
            <dd>
              {wrap.coached} time{wrap.coached === 1 ? '' : 's'}
            </dd>
          </div>
        </dl>
      )}
      <p className="summit-wrap__status" role="status">
        {shared === 'shared'
          ? 'Shared.'
          : shared === 'copied'
            ? 'Wrap copied - paste it anywhere.'
            : shared === 'failed'
              ? `Copy this: ${text}`
              : ''}
      </p>
    </section>
  );
}
