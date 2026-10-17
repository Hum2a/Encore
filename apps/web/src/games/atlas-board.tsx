import {
  continentForScope,
  getCountry,
  hasCountry,
  nextHint,
  resolveCountryQuery,
  type AtlasMove,
  type AtlasPlayState,
  type AtlasPuzzle,
  type GuessFeedback,
} from '@encore/game-atlas';
import { usePointerInput } from '@encore/ui-kit';
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
} from 'react';
import { AtlasGlobe } from './atlas-globe.js';
import {
  ATLAS_CONTINENTS,
  atlasCompassShareText,
  closestMiss,
  coachDismissed,
  compassMarks,
  dismissCoach,
  distanceBand,
  filterCountrySuggestions,
  heatFill,
  heatStep,
  isAtlasPracticePath,
  rememberWeekSolved,
  useAtlasPrefs,
  useWeekSolved,
  type CompassPoint,
} from './atlas-prefs.js';
import './atlas-board.css';

interface AtlasBoardProps {
  puzzle: AtlasPuzzle;
  playState: AtlasPlayState;
  onMove: (move: AtlasMove) => boolean | void;
  solved: boolean;
  assistive?: boolean;
  revealSolution?: boolean;
  gameId?: string;
}

const COMPASS_ANGLE: Record<CompassPoint, number> = {
  N: -90,
  NE: -45,
  E: 0,
  SE: 45,
  S: 90,
  SW: 135,
  W: 180,
  NW: -135,
};

