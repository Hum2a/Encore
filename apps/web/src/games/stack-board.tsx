import { useEffect, useId, useRef, useState } from 'react';
import {
  TECHNOLOGIES,
  encode,
  getStackNode,
  getTechnology,
  nextHint,
  revealedLineage,
  resolveTechnologyName,
  searchTechnologies,
  type StackPlayState,
  type Technology,
  type TechnologyKind,
} from '@encore/game-stack';
import type { GameBoardProps } from './registry.js';
import { StackTree, type StackTreeHandle } from './stack-tree.js';
import { StackReference } from './stack-reference.js';
import { commitStackPar, readStackPar, readStackRecent, rememberStackGuess } from './stack-day.js';
// Share Kinship's actual design rules so the two boards stay visually aligned.
import './kinship-board.css';
import './stack-board.css';

const KINDS: readonly TechnologyKind[] = [
  'language',
  'framework',
  'library',
  'runtime',
  'compiler',
  'tool',
];
const KIND_LABEL: Record<TechnologyKind, string> = {
  language: 'Languages',
  framework: 'Frameworks',
  library: 'Libraries',
  runtime: 'Runtimes',
  compiler: 'Compilers',
  tool: 'Tools',
};
function coachAlreadySeen() {
  try {
    return localStorage.getItem('encore:stack-coach') === '1';
  } catch {
    return false;
  }
}

