import {
  getCountry,
  nextHint,
  resolveCountryQuery,
  searchCountries,
  type AtlasMove,
  type AtlasPlayState,
  type AtlasPuzzle,
} from '@encore/game-atlas';
import { usePointerInput } from '@encore/ui-kit';
import { useEffect, useId, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import { AtlasGlobe } from './atlas-globe.js';
import { heatFill, useAtlasPrefs } from './atlas-prefs.js';
import './atlas-board.css';

interface AtlasBoardProps {
  puzzle: AtlasPuzzle;
  playState: AtlasPlayState;
  onMove: (move: AtlasMove) => boolean | void;
  solved: boolean;
  assistive?: boolean;
  revealSolution?: boolean;
}

export function AtlasBoard({
  puzzle,
  playState,
  onMove,
  assistive,
  revealSolution,
}: AtlasBoardProps) {
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const { prefs } = useAtlasPrefs();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(-1);
  const [message, setMessage] = useState('');
  const [confirmGiveUp, setConfirmGiveUp] = useState(false);
  const [focusId, setFocusId] = useState<string | null>(null);

  const guessedIds = useMemo(
    () => new Set(playState.guesses.map((g) => g.countryId)),
    [playState.guesses],
  );
  const suggestions = useMemo(() => {
    if (!query.trim()) return [];
    return searchCountries(query, 8).filter((c) => !guessedIds.has(c.id));
  }, [query, guessedIds]);

  const playing = playState.status === 'playing';
  const sortedGuesses = useMemo(
    () =>
      [...playState.guesses].sort((a, b) => {
        if (a.correct !== b.correct) return a.correct ? -1 : 1;
        return a.distanceKm - b.distanceKm;
      }),
    [playState.guesses],
  );

  useEffect(() => {
    const last = playState.guesses[playState.guesses.length - 1];
    if (last) setFocusId(last.countryId);
  }, [playState.guesses]);

  const submit = (countryId: string) => {
    if (!playing) return;
    const result = onMove({ type: 'guess', countryId });
    if (result === false) {
      setMessage(guessedIds.has(countryId) ? 'Already guessed.' : 'Unknown country.');
      return;
    }
    setQuery('');
    setActive(-1);
    setMessage('');
    input.current?.focus();
  };

  const trySubmitQuery = () => {
    const resolved = resolveCountryQuery(query) ?? suggestions[active] ?? suggestions[0];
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
    else if (value.startsWith('suggest:')) submit(value.slice('suggest:'.length));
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
    playState.status !== 'playing' || revealSolution
      ? getCountry(puzzle.targetId).name
      : null;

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
          <p>Guess any country. Hotter colours mean you are closer.</p>
        </div>
        <div className="atlas-budget" aria-live="polite">
          <strong>{playState.guesses.length}</strong>
          <span>guesses</span>
        </div>
      </header>

      <div className="atlas-grid">
        <aside className="atlas-controls" aria-label="Guesses and clues">
          {playing ? (
            <div className="atlas-search">
              <label htmlFor={`${id}-search`}>Country</label>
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
                  aria-activedescendant={
                    active >= 0 ? `${id}-opt-${active}` : undefined
                  }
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
              {suggestions.length > 0 ? (
                <ul
                  id={`${id}-suggestions`}
                  className="atlas-suggestions"
                  role="listbox"
                >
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
              {message ? (
                <p className="atlas-message" role="alert">
                  {message}
                </p>
              ) : null}
            </div>
          ) : (
            <div className="atlas-answer" role="status">
              <p className="atlas-eyebrow">
                {playState.status === 'won' ? 'Found' : 'Revealed'}
              </p>
              <strong>{answerName}</strong>
              <p>
                {playState.status === 'won'
                  ? `${playState.guesses.length} guess${playState.guesses.length === 1 ? '' : 'es'}`
                  : 'Gave up'}
              </p>
            </div>
          )}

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
                return (
                  <li key={guess.countryId}>
                    <button
                      type="button"
                      className="atlas-history__btn encore-focus-ring"
                      {...buttonProps(`focus:${guess.countryId}`)}
                      onClick={() => setFocusId(guess.countryId)}
                    >
                      <span
                        className="atlas-history__swatch"
                        style={{
                          background: heatFill(
                            guess.proximity01,
                            prefs.colourBlind,
                            guess.correct,
                          ),
                        }}
                      />
                      <span className="atlas-history__name">
                        #{index + 1} {country.name}
                      </span>
                      <span className="atlas-history__dist">
                        {guess.correct ? 'Found' : `${guess.distanceKm.toLocaleString()} km`}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          {playing ? (
            <div className="atlas-actions">
              <button
                type="button"
                className="atlas-button encore-focus-ring"
                {...buttonProps('hint')}
                disabled={!hintAvailable}
                onClick={() => onMove({ type: 'hint' })}
              >
                Hint
              </button>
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

        <section className="atlas-diagram" aria-label="World globe">
          <AtlasGlobe
            guesses={playState.guesses}
            colourBlind={prefs.colourBlind}
            focusId={focusId}
            disabled={!playing}
          />
          <p className="atlas-globe-help">
            Drag to rotate. Scroll to zoom. Click a guess to centre it.
          </p>
        </section>
      </div>

      <p className="atlas-source">
        Map data from Natural Earth (public domain). Distances are shortest land-border
        approaches in kilometres.
      </p>
    </div>
  );
}