export function AtlasBoard({
  puzzle,
  playState,
  onMove,
  assistive,
  revealSolution,
  gameId = 'atlas',
}: AtlasBoardProps) {
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const { prefs } = useAtlasPrefs();
  const weekSolved = useWeekSolved(gameId);
  const scopeContinent = continentForScope(puzzle.scope);
  const [query, setQuery] = useState('');
  const [continent, setContinent] = useState<string | null>(null);
  const [active, setActive] = useState(-1);
  const [message, setMessage] = useState('');
  const [confirmGiveUp, setConfirmGiveUp] = useState(false);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [coachOn, setCoachOn] = useState(() => !coachDismissed());
  const [shareNames, setShareNames] = useState(false);
  const practice = isAtlasPracticePath(
    typeof window === 'undefined' ? '' : window.location.pathname,
  );

  const guessedIds = useMemo(
    () => new Set(playState.guesses.map((g) => g.countryId)),
    [playState.guesses],
  );
  const suggestionExclude = useMemo(() => {
    const ids = new Set(guessedIds);
    if (practice && prefs.excludeWeekSolved) {
      for (const countryId of weekSolved) ids.add(countryId);
    }
    return ids;
  }, [guessedIds, practice, prefs.excludeWeekSolved, weekSolved]);
  const suggestions = useMemo(
    () => filterCountrySuggestions(query, scopeContinent ?? continent, suggestionExclude),
    [query, continent, scopeContinent, suggestionExclude],
  );

  const playing = playState.status === 'playing';
  const sortedGuesses = useMemo(
    () =>
      [...playState.guesses].sort((a, b) => {
        if (a.correct !== b.correct) return a.correct ? -1 : 1;
        return a.distanceKm - b.distanceKm;
      }),
    [playState.guesses],
  );
  const miss = useMemo(() => closestMiss(playState.guesses), [playState.guesses]);

  useEffect(() => {
    if (playState.gaveUp) {
      setFocusId(puzzle.targetId);
      return;
    }
    const last = playState.guesses[playState.guesses.length - 1];
    if (last) setFocusId(last.countryId);
  }, [playState.guesses, playState.gaveUp, puzzle.targetId]);

  useEffect(() => {
    if (playState.status !== 'won' || !practice) return;
    rememberWeekSolved(puzzle.targetId, new Date(), gameId);
  }, [gameId, playState.status, practice, puzzle.targetId]);

  useEffect(() => {
    if (active < 0) return;
    document.getElementById(`${id}-opt-${active}`)?.scrollIntoView({ block: 'nearest' });
  }, [active, id, suggestions]);

  const submit = (countryId: string) => {
    if (!playing) return;
    const result = onMove({ type: 'guess', countryId });
    if (result === false) {
      const outside = scopeContinent && hasCountry(countryId) && !guessedIds.has(countryId);
      setMessage(
        guessedIds.has(countryId)
          ? 'Already guessed.'
          : outside
            ? `That country is outside ${scopeContinent}.`
            : 'Unknown country.',
      );
      return;
    }
    setQuery('');
    setActive(-1);
    setMessage('');
    input.current?.focus();
  };

  const trySubmitQuery = () => {
    const picked = active >= 0 ? suggestions[active] : undefined;
    const resolved = picked ?? resolveCountryQuery(query) ?? suggestions[0];
    if (!resolved) {
      setMessage('Pick a country from the list.');
      return;
    }
    submit(resolved.id);
  };

  function action(value: string) {
    if (value === 'guess') trySubmitQuery();
    else if (value === 'hint') onMove({ type: 'hint' });
    else if (value === 'give-up') setConfirmGiveUp(true);
    else if (value === 'confirm-give-up') {
      onMove({ type: 'give-up' });
      setConfirmGiveUp(false);
    } else if (value === 'cancel-give-up') setConfirmGiveUp(false);
    else if (value === 'dismiss-coach') {
      dismissCoach();
      setCoachOn(false);
    } else if (value === 'share-names') setShareNames((on) => !on);
    else if (value === 'share-copy') {
      const text = atlasCompassShareText(playState.guesses, puzzle.targetId, shareNames);
      void navigator.clipboard?.writeText(text).then(
        () => setMessage('Share copied.'),
        () => setMessage('Could not copy the share text.'),
      );
    } else if (value === 'continent:') {
      setContinent(null);
      setActive(-1);
    } else if (value.startsWith('continent:')) {
      const name = value.slice('continent:'.length);
      setContinent((current) => (current === name ? null : name));
      setActive(-1);
    } else if (value.startsWith('suggest:')) submit(value.slice('suggest:'.length));
    else if (value.startsWith('focus:')) setFocusId(value.slice('focus:'.length));
  }

  const { pointerHandlers } = usePointerInput({
    getCellRects: () => {
      if (!root.current) return [];
      const bounds = root.current.getBoundingClientRect();
      return Array.from(
        root.current.querySelectorAll<HTMLButtonElement>('[data-atlas-action]'),
      ).map((button, row) => {
        const rect = button.getBoundingClientRect();
        return {
          row,
          col: 0,
          x: rect.left - bounds.left,
          y: rect.top - bounds.top,
          width: rect.width,
          height: rect.height,
          size: Math.min(rect.width, rect.height),
        };
      });
    },
    snapTolerance: 0,
    onCellRelease: (cell, path, event) => {
      if (event.type === 'pointercancel' || path[0]?.row !== cell.row) return;
      const button =
        root.current?.querySelectorAll<HTMLButtonElement>('[data-atlas-action]')[cell.row];
      if (button && !button.disabled) action(button.dataset.atlasAction!);
    },
  });

  const buttonProps = (value: string) => ({
    'data-atlas-action': value,
    onClick: (event: ReactMouseEvent<HTMLButtonElement>) => {
      if (event.detail === 0) action(value);
    },
  });

  const hintAvailable = Boolean(nextHint(playState));
  const answerName =
    playState.status !== 'playing' || revealSolution ? getCountry(puzzle.targetId).name : null;
  const outlineId = playState.gaveUp || revealSolution ? puzzle.targetId : null;

  return (
    <div
      ref={root}
      {...pointerHandlers}
      className={`atlas-board${assistive ? ' atlas-board--assistive' : ''}${prefs.colourBlind ? ' atlas-board--cb' : ''}`}
    >
      <header className="atlas-intro">
        <div>
          <p className="atlas-eyebrow">Mystery country</p>
          <h2>Spin the globe. Chase the heat.</h2>
          <p>
            {scopeContinent
              ? `Guess a country in ${scopeContinent}. Hotter colours mean you are closer.`
              : 'Guess any country. Hotter colours mean you are closer.'}
          </p>
        </div>
        <div className="atlas-budget" aria-live="polite">
          <strong>{playState.guesses.length}</strong>
          <span>guesses</span>
        </div>
      </header>

      {coachOn ? (
        <section className="atlas-coach" aria-label="Heat lesson">
          <p className="atlas-eyebrow">First look</p>
          <p>One nearby guess and one far guess. Hotter means closer.</p>
          <ul className="atlas-coach__samples">
            <li>
              <span
                className="atlas-history__swatch"
                style={{ background: heatFill(0.92, prefs.colourBlind) }}
              />
              Nearby
            </li>
            <li>
              <span
                className="atlas-history__swatch"
                style={{ background: heatFill(0.05, prefs.colourBlind) }}
              />
              Far
            </li>
          </ul>
          <button
            type="button"
            className="atlas-button atlas-button--primary encore-focus-ring"
            {...buttonProps('dismiss-coach')}
          >
            Got it
          </button>
        </section>
      ) : null}

      <div className="atlas-grid">
        <aside className="atlas-controls" aria-label="Guesses and clues">
          {playing ? (
            <div className="atlas-search">
              <label htmlFor={`${id}-search`}>Country</label>
              {scopeContinent ? null : (
                <div className="atlas-chips" role="group" aria-label="Continent">
                  <button
                    type="button"
                    className="atlas-chip encore-focus-ring"
                    aria-pressed={continent === null}
                    {...buttonProps('continent:')}
                  >
                    All
                  </button>
                  {ATLAS_CONTINENTS.map((name) => (
                    <button
                      key={name}
                      type="button"
                      className="atlas-chip encore-focus-ring"
                      aria-pressed={continent === name}
                      {...buttonProps(`continent:${name}`)}
                    >
                      {name}
                    </button>
                  ))}
                </div>
              )}
              <div className="atlas-search-row">
                <input
                  ref={input}
                  id={`${id}-search`}
                  className="encore-focus-ring"
                  type="text"
                  autoComplete="off"
                  spellCheck={false}
                  role="combobox"
                  aria-expanded={suggestions.length > 0}
                  aria-controls={`${id}-suggestions`}
                  aria-autocomplete="list"
                  aria-activedescendant={active >= 0 ? `${id}-opt-${active}` : undefined}
                  value={query}
                  disabled={!playing}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setActive(-1);
                    setMessage('');
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowDown') {
                      e.preventDefault();
                      setActive((i) => Math.min(i + 1, suggestions.length - 1));
                    } else if (e.key === 'ArrowUp') {
                      e.preventDefault();
                      setActive((i) => Math.max(i - 1, -1));
                    } else if (e.key === 'Enter') {
                      e.preventDefault();
                      trySubmitQuery();
                    } else if (e.key === 'Escape') {
                      setQuery('');
                      setActive(-1);
                    }
                  }}
                />
                <button
                  type="button"
                  className="atlas-button atlas-button--primary encore-focus-ring"
                  {...buttonProps('guess')}
                  disabled={!playing || !query.trim()}
                  onClick={trySubmitQuery}
                >
                  Guess
                </button>
              </div>
              {practice && prefs.excludeWeekSolved ? (
                <p className="atlas-search-note">
                  Suggestions skip countries you solved this week.
                </p>
              ) : null}
              {suggestions.length > 0 ? (
                <ul id={`${id}-suggestions`} className="atlas-suggestions" role="listbox">
                  {suggestions.map((country, index) => (
                    <li key={country.id} role="presentation">
                      <button
                        type="button"
                        id={`${id}-opt-${index}`}
                        role="option"
                        aria-selected={index === active}
                        {...buttonProps(`suggest:${country.id}`)}
                        onClick={() => submit(country.id)}
                      >
                        {country.name}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : (
            <div className="atlas-answer" role="status">
              <p className="atlas-eyebrow">{playState.status === 'won' ? 'Found' : 'Revealed'}</p>
              <strong>{answerName}</strong>
              {playState.gaveUp ? <p>The answer is outlined on the globe.</p> : null}
              <p>
                {playState.status === 'won'
                  ? `${playState.guesses.length} guess${playState.guesses.length === 1 ? '' : 'es'}`
                  : 'Gave up'}
              </p>
            </div>
          )}

          {!playing ? (
            <AtlasResult
              guesses={playState.guesses}
              miss={miss}
              distanceWords={prefs.distanceWords}
            />
          ) : null}

          {playState.hints.length > 0 ? (
            <div className="atlas-clue" role="status">
              <span>Continent</span>
              <strong>{playState.hints[0]}</strong>
            </div>
          ) : null}

          <div className="atlas-history" aria-label="Guesses by distance">
            <div className="atlas-history__header">
              <span>Guesses</span>
              <span>{playState.guesses.length}</span>
            </div>
            <ul className="atlas-history__list">
              {sortedGuesses.map((guess, index) => {
                const country = getCountry(guess.countryId);
                const step = heatStep(guess.proximity01);
                const closest = !playing && miss?.countryId === guess.countryId;
                return (
                  <li key={guess.countryId}>
                    <button
                      type="button"
                      className={`atlas-history__btn encore-focus-ring${closest ? ' atlas-history__btn--closest' : ''}`}
                      {...buttonProps(`focus:${guess.countryId}`)}
                      onClick={() => setFocusId(guess.countryId)}
                    >
                      <span
                        className="atlas-history__swatch"
                        style={{
                          background: heatFill(guess.proximity01, prefs.colourBlind, guess.correct),
                        }}
                      >
                        {prefs.colourBlind ? step : null}
                      </span>
                      <span className="atlas-history__name">
                        #{index + 1} {country.name}
                        {closest ? <span className="atlas-history__tag">Closest miss</span> : null}
                      </span>
                      <span className="atlas-history__dist">
                        {guess.correct ? 'Found' : `${guess.distanceKm.toLocaleString()} km`}
                        {prefs.distanceWords && !guess.correct ? (
                          <span className="atlas-history__band">
                            {distanceBand(guess.distanceKm)}
                          </span>
                        ) : null}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          {!playing ? (
            <AtlasShare
              guesses={playState.guesses}
              targetId={puzzle.targetId}
              showNames={shareNames}
              buttonProps={buttonProps}
            />
          ) : null}

          {message ? (
            <p className="atlas-message" role="status">
              {message}
            </p>
          ) : null}

          {playing ? (
            <div className="atlas-actions">
              {scopeContinent ? null : (
                <button
                  type="button"
                  className="atlas-button encore-focus-ring"
                  {...buttonProps('hint')}
                  disabled={!hintAvailable}
                  onClick={() => onMove({ type: 'hint' })}
                >
                  Hint
                </button>
              )}
              {confirmGiveUp ? (
                <>
                  <button
                    type="button"
                    className="atlas-button encore-focus-ring"
                    {...buttonProps('confirm-give-up')}
                    onClick={() => {
                      onMove({ type: 'give-up' });
                      setConfirmGiveUp(false);
                    }}
                  >
                    Confirm give up
                  </button>
                  <button
                    type="button"
                    className="atlas-button encore-focus-ring"
                    {...buttonProps('cancel-give-up')}
                    onClick={() => setConfirmGiveUp(false)}
                  >
                    Cancel
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="atlas-button encore-focus-ring"
                  {...buttonProps('give-up')}
                  onClick={() => setConfirmGiveUp(true)}
                >
                  Give up
                </button>
              )}
            </div>
          ) : null}
        </aside>

        <section
          className="atlas-diagram"
          aria-label={scopeContinent ? `${scopeContinent} globe` : 'World globe'}
        >
          <AtlasGlobe
            guesses={playState.guesses}
            colourBlind={prefs.colourBlind}
            focusId={focusId}
            outlineId={outlineId}
            disabled={!playing}
            scopeContinent={scopeContinent}
          />
          <HeatLegend colourBlind={prefs.colourBlind} />
          <p className="atlas-globe-help">
            Drag to rotate. Scroll to zoom. Click a guess to centre it.
          </p>
        </section>
      </div>

      <p className="atlas-source">
        Map data from Natural Earth (public domain). Distances are shortest land-border approaches
        in kilometres.
      </p>
    </div>
  );
}

function HeatLegend({ colourBlind }: { colourBlind: boolean }) {
  if (colourBlind) {
    return (
      <div className="atlas-legend" aria-label="Heat scale">
        <ol className="atlas-legend__steps">
          {([1, 2, 3, 4, 5] as const).map((step) => (
            <li key={step}>
              <span
                className="atlas-history__swatch"
                style={{ background: heatFill((step - 1) / 4, true) }}
              >
                {step}
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
        <p>Hotter means closer. 1 is far, 5 is close.</p>
      </div>
    );
  }
  return (
    <div className="atlas-legend" aria-label="Heat scale">
      <div className="atlas-legend__bar" />
      <div className="atlas-legend__ends">
        <span>Far</span>
        <span>Close</span>
      </div>
      <p>Hotter means closer.</p>
    </div>
  );
}

function AtlasResult({
  guesses,
  miss,
  distanceWords,
}: {
  guesses: readonly GuessFeedback[];
  miss: GuessFeedback | null;
  distanceWords: boolean;
}) {
  const count = guesses.length;
  return (
    <section className="atlas-result" aria-label="Result">
      <p>
        {count} guess{count === 1 ? '' : 'es'}
      </p>
      {miss ? (
        <p>
          Closest miss: {getCountry(miss.countryId).name}, {miss.distanceKm.toLocaleString()} km
          {distanceWords ? ` (${distanceBand(miss.distanceKm)})` : ''}
        </p>
      ) : (
        <p>Closest miss: none</p>
      )}
    </section>
  );
}

function AtlasShare({
  guesses,
  targetId,
  showNames,
  buttonProps,
}: {
  guesses: readonly GuessFeedback[];
  targetId: string;
  showNames: boolean;
  buttonProps: (value: string) => {
    'data-atlas-action': string;
    onClick: (event: ReactMouseEvent<HTMLButtonElement>) => void;
  };
}) {
  const marks = compassMarks(guesses, targetId).filter((mark) => !mark.correct);
  const grouped = new Map<CompassPoint, typeof marks>();
  for (const mark of marks) {
    const list = grouped.get(mark.point) ?? [];
    list.push(mark);
    grouped.set(mark.point, list);
  }
  const size = 168;
  const center = size / 2;
  return (
    <section className="atlas-share" aria-label="Share">
      <div className="atlas-history__header">
        <span>Share</span>
      </div>
      <svg
        className="atlas-rose"
        viewBox={`0 0 ${size} ${size}`}
        role="img"
        aria-label="Compass rose of guess bearings"
      >
        <circle cx={center} cy={center} r={62} className="atlas-rose__ring" />
        {(Object.keys(COMPASS_ANGLE) as CompassPoint[]).map((point) => {
          const rad = (COMPASS_ANGLE[point] * Math.PI) / 180;
          const lx = center + Math.cos(rad) * 74;
          const ly = center + Math.sin(rad) * 74;
          return (
            <text
              key={point}
              x={lx}
              y={ly}
              className="atlas-rose__label"
              textAnchor="middle"
              dominantBaseline="middle"
            >
              {point}
            </text>
          );
        })}
        {[...grouped.entries()].map(([point, list]) =>
          list.map((mark, index) => {
            const rad = (COMPASS_ANGLE[point] * Math.PI) / 180;
            const radius = 48 - index * 12;
            const x = center + Math.cos(rad) * radius;
            const y = center + Math.sin(rad) * radius;
            return (
              <circle key={mark.countryId} cx={x} cy={y} r={5} className="atlas-rose__mark">
                <title>{showNames ? `${point} ${mark.name}` : point}</title>
              </circle>
            );
          }),
        )}
      </svg>
      {showNames ? (
        <ul className="atlas-share__names">
          {marks.map((mark) => (
            <li key={mark.countryId}>
              {mark.point} {mark.name}
            </li>
          ))}
        </ul>
      ) : (
        <p className="atlas-share__hidden">Country names stay hidden.</p>
      )}
      <div className="atlas-actions">
        <button
          type="button"
          className="atlas-button encore-focus-ring"
          {...buttonProps('share-names')}
        >
          {showNames ? 'Hide country names' : 'Show country names'}
        </button>
        <button
          type="button"
          className="atlas-button atlas-button--primary encore-focus-ring"
          {...buttonProps('share-copy')}
        >
          Copy share
        </button>
      </div>
    </section>
  );
}