export function StackBoard({
  playState,
  onMove,
  assistive,
  revealSolution,
  mode,
  date,
}: GameBoardProps) {
  const state = playState as StackPlayState;
  const puzzle = state.puzzle;
  const input = useRef<HTMLInputElement>(null);
  const tree = useRef<StackTreeHandle>(null);
  const listId = useId();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(-1);
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [giveUp, setGiveUp] = useState(false);
  const [pane, setPane] = useState<'list' | 'tree'>('list');
  const [view, setView] = useState<'tree' | 'table'>('tree');
  const [kind, setKind] = useState<TechnologyKind | null>(null);
  const [inspectedId, setInspectedId] = useState<string | null>(null);
  const [recent, setRecent] = useState(readStackRecent);
  const [coachSeen, setCoachSeen] = useState(coachAlreadySeen);
  const [spoil, setSpoil] = useState(false);
  const [par, setPar] = useState(() => readStackPar(puzzle.difficulty));
  const [shakeId, setShakeId] = useState<string | null>(null);
  const playing = state.status === 'playing';
  const guessed = new Set(state.guesses.map((guess) => guess.technologyId));
  const results = searchTechnologies(query, TECHNOLOGIES.length)
    .filter((item) => !guessed.has(item.id) && (!kind || item.kind === kind))
    .slice(0, 8);
  const known = revealedLineage(state);
  const tip = getStackNode(known.at(-1)!);
  const latest = state.guesses.at(-1);
  const inspected = inspectedId ? getStackNode(inspectedId) : null;
  const contextMode =
    mode ??
    (typeof window !== 'undefined' && window.location.pathname.includes('/practice')
      ? 'practice'
      : 'daily');
  const resolved = resolveTechnologyName(query);
  const alreadyGuessed = resolved && guessed.has(resolved.id);
  const route =
    typeof window === 'undefined' ? '' : window.location.pathname + window.location.search;
  const stamp = `${contextMode}:${date ?? new Date().toISOString().slice(0, 10)}:${route}:${encode(puzzle)}`;
  const feedback =
    message ||
    (alreadyGuessed
      ? `${resolved.name} has already been guessed.`
      : state.status === 'won'
        ? `Found it: ${getTechnology(puzzle.targetId).name}.`
        : state.status === 'lost'
          ? `The answer was ${getTechnology(puzzle.targetId).name}.`
          : latest
            ? `${getTechnology(latest.technologyId).name}: shared branch ${getStackNode(latest.sharedNodeId).name}.`
            : 'Every guess reveals a connection. Start anywhere.');

  useEffect(() => {
    setQuery('');
    setActive(-1);
    setMessage('');
    setGiveUp(false);
    setInspectedId(null);
    setSpoil(false);
    setKind(null);
    setPar(readStackPar(puzzle.difficulty));
  }, [puzzle]);
  useEffect(() => {
    if (state.status === 'won') setPar(commitStackPar(state, stamp));
  }, [state, stamp]);
  useEffect(() => {
    if (!latest || latest.correct) return;
    setShakeId(latest.technologyId);
    const timer = window.setTimeout(() => setShakeId(null), 420);
    return () => window.clearTimeout(timer);
  }, [latest]);

  const submit = (item: Technology | null) => {
    if (!playing) return;
    if (!item) {
      setMessage('Choose a technology from the suggestions.');
      return;
    }
    if (guessed.has(item.id)) {
      setMessage(`${item.name} has already been guessed.`);
      return;
    }
    if (onMove({ type: 'guess', technologyId: item.id }) === false) {
      setMessage('That guess could not be submitted.');
      return;
    }
    setRecent(rememberStackGuess(item.id));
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
      className={`kinship-board stack-board kinship-board--pane-${pane}${assistive ? ' kinship-board--assistive kinship-board--contrast' : ''}`}
      aria-label="Stack puzzle"
    >
      <header className="kinship-intro">
        <div>
          <p className="kinship-eyebrow">One technology. A world of connections.</p>
          <h2>
            {playing
              ? 'Follow the software tree.'
              : state.status === 'won'
                ? 'A familiar connection.'
                : 'Meet the mystery technology.'}
          </h2>
          <p>Find the hidden technology in {puzzle.maxGuesses} guesses.</p>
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
                      .filter((id) => TECHNOLOGIES.some((item) => item.id === id))
                      .map((id) => (
                        <li key={id}>
                          <button
                            type="button"
                            className="kinship-recent__chip encore-focus-ring"
                            onClick={() => {
                              setQuery(getTechnology(id).name);
                              setActive(-1);
                              setOpen(true);
                              input.current?.focus();
                            }}
                          >
                            {getTechnology(id).name}
                          </button>
                        </li>
                      ))}
                  </ul>
                )}
                <label htmlFor={`${listId}-input`}>Your guess</label>
                {contextMode === 'practice' && (
                  <div
                    className="kinship-class-filter"
                    role="group"
                    aria-label="Filter by technology type"
                  >
                    <button
                      type="button"
                      className="kinship-button encore-focus-ring"
                      aria-pressed={kind === null}
                      onClick={() => {
                        setKind(null);
                        setActive(-1);
                      }}
                    >
                      All
                    </button>
                    {KINDS.map((entry) => (
                      <button
                        key={entry}
                        type="button"
                        className="kinship-button encore-focus-ring"
                        aria-pressed={kind === entry}
                        onClick={() => {
                          setKind(entry);
                          setActive(-1);
                        }}
                      >
                        {KIND_LABEL[entry]}
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}
            <div className={`kinship-search-row${!playing ? ' stack-finished-search' : ''}`}>
              {!playing && (
                <label htmlFor={`${listId}-input`} className="stack-visually-hidden">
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
                autoComplete="off"
                spellCheck={false}
                maxLength={100}
                placeholder="Language, framework or tool"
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
              className={`kinship-search-help${!playing ? ' stack-visually-hidden' : ''}`}
            >
              {TECHNOLOGIES.length} technologies. Use arrow keys to choose, then Enter.
            </p>
            <ul
              id={`${listId}-options`}
              role="listbox"
              aria-label="Technology suggestions"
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
                      {item.kind} / {getStackNode(item.parentId!).name}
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
              <p className="kinship-eyebrow">The mystery technology</p>
              <h3>{getTechnology(puzzle.targetId).name}</h3>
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
                      <li key={guess.technologyId}>
                        {index + 1}. {spoil ? `${getTechnology(guess.technologyId).name}: ` : ''}
                        {guess.correct
                          ? 'Found it'
                          : `shared ${getStackNode(guess.sharedNodeId).kind}`}
                      </li>
                    ))}
                  </ol>
                  <button
                    type="button"
                    className="kinship-button encore-focus-ring"
                    aria-pressed={spoil}
                    onClick={() => setSpoil(!spoil)}
                  >
                    {spoil ? 'Hide technology names' : 'Show technology names'}
                  </button>
                </div>
              )}
              <a
                href={getTechnology(puzzle.targetId).url}
                target="_blank"
                rel="noreferrer"
                className="encore-focus-ring"
              >
                Explore the official reference
              </a>
            </div>
          )}
          <p
            className="kinship-feedback stack-board__feedback"
            role="status"
            aria-live="polite"
            aria-atomic="true"
          >
            {feedback}
          </p>
          {playing && latest && !coachSeen && (
            <div className="kinship-coach">
              <p>
                Shared means both technologies sit on this branch. The answer can be the branch
                itself or a descendant. Follow the green connection.
              </p>
              <button
                type="button"
                className="kinship-button encore-focus-ring"
                onClick={() => {
                  setCoachSeen(true);
                  try {
                    localStorage.setItem('encore:stack-coach', '1');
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
            <span>Closest revealed group</span>
            <strong>{tip.name}</strong>
            <small>
              {puzzle.maxGuesses - state.guesses.length} guesses left / {state.hints.length} hints
            </small>
            <p>Follow the green branch. The mystery technology is here or below.</p>
          </div>
          {state.guesses.length > 0 && (
            <div
              className="kinship-history-feed stack-history"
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
                  <li key={guess.technologyId} className="kinship-history-feed__item">
                    <button
                      type="button"
                      className="kinship-history-feed__btn encore-focus-ring"
                      onClick={() => inspect(guess.technologyId)}
                      title={`Inspect ${getTechnology(guess.technologyId).name}`}
                    >
                      <span className="kinship-history-feed__num">#{index + 1}</span>
                      <span className="kinship-history-feed__info">
                        <strong>{getTechnology(guess.technologyId).name}</strong>
                        <small>
                          {guess.correct
                            ? 'Found it'
                            : `Shared: ${getStackNode(guess.sharedNodeId).name}`}
                        </small>
                      </span>
                      <span
                        className={`kinship-history-feed__status${guess.correct ? ' kinship-history-feed__status--won' : ''}`}
                      >
                        {getTechnology(guess.technologyId).kind}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {inspected && (
            <section className="kinship-wiki kinship-detail-sheet" aria-label="Technology notes">
              <h3>{inspected.name}</h3>
              <p>
                {inspected.kind === 'group'
                  ? "A grouping in Encore's curated software map."
                  : `A ${inspected.kind} in the ${getStackNode(inspected.parentId!).name} branch.`}
              </p>
              {inspected.url && (
                <p>
                  <a
                    className="encore-focus-ring"
                    href={inspected.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Official reference for {inspected.name}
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
          <div className="kinship-trail" aria-label="Known software branches">
            {known.map((id) => (
              <span key={id}>{getStackNode(id).name}</span>
            ))}
          </div>
          {playing && (
            <div className="kinship-give-up">
              {giveUp ? (
                <>
                  <p>Reveal the technology and end this round?</p>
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
                <small>All branch hints revealed. Find the exact technology.</small>
              )}
            </div>
          )}
        </aside>
        <section className="kinship-diagram" aria-label="Technology relationships">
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
                ? `${state.guesses.length} technologies explored`
                : 'Your first branch starts here'}
            </span>
          </div>
          {view === 'tree' ? (
            <StackTree ref={tree} state={state} onInspect={inspect} shakeId={shakeId} />
          ) : (
            <div className="kinship-table-wrap">
              <table className="kinship-table">
                <caption>Guess history</caption>
                <thead>
                  <tr>
                    <th scope="col">Guess</th>
                    <th scope="col">Technology</th>
                    <th scope="col">Closest shared group</th>
                  </tr>
                </thead>
                <tbody>
                  {state.guesses.map((guess, index) => (
                    <tr key={guess.technologyId}>
                      <td>{index + 1}</td>
                      <th scope="row">
                        <button
                          type="button"
                          className="kinship-table-animal-btn encore-focus-ring"
                          onClick={() => inspect(guess.technologyId)}
                        >
                          {getTechnology(guess.technologyId).name}
                        </button>
                      </th>
                      <td>
                        {getStackNode(guess.sharedNodeId).name}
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
      {revealSolution && playing && (
        <p>Developer solution: {getTechnology(puzzle.targetId).name}</p>
      )}
      <p className="kinship-source">
        Encore&apos;s curated software map. Each technology has one home for fair clues. Official
        references are available by selecting a card.
      </p>
      <StackReference />
    </section>
  );
}
