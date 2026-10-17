import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { isGlyphSiblingGameId, presetForGameId } from '@encore/game-glyph';
import { loadGameModule, type PlayerCatalogEntry } from '../games/registry.js';
import { dailyDifficulty, dailyStatus, type DailyStatus } from '../lib/daily-status.js';
import { enterDelay } from '../lib/enter-delay.js';
import {
  GLYPH_LADDER_IDS,
  glyphLadderStepLabel,
  isGlyphDailyDone,
  pickTodaysRecommended,
} from '../lib/glyph-ladder.js';
import {
  dailyPlayStateKey,
  isCurrentDatedSave,
  loadPlayState,
  utcTodayIso,
  type PersistedPlayState,
} from '../lib/play-state-db.js';
import { LADDER_GREY_KEY } from '../lib/shell-day.js';
import { useProgressEpoch } from '../lib/use-progress-epoch.js';

function KeepOutTape({ label }: { label: string }) {
  const unit = `${label}  ·  `;
  const repeat = unit.repeat(10);
  return (
    <div className="home-game-row__tape" aria-hidden="true">
      <div className="home-game-row__tape-band home-game-row__tape-band--a">
        <div className="home-game-row__tape-track">
          <span className="home-game-row__tape-text">{repeat}</span>
          <span className="home-game-row__tape-text">{repeat}</span>
        </div>
      </div>
      <div className="home-game-row__tape-band home-game-row__tape-band--b">
        <div className="home-game-row__tape-track home-game-row__tape-track--reverse">
          <span className="home-game-row__tape-text">{repeat}</span>
          <span className="home-game-row__tape-text">{repeat}</span>
        </div>
      </div>
    </div>
  );
}

