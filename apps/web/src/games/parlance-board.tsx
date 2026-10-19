import { useEffect, useId, useRef, useState } from 'react';
import {
  LANGUAGES,
  ISOLATE_HINT,
  encode,
  getParlanceNode,
  getLanguage,
  nextHint,
  revealedLineage,
  resolveLanguageName,
  searchLanguages,
  type ParlancePlayState,
  type Language,
} from '@encore/game-parlance';
import type { GameBoardProps } from './registry.js';
import { ParlanceTree, type ParlanceTreeHandle } from './parlance-tree.js';
import { ParlanceReference } from './parlance-reference.js';
import {
  commitParlancePar,
  readParlancePar,
  readParlanceRecent,
  rememberParlanceGuess,
} from './parlance-day.js';
// Share Kinship's actual design rules so the two boards stay visually aligned.
import './kinship-board.css';
import './parlance-board.css';

function coachAlreadySeen() {
  try {
    return localStorage.getItem('encore:parlance-coach') === '1';
  } catch {
    return false;
  }
}

export function ParlanceBoard({
  playState,
  onMove,
  assistive,
  revealSolution,
  mode,
  date,
}: GameBoardProps) {
  const state = playState as ParlancePlayState;
  const puzzle = state.puzzle;
  const input = useRef<HTMLInputElement>(null);
  const tree = useRef<ParlanceTreeHandle>(null);
  const listId = useId();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(-1);
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [giveUp, setGiveUp] = useState(false);
  const [pane, setPane] = useState<'list' | 'tree'>('list');
  const [view, setView] = useState<'tree' | 'table'>('tree');
  const [inspectedId, setInspectedId] = useState<string | null>(null);
  const [recent, setRecent] = useState(readParlanceRecent);
  const [coachSeen, setCoachSeen] = useState(coachAlreadySeen);
  const [spoil, setSpoil] = useState(false);
  const [par, setPar] = useState(() => readParlancePar(puzzle.difficulty));
  const [shakeId, setShakeId] = useState<string | null>(null);
  const playing = state.status === 'playing';
  const guessed = new Set(state.guesses.map((guess) => guess.languageId));
  const results = searchLanguages(query, LANGUAGES.length)
    .filter((item) => !guessed.has(item.id))
    .slice(0, 8);
  const known = revealedLineage(state);
  const tip = getParlanceNode(known.at(-1)!);
  const latest = state.guesses.at(-1);
  const inspected = inspectedId ? getParlanceNode(inspectedId) : null;
  const contextMode =
    mode ??
    (typeof window !== 'undefined' && window.location.pathname.includes('/practice')
      ? 'practice'
      : 'daily');
  const resolved = resolveLanguageName(query);
  const alreadyGuessed = resolved && guessed.has(resolved.id);
  const route =
    typeof window === 'undefined' ? '' : window.location.pathname + window.location.search;
  const stamp = `${contextMode}:${date ?? new Date().toISOString().slice(0, 10)}:${route}:${encode(puzzle)}`;
  const feedback =
    message ||
    (alreadyGuessed
      ? `${resolved.name} has already been guessed.`
      : state.status === 'won'
        ? `Found it: ${getLanguage(puzzle.targetId).name}.`
        : state.status === 'lost'
          ? `The answer was ${getLanguage(puzzle.targetId).name}.`
          : latest
            ? latest.sharedNodeId === 'world-languages'
              ? `${getLanguage(latest.languageId).name}: no documented shared family in this edition.`
              : `${getLanguage(latest.languageId).name}: shared branch ${getParlanceNode(latest.sharedNodeId).name}.`
            : 'Every guess explores a family. Start with a language you know.');

  useEffect(() => {
    setQuery('');
    setActive(-1);
    setMessage('');
    setGiveUp(false);
    setInspectedId(null);
    setSpoil(false);
    setPar(readParlancePar(puzzle.difficulty));
  }, [puzzle]);
  useEffect(() => {
    if (state.status === 'won') setPar(commitParlancePar(state, stamp));
  }, [state, stamp]);
  useEffect(() => {
    if (!latest || latest.correct) return;
    setShakeId(latest.languageId);
    const timer = window.setTimeout(() => setShakeId(null), 420);
    return () => window.clearTimeout(timer);
  }, [latest]);

  const submit = (item: Language | null) => {
    if (!playing) return;
    if (!item) {
      setMessage('Choose a language from the suggestions.');
      return;
    }
    if (guessed.has(item.id)) {
      setMessage(`${item.name} has already been guessed.`);
      return;
    }
    if (onMove({ type: 'guess', languageId: item.id }) === false) {
      setMessage('That guess could not be submitted.');
      return;
    }
    setRecent(rememberParlanceGuess(item.id));
    setQuery('');
    setActive(-1);
    setOpen(false);
    setMessage('');
    input.current?.focus();
  };
  const inspect = (id: string) => {
    setInspectedId(id);
    setPane('list');
  };

  return (
    <section
      className={`kinship-board parlance-board kinship-board--pane-${pane}${assistive ? ' kinship-board--assistive kinship-board--contrast' : ''}`}
      aria-label="Parlance puzzle"
    >
      <header className="kinship-intro">
        <div>
          <p className="kinship-eyebrow">One language. A world of voices.</p>
          <h2>
            {playing
              ? 'Follow the language tree.'
              : state.status === 'won'
                ? 'A familiar connection.'
                : 'Meet the mystery language.'}
          </h2>
          <p>Find the hidden language in {puzzle.maxGuesses} guesses.</p>
          <p className="kinship-par">Par {par}</p>
        </div>
        <div className="kinship-budget">
          <strong>{puzzle.maxGuesses - state.guesses.length}</strong>
          <span>guesses left</span>
        </div>
      </header>
      <div className="kinship-pane-tabs" role="group" aria-label="Board panes">
        <button
          type="button"
          className="kinship-button encore-focus-ring"
          aria-pressed={pane === 'list'}
          onClick={() => setPane('list')}
        >
          List
        </button>
        <button
          type="button"
          className="kinship-button encore-focus-ring"
          aria-pressed={pane === 'tree'}
          onClick={() => setPane('tree')}
        >
          Tree
        </button>
      </div>
      <div className="kinship-grid">
        <aside className="kinship-controls" aria-label="Guesses and clues">
          <form
            className="kinship-search"
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) {
                setOpen(false);
                setActive(-1);
              }
            }}
            onSubmit={(event) => {
              event.preventDefault();
              submit(active >= 0 ? (results[active] ?? null) : resolved);
            }}
          >
            {playing && (
              <>
                {recent.length > 0 && (
                  <ul className="kinship-recent" aria-label="Recent guesses">
                    {recent
                      .filter((id) => LANGUAGES.some((item) => item.id === id))
                      .map((id) => (
                        <li key={id}>
                          <button
                            type="button"
                            className="kinship-recent__chip encore-focus-ring"
                            onClick={() => {
                              setQuery(getLanguage(id).name);
                              setActive(-1);
                              setOpen(true);
                              input.current?.focus();
                            }}
                          >
                            {getLanguage(id).name}
                          </button>
                        </li>
                      ))}
                  </ul>
                )}
                <label htmlFor={`${listId}-input`}>Your guess</label>
              </>
            )}
            <div className={`kinship-search-row${!playing ? ' parlance-finished-search' : ''}`}>
              {!playing && (
                <label htmlFor={`${listId}-input`} className="parlance-visually-hidden">
                  Your guess
                </label>
              )}
              <input
                ref={input}
                id={`${listId}-input`}
                className="encore-focus-ring"
                role="combobox"
                aria-autocomplete="list"
                aria-expanded={open && playing && Boolean(query.trim())}
                aria-controls={`${listId}-options`}
                aria-activedescendant={
                  open && active >= 0 && results[active] ? `${listId}-${active}` : undefined
                }
                aria-describedby={`${listId}-help`}
                dir="auto"
                autoComplete="off"
                spellCheck={false}
                maxLength={100}
                placeholder="Language, native name or ISO code"
                value={query}
                disabled={!playing}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setActive(-1);
                  setOpen(true);
                  setMessage('');
                }}
                onFocus={() => setOpen(true)}
                onKeyDown={(event) => {
                  if (event.nativeEvent.isComposing) return;
                  if (event.key === 'Escape') {
                    setOpen(false);
                    setActive(-1);
                  }
                  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                    event.preventDefault();
                    setOpen(true);
                    setActive((index) =>
                      !results.length
                        ? -1
                        : index < 0
                          ? event.key === 'ArrowDown'
                            ? 0
                            : results.length - 1
                          : (index + (event.key === 'ArrowDown' ? 1 : -1) + results.length) %
                            results.length,
                    );
                  }
                }}
              />
              <button
                type="submit"
                className="kinship-button kinship-button--primary encore-focus-ring"
                disabled={!playing || !query.trim() || Boolean(alreadyGuessed)}
              >
                Guess
              </button>
            </div>
            <p
              id={`${listId}-help`}
              className={`kinship-search-help${!playing ? ' parlance-visually-hidden' : ''}`}
            >
              {LANGUAGES.length} languages. Use arrow keys to choose, then Enter.
            </p>
            <ul
              id={`${listId}-options`}
              role="listbox"
              aria-label="Language suggestions"
              className="kinship-suggestions"
              hidden={!open || !playing || !query.trim()}
            >
              {results.map((item, index) => (
                <li key={item.id} role="presentation">
                  <button
                    type="button"
                    tabIndex={-1}
                    role="option"
                    aria-selected={active === index}
                    id={`${listId}-${index}`}
                    className="encore-focus-ring"
                    onClick={() => submit(item)}
                  >
                    <strong>{item.name}</strong>
                    <small>
                      {item.isolate ? 'Language isolate' : getParlanceNode(item.parentId!).name}
                    </small>
                  </button>
                </li>
              ))}
              {!results.length && (
                <li role="option" aria-selected={false} aria-disabled="true">
                  No unguessed matches in this filter.
                </li>
              )}
            </ul>
          </form>
          {!playing && (
            <div className="kinship-answer">
              <p className="kinship-eyebrow">The mystery language</p>
              <h3>{getLanguage(puzzle.targetId).name}</h3>
              <p>
                {state.status === 'won'
                  ? `Found in ${state.guesses.length} guesses.`
                  : state.gaveUp
                    ? 'You revealed the answer.'
                    : 'All guesses used.'}{' '}
                Hints used: {state.hints.length}.
              </p>
              <p className="kinship-par-line">
                {state.guesses.length} guesses. Par for {puzzle.difficulty}: {par}.
              </p>
              {state.guesses.length > 0 && (
                <div className="kinship-ladder">
                  <p className="kinship-eyebrow">Branch ladder</p>
                  <ol>
                    {state.guesses.map((guess, index) => (
                      <li key={guess.languageId}>
                        {index + 1}. {spoil ? `${getLanguage(guess.languageId).name}: ` : ''}
                        {guess.correct
                          ? 'Found it'
                          : `shared ${getParlanceNode(guess.sharedNodeId).kind}`}
                      </li>
                    ))}
                  </ol>
                  <button
                    type="button"
                    className="kinship-button encore-focus-ring"
                    aria-pressed={spoil}
                    onClick={() => setSpoil(!spoil)}
                  >
                    {spoil ? 'Hide language names' : 'Show language names'}
                  </button>
                </div>
              )}
              <a
                href={getLanguage(puzzle.targetId).url}
                target="_blank"
                rel="noreferrer"
                className="encore-focus-ring"
              >
                Explore the Glottolog reference
              </a>
            </div>
          )}
          <p
            className="kinship-feedback parlance-board__feedback"
            role="status"
            aria-live="polite"
            aria-atomic="true"
          >
            {feedback}
          </p>
          {playing && latest && !coachSeen && (
            <div className="kinship-coach">
              <p>
                Green branches show the closest documented relationship. World languages is a
                navigation root, not a claim that all languages have a proven common ancestor.
              </p>
              <button
                type="button"
                className="kinship-button encore-focus-ring"
                onClick={() => {
                  setCoachSeen(true);
                  try {
                    localStorage.setItem('encore:parlance-coach', '1');
                  } catch {
                    /* Device storage may be unavailable. */
                  }
                }}
              >
                Got it
              </button>
            </div>
          )}
          <div className="kinship-clue">
            <span>Closest revealed family or branch</span>
            <strong>{state.hints.includes(ISOLATE_HINT) ? 'Language isolate' : tip.name}</strong>
            <small>
              {puzzle.maxGuesses - state.guesses.length} guesses left / {state.hints.length} hints
            </small>
            <p>
              {state.hints.includes(ISOLATE_HINT)
                ? 'The mystery language has no demonstrated relationship to another language family in this edition.'
                : tip.id === 'world-languages'
                  ? 'No shared family revealed yet. Try a language from another family. Some languages are isolates.'
                  : 'Follow the green branch to a language below.'}
            </p>
          </div>
          {state.guesses.length > 0 && (
            <div
              className="kinship-history-feed parlance-history"
              aria-label="Previous guesses summary"
            >
              <div className="kinship-history-feed__header">
                <span className="kinship-history-feed__title">Guesses Made</span>
                <span className="kinship-history-feed__badge">
                  {state.guesses.length} / {puzzle.maxGuesses}
                </span>
              </div>
              <ul className="kinship-history-feed__list">
                {state.guesses.map((guess, index) => (
                  <li key={guess.languageId} className="kinship-history-feed__item">
                    <button
                      type="button"
                      className="kinship-history-feed__btn encore-focus-ring"
                      onClick={() => inspect(guess.languageId)}
                      title={`Inspect ${getLanguage(guess.languageId).name}`}
                    >
                      <span className="kinship-history-feed__num">#{index + 1}</span>
                      <span className="kinship-history-feed__info">
                        <strong>{getLanguage(guess.languageId).name}</strong>
                        <small>
                          {guess.correct
                            ? 'Found it'
                            : guess.sharedNodeId === 'world-languages'
                              ? 'No shared family'
                              : `Shared: ${getParlanceNode(guess.sharedNodeId).name}`}
                        </small>
                      </span>
                      <span
                        className={`kinship-history-feed__status${guess.correct ? ' kinship-history-feed__status--won' : ''}`}
                      >
                        {getLanguage(guess.languageId).iso}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {inspected && (
            <section className="kinship-wiki kinship-detail-sheet" aria-label="Language notes">
              <h3>{inspected.name}</h3>
              <p>
                {inspected.kind === 'group'
                  ? inspected.id === 'world-languages'
                    ? 'A navigation container. It does not assert that all languages share a known ancestor.'
                    : 'A documented family or subgroup in our pinned Glottolog classification.'
                  : inspected.isolate
                    ? 'A language isolate with no demonstrated relationship to another family in this edition.'
                    : `A language in the ${getParlanceNode(inspected.parentId!).name} branch.`}
              </p>
              {inspected.url && (
                <p>
                  <a
                    className="encore-focus-ring"
                    href={inspected.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Glottolog reference for {inspected.name}
                  </a>
                </p>
              )}
              {inspected.aliases.length > 0 && (
                <p>Also known as: {inspected.aliases.join(', ')}.</p>
              )}
              <button
                type="button"
                className="kinship-button encore-focus-ring"
                onClick={() => setInspectedId(null)}
              >
                Close notes
              </button>
            </section>
          )}
          <div className="kinship-trail" aria-label="Known language branches">
            {known.map((id) => (
              <span key={id}>{getParlanceNode(id).name}</span>
            ))}
          </div>
          {playing && (
            <div className="kinship-give-up">
              {giveUp ? (
                <>
                  <p>Reveal the language and end this round?</p>
                  <button
                    type="button"
                    className="kinship-button encore-focus-ring"
                    onClick={() => {
                      onMove({ type: 'give-up' });
                      setGiveUp(false);
                    }}
                  >
                    Reveal answer
                  </button>
                  <button
                    type="button"
                    className="kinship-button encore-focus-ring"
                    onClick={() => setGiveUp(false)}
                  >
                    Keep playing
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="kinship-button encore-focus-ring"
                  onClick={() => setGiveUp(true)}
                >
                  Give up
                </button>
              )}
              {!nextHint(state) && (
                <small>No more family hints available. Find the exact language.</small>
              )}
            </div>
          )}
        </aside>
        <section className="kinship-diagram" aria-label="Language relationships">
          <div className="kinship-view-controls" role="group" aria-label="Feedback view">
            <button
              type="button"
              className="kinship-button encore-focus-ring"
              aria-pressed={view === 'tree'}
              onClick={() => setView('tree')}
            >
              Tree
            </button>
            <button
              type="button"
              className="kinship-button encore-focus-ring"
              aria-pressed={view === 'table'}
              onClick={() => setView('table')}
            >
              Table
            </button>
            <button
              type="button"
              className="kinship-button encore-focus-ring"
              aria-label="Zoom out"
              disabled={view !== 'tree'}
              onClick={() => tree.current?.zoom(-1)}
            >
              -
            </button>
            <button
              type="button"
              className="kinship-button encore-focus-ring"
              aria-label="Zoom in"
              disabled={view !== 'tree'}
              onClick={() => tree.current?.zoom(1)}
            >
              +
            </button>
            <button
              type="button"
              className="kinship-button encore-focus-ring"
              disabled={view !== 'tree'}
              onClick={() => tree.current?.fit()}
            >
              Fit
            </button>
            <span>
              {state.guesses.length
                ? `${state.guesses.length} languages explored`
                : 'Your first branch starts here'}
            </span>
          </div>
          {view === 'tree' ? (
            <ParlanceTree ref={tree} state={state} onInspect={inspect} shakeId={shakeId} />
          ) : (
            <div className="kinship-table-wrap">
              <table className="kinship-table">
                <caption>Guess history</caption>
                <thead>
                  <tr>
                    <th scope="col">Guess</th>
                    <th scope="col">Language</th>
                    <th scope="col">Closest shared group</th>
                  </tr>
                </thead>
                <tbody>
                  {state.guesses.map((guess, index) => (
                    <tr key={guess.languageId}>
                      <td>{index + 1}</td>
                      <th scope="row">
                        <button
                          type="button"
                          className="kinship-table-animal-btn encore-focus-ring"
                          onClick={() => inspect(guess.languageId)}
                        >
                          {getLanguage(guess.languageId).name}
                        </button>
                      </th>
                      <td>
                        {guess.sharedNodeId === 'world-languages' && !guess.correct
                          ? 'No shared family'
                          : getParlanceNode(guess.sharedNodeId).name}
                        <small>{guess.correct ? 'Found it' : 'Shared branch'}</small>
                      </td>
                    </tr>
                  ))}
                  {!state.guesses.length && (
                    <tr>
                      <td colSpan={3}>Your guesses will appear here.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
      {revealSolution && playing && <p>Developer solution: {getLanguage(puzzle.targetId).name}</p>}
      <p className="kinship-source">
        Classification adapted from Glottolog 5.2 (CC BY 4.0). World languages is a navigation root,
        not a shared ancestor. Select a card for its source.
      </p>
      <ParlanceReference />
    </section>
  );
}