function useGlyphLadderStatuses(): {
  statuses: Partial<Record<string, DailyStatus>>;
  ready: boolean;
} {
  const progressEpoch = useProgressEpoch();
  const [statuses, setStatuses] = useState<Partial<Record<string, DailyStatus>>>({});
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const iso = utcTodayIso();
    void (async () => {
      const next: Partial<Record<string, DailyStatus>> = {};
      await Promise.all(
        GLYPH_LADDER_IDS.map(async (gameId) => {
          try {
            const difficulty = dailyDifficulty(gameId);
            const [mod, saved] = await Promise.all([
              loadGameModule(gameId),
              loadPlayState<PersistedPlayState>(dailyPlayStateKey(gameId, iso, difficulty)),
            ]);
            if (
              !saved?.playState ||
              !isCurrentDatedSave(saved, iso, saved.difficulty || difficulty, {
                requireDate: true,
              })
            ) {
              next[gameId] = 'open';
              return;
            }
            next[gameId] = dailyStatus(gameId, saved.playState, mod);
          } catch {
            next[gameId] = 'open';
          }
        }),
      );
      if (cancelled) return;
      setStatuses(next);
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [progressEpoch]);

  return { statuses, ready };
}

/**
 * Letter-guess home panel: Glyph presets as a density ladder
 * (Glyph > Duo > ... > Octo) with today's recommended step.
 */
export function LetterGuessLadder({
  entries,
  unlocked,
}: {
  entries: readonly PlayerCatalogEntry[];
  unlocked: (entry: PlayerCatalogEntry) => boolean;
}) {
  const { statuses, ready } = useGlyphLadderStatuses();
  const [greyUntilPrev, setGreyUntilPrev] = useState(false);
  useEffect(() => {
    try {
      setGreyUntilPrev(localStorage.getItem(LADDER_GREY_KEY) === '1');
    } catch {
      setGreyUntilPrev(false);
    }
  }, []);
  const byId = new Map(entries.map((e) => [e.id, e]));
  const ladderEntries = GLYPH_LADDER_IDS.map((id) => byId.get(id)).filter(
    (e): e is PlayerCatalogEntry => e != null,
  );
  const siblingEntries = entries.filter((e) => isGlyphSiblingGameId(e.id));
  const recommendedId = ready ? pickTodaysRecommended(statuses) : null;
  const recommendedLabel = recommendedId ? glyphLadderStepLabel(recommendedId) : null;

  return (
    <div className="home-letter-ladder">
      <div className="home-letter-ladder__cue" aria-live="polite">
        {recommendedId && recommendedLabel ? (
          <>
            <span className="home-letter-ladder__cue-kicker">Today's recommended</span>
            <Link
              className="home-letter-ladder__cue-link encore-focus-ring"
              to={`/${recommendedId}`}
            >
              {recommendedLabel}
            </Link>
          </>
        ) : (
          <span className="home-letter-ladder__cue-kicker">Today's recommended</span>
        )}
      </div>
      <label className="home-letter-ladder__grey">
        <input
          type="checkbox"
          checked={greyUntilPrev}
          onChange={(event) => {
            const next = event.target.checked;
            setGreyUntilPrev(next);
            try {
              localStorage.setItem(LADDER_GREY_KEY, next ? '1' : '0');
            } catch {
              /* ignore */
            }
          }}
        />{' '}
        Grey a rung until the previous daily is cleared
      </label>
      <ol className="home-letter-ladder__strip" aria-label="Glyph ladder">
        {ladderEntries.map((entry, stepIndex) => {
          const step = glyphLadderStepLabel(entry.id);
          const isRec = entry.id === recommendedId;
          const done = isGlyphDailyDone(statuses[entry.id]);
          const prev = stepIndex > 0 ? ladderEntries[stepIndex - 1] : undefined;
          const waiting = greyUntilPrev && prev != null && !isGlyphDailyDone(statuses[prev.id]);
          return (
            <li
              key={entry.id}
              className={`home-letter-ladder__step${isRec ? ' home-letter-ladder__step--recommended' : ''}${
                done ? ' home-letter-ladder__step--done' : ''
              }${waiting ? ' home-letter-ladder__step--wait' : ''}`}
            >
              {unlocked(entry) ? (
                <Link
                  className="home-letter-ladder__step-link encore-focus-ring"
                  to={`/${entry.id}`}
                  aria-current={isRec ? 'true' : undefined}
                  aria-label={
                    isRec ? `${step}, today's recommended` : done ? `${step}, cleared today` : step
                  }
                >
                  {step}
                </Link>
              ) : (
                <span className="home-letter-ladder__step-link home-letter-ladder__step-link--locked">
                  {step}
                </span>
              )}
            </li>
          );
        })}
      </ol>
      <ol className="home-letter-grid home-letter-ladder__tiles">
        {ladderEntries.map((entry, index) => (
          <LetterGuessTile
            key={entry.id}
            entry={entry}
            index={index}
            unlocked={unlocked(entry)}
            recommended={entry.id === recommendedId}
            clearedToday={isGlyphDailyDone(statuses[entry.id])}
          />
        ))}
      </ol>
      {siblingEntries.length > 0 ? (
        <ol className="home-letter-grid home-letter-ladder__siblings" aria-label="Glyph siblings">
          {siblingEntries.map((entry, index) => (
            <LetterGuessTile
              key={entry.id}
              entry={entry}
              index={ladderEntries.length + index}
              unlocked={unlocked(entry)}
              recommended={false}
              clearedToday={false}
              sibling
            />
          ))}
        </ol>
      ) : null}
    </div>
  );
}

function LetterGuessTile({
  entry,
  index,
  unlocked,
  recommended,
  clearedToday,
  sibling = false,
}: {
  entry: PlayerCatalogEntry;
  index: number;
  unlocked: boolean;
  recommended: boolean;
  clearedToday: boolean;
  /** Beta siblings (Scaffold, …) - not numbered on the density ladder. */
  sibling?: boolean;
}) {
  const boards = presetForGameId(entry.id)?.boardCount ?? 1;
  const soonLabel = entry.status === 'beta' ? 'BETA' : 'COMING SOON';
  const soonAnnounce = entry.status === 'beta' ? 'Beta' : 'Coming soon';
  const step = sibling
    ? entry.displayName.replace(/^Glyph\s+/i, '') || entry.displayName
    : glyphLadderStepLabel(entry.id);
  const meta = sibling
    ? entry.id === 'glyph-scaffold'
      ? 'Revealed letters - 5 guesses'
      : entry.blurb
    : boards === 1
      ? '1 board'
      : `${boards} boards`;

  let tileLabel: string | undefined;
  if (!unlocked) tileLabel = `${entry.displayName}, ${soonAnnounce}`;
  else if (recommended) tileLabel = `${entry.displayName}, today's recommended`;
  else if (clearedToday) tileLabel = `${entry.displayName}, cleared today`;

  return (
    <li
      className={`home-letter-tile encore-enter--fast${unlocked ? '' : ' home-letter-tile--soon'}${
        recommended ? ' home-letter-tile--recommended' : ''
      }${clearedToday && !recommended ? ' home-letter-tile--cleared' : ''}${
        sibling ? ' home-letter-tile--sibling' : ''
      }`}
      style={enterDelay(index)}
      aria-disabled={unlocked ? undefined : true}
      aria-label={tileLabel}
    >
      {!unlocked ? <KeepOutTape label={soonLabel} /> : null}
      {recommended ? (
        <span className="home-letter-tile__ribbon" aria-hidden="true">
          Today
        </span>
      ) : null}
      {sibling && entry.status === 'beta' && unlocked ? (
        <span className="home-letter-tile__ribbon" aria-hidden="true">
          Beta
        </span>
      ) : null}
      <div className="home-letter-tile__copy">
        <p className="home-letter-tile__step">{sibling ? step : `${index + 1}. ${step}`}</p>
        <h3 className="home-letter-tile__name">{entry.displayName}</h3>
        <p className="home-letter-tile__meta">{meta}</p>
      </div>
      {unlocked ? (
        <div className="home-letter-tile__links">
          <Link className="home-letter-tile__link encore-focus-ring" to={`/${entry.id}`}>
            Daily
          </Link>
          <Link className="home-letter-tile__link encore-focus-ring" to={`/${entry.id}/practice`}>
            Practice
          </Link>
        </div>
      ) : (
        <span className="home-game-row__status home-game-row__status--sr">{soonAnnounce}</span>
      )}
    </li>
  );
}
