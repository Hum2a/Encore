import {
  ANIMALS,
  LIBRARY_MANIFEST,
  createLibraryClient,
  getAnimal,
  getGuessedAnimal,
  getTaxon,
  nextHint,
  normalizeAnimalName,
  revealedLineage,
  resolveAnimalName,
  searchAnimals,
  type KinshipMove,
  type KinshipPlayState,
  type KinshipPuzzle,
  type LibrarySearchResult,
} from '@encore/game-kinship';
import { usePointerInput } from '@encore/ui-kit';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { KinshipTree, type KinshipTreeHandle } from './kinship-library-tree.js';
import { TaxonDetailModal } from './kinship-tree.js';
import './kinship-board.css';

interface KinshipBoardProps {
  puzzle: KinshipPuzzle;
  playState: KinshipPlayState;
  onMove: (move: KinshipMove) => boolean | void;
  solved: boolean;
  assistive?: boolean;
  revealSolution?: boolean;
}
const library = createLibraryClient();
const curatedIds = new Set(ANIMALS.map((animal) => animal.id));
export function KinshipBoard({
  puzzle,
  playState,
  onMove,
  assistive,
  revealSolution,
}: KinshipBoardProps) {
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const tree = useRef<KinshipTreeHandle>(null);
  const round = useRef(puzzle);
  round.current = puzzle;
  const currentState = useRef(playState);
  currentState.current = playState;
  const id = useId();
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<LibrarySearchResult | null>(null);
  const [active, setActive] = useState(-1);
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [retry, setRetry] = useState(0);
  const [remote, setRemote] = useState<{
    query: string;
    results: LibrarySearchResult[];
    status: 'loading' | 'ready' | 'error';
  }>({ query: '', results: [], status: 'ready' });
  const [view, setView] = useState<'tree' | 'table'>('tree');
  const [confirmGiveUp, setConfirmGiveUp] = useState(false);
  const [inspectedAnimalId, setInspectedAnimalId] = useState<string | null>(null);
  const guessedIds = useMemo(
    () => new Set(playState.guesses.map((guess) => guess.animalId)),
    [playState.guesses],
  );
  const suggestions = useMemo(() => {
    if (selected) return [];
    const results = [...searchAnimals(query), ...(remote.query === query ? remote.results : [])];
    return results
      .filter((animal, index) => results.findIndex((item) => item.id === animal.id) === index)
      .filter((animal) => !guessedIds.has(animal.id))
      .slice(0, 8);
  }, [query, selected, remote, guessedIds]);
  const resolvedAnimal = selected ?? resolveAnimalName(query);
  const isAlreadyGuessed = Boolean(resolvedAnimal && guessedIds.has(resolvedAnimal.id));
  const guessedIndex = resolvedAnimal
    ? playState.guesses.findIndex((guess) => guess.animalId === resolvedAnimal.id)
    : -1;
  useEffect(() => {
    if (selected || normalizeAnimalName(query).length < 2) return;
    let cancelled = false;
    const timeout = setTimeout(() => {
      setRemote({ query, results: [], status: 'loading' });
      void library
        .search(query)
        .then((results) => {
          if (!cancelled) setRemote({ query, results, status: 'ready' });
        })
        .catch(() => {
          if (!cancelled) setRemote({ query, results: [], status: 'error' });
        });
    }, 180);
    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [query, selected, retry]);
  const playing = playState.status === 'playing';
  const known = revealedLineage(playState);
  const best = getTaxon(known.at(-1)!);
  const latest = playState.guesses.at(-1);
  const resultMessage = latest
    ? `${getGuessedAnimal(playState, latest.animalId).name}: ${latest.correct ? 'found the mystery animal' : `shares ${getTaxon(latest.sharedTaxonId).rank} ${getTaxon(latest.sharedTaxonId).name}`}.`
    : 'Start anywhere. Every species has a place on the tree.';
  function choose(animal: LibrarySearchResult) {
    setSelected(animal);
    setQuery(animal.name);
    setActive(-1);
    setMessage('');
    input.current?.focus();
  }
  async function submit() {
    if (!playing || submitting) return;
    const text = normalizeAnimalName(query);
    const exact = suggestions.filter(
      (animal) =>
        normalizeAnimalName(animal.name) === text ||
        normalizeAnimalName(animal.scientificName) === text,
    );
    const animal = selected ?? resolveAnimalName(query) ?? (exact.length === 1 ? exact[0] : null);
    if (!animal) {
      setMessage(
        'Choose a species from the suggestions. Some names refer to more than one animal.',
      );
      return;
    }
    if (playState.guesses.some((guess) => guess.animalId === animal.id)) {
      setMessage('You have already guessed this animal. Try another species.');
      return;
    }
    setSubmitting(true);
    try {
      const witness = curatedIds.has(animal.id) ? undefined : await library.witness(animal.id);
      if (round.current !== puzzle || currentState.current !== playState) return;
      if (
        onMove({ type: 'guess', animalId: animal.id, ...(witness ? { witness } : {}) }) === false
      ) {
        setMessage('That guess was not accepted.');
        return;
      }
      setQuery('');
      setSelected(null);
      setActive(-1);
      setMessage('');
      input.current?.focus();
    } catch {
      setMessage('Could not load this species. Check your connection and try Guess again.');
    } finally {
      setSubmitting(false);
    }
  }
  function action(value: string) {
    if (value.startsWith('select:')) {
      const animal = suggestions.find((item) => item.id === value.slice(7));
      if (animal) choose(animal);
      return;
    }
    if (value === 'guess') void submit();
    if (value === 'tree' || value === 'table') setView(value);
    if (value === 'retry') setRetry((count) => count + 1);
    if (value === 'zoom-in') tree.current?.zoom(1);
    if (value === 'zoom-out') tree.current?.zoom(-1);
    if (value === 'fit-tree') tree.current?.fit();
    if (value === 'give-up') setConfirmGiveUp(true);
    if (value === 'cancel') setConfirmGiveUp(false);
    if (value === 'confirm') {
      onMove({ type: 'give-up' });
      setConfirmGiveUp(false);
    }
  }
  const { pointerHandlers } = usePointerInput({
    getCellRects: () => {
      if (!root.current) return [];
      const bounds = root.current.getBoundingClientRect();
      return Array.from(
        root.current.querySelectorAll<HTMLButtonElement>('[data-kinship-action]'),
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
        root.current?.querySelectorAll<HTMLButtonElement>('[data-kinship-action]')[cell.row];
      if (button && !button.disabled) action(button.dataset.kinshipAction!);
    },
  });
  const buttonProps = (value: string) => ({
    'data-kinship-action': value,
    onClick: (event: React.MouseEvent<HTMLButtonElement>) => {
      if (event.detail === 0) action(value);
    },
  });
  return (
    <div
      ref={root}
      {...pointerHandlers}
      className={`kinship-board${assistive ? ' kinship-board--assistive' : ''}`}
    >
      <header className="kinship-intro">
        <div>
          <p className="kinship-eyebrow">One animal. A world of connections.</p>
          <h2>
            {playing
              ? 'Follow the family tree.'
              : playState.status === 'won'
                ? 'A family resemblance.'
                : 'Meet the mystery animal.'}
          </h2>
          <p>Find the hidden species in {puzzle.maxGuesses} guesses.</p>
        </div>
        <div className="kinship-budget">
          <strong>{puzzle.maxGuesses - playState.guesses.length}</strong>
          <span>guesses left</span>
        </div>
      </header>
      <div className="kinship-grid">
        <aside className="kinship-controls" aria-label="Guesses and clues">
          {playing ? (
            <div className="kinship-search" aria-busy={submitting}>
              <label htmlFor={`${id}-search`}>Animal name</label>
              <div className="kinship-search-row">
                <input
                  ref={input}
                  id={`${id}-search`}
                  className="encore-focus-ring"
                  type="text"
                  value={query}
                  autoComplete="off"
                  maxLength={100}
                  placeholder="Common or scientific name"
                  role="combobox"
                  aria-autocomplete="list"
                  aria-expanded={suggestions.length > 0}
                  aria-controls={`${id}-suggestions`}
                  aria-describedby={`${id}-search-help`}
                  {...(active >= 0 && suggestions[active]
                    ? { 'aria-activedescendant': `${id}-option-${active}` }
                    : {})}
                  onChange={(event) => {
                    setQuery(event.target.value);
                    setSelected(null);
                    setActive(-1);
                    setMessage('');
                  }}
                  onKeyDown={(event) => {
                    if (event.nativeEvent.isComposing) return;
                    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                      event.preventDefault();
                      if (suggestions.length)
                        setActive((previous) =>
                          previous < 0
                            ? event.key === 'ArrowDown'
                              ? 0
                              : suggestions.length - 1
                            : (previous +
                                (event.key === 'ArrowDown' ? 1 : -1) +
                                suggestions.length) %
                              suggestions.length,
                        );
                    } else if (event.key === 'Enter') {
                      event.preventDefault();
                      if (active >= 0 && suggestions[active]) choose(suggestions[active]!);
                      else if (!isAlreadyGuessed) void submit();
                      else {
                        setMessage(
                          `You have already guessed ${resolvedAnimal?.name} (Guess #${guessedIndex + 1}). Try another species.`,
                        );
                      }
                    } else if (event.key === 'Escape') {
                      setQuery('');
                      setSelected(null);
                      setActive(-1);
                    }
                  }}
                />
                <button
                  type="button"
                  className="kinship-button kinship-button--primary encore-focus-ring"
                  disabled={!query.trim() || submitting || isAlreadyGuessed}
                  title={isAlreadyGuessed ? 'This animal has already been guessed' : undefined}
                  {...buttonProps('guess')}
                >
                  {submitting ? 'Loading' : 'Guess'}
                </button>
              </div>
              <p id={`${id}-search-help`} className="kinship-search-help">
                {LIBRARY_MANIFEST.speciesCount.toLocaleString('en-GB')} species. Use arrow keys to
                choose, then Enter.
              </p>
              <ul
                id={`${id}-suggestions`}
                role="listbox"
                aria-label="Animal suggestions"
                className="kinship-suggestions"
                hidden={!suggestions.length}
              >
                {suggestions.map((animal, index) => (
                  <li key={animal.id} role="presentation">
                    <button
                      type="button"
                      role="option"
                      aria-selected={active === index}
                      id={`${id}-option-${index}`}
                      className="encore-focus-ring"
                      {...buttonProps(`select:${animal.id}`)}
                    >
                      <strong>{animal.name}</strong>
                      {animal.name !== animal.scientificName && <i>{animal.scientificName}</i>}
                    </button>
                  </li>
                ))}
              </ul>
              {(message || isAlreadyGuessed) && (
                <p className="kinship-message" role="alert">
                  {message ||
                    `You have already guessed ${resolvedAnimal?.name} (Guess #${guessedIndex + 1}). Try another species.`}
                </p>
              )}
              {remote.query === query && !selected && remote.status === 'loading' && (
                <p className="kinship-search-status" role="status">
                  Searching the species library...
                </p>
              )}
              {remote.query === query && !selected && remote.status === 'error' && (
                <div className="kinship-search-status" role="status">
                  The wider library is unavailable. Familiar animals still work.{' '}
                  <button
                    type="button"
                    className="kinship-button encore-focus-ring"
                    {...buttonProps('retry')}
                  >
                    Retry search
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="kinship-answer" role="status">
              <p className="kinship-eyebrow">The mystery species</p>
              <h3>{getAnimal(puzzle.targetId).name}</h3>
              <p>
                <i>{getAnimal(puzzle.targetId).scientificName}</i>
              </p>
              <p>
                {playState.status === 'won'
                  ? `Found in ${playState.guesses.length} guesses.`
                  : playState.gaveUp
                    ? 'You revealed the answer.'
                    : 'All guesses used.'}{' '}
                Hints used: {playState.hints.length}.
              </p>
              <a
                className="encore-focus-ring"
                href={`https://www.gbif.org/species/${puzzle.targetId}`}
                target="_blank"
                rel="noreferrer"
              >
                Explore this species on GBIF
              </a>
            </div>
          )}
          <p className="kinship-feedback" role="status" aria-live="polite">
            {message || resultMessage}
          </p>
          <div className="kinship-clue" role="status" aria-live="polite">
            <span>Closest revealed group</span>
            <strong>{best.name}</strong>
            <small>
              {best.rank} / {puzzle.maxGuesses - playState.guesses.length} guesses left /{' '}
              {playState.hints.length} {playState.hints.length === 1 ? 'hint' : 'hints'}
            </small>
            <p>
              Follow the green branch. Each shared group brings you closer to the mystery species.
            </p>
          </div>
          {playState.guesses.length > 0 && (
            <div className="kinship-history-feed" aria-label="Previous guesses summary">
              <div className="kinship-history-feed__header">
                <span className="kinship-history-feed__title">Guesses Made</span>
                <span className="kinship-history-feed__badge">
                  {playState.guesses.length} / {puzzle.maxGuesses}
                </span>
              </div>
              <ul className="kinship-history-feed__list">
                {playState.guesses.map((guess, index) => {
                  const animal = getGuessedAnimal(playState, guess.animalId);
                  const taxon = getTaxon(guess.sharedTaxonId);
                  return (
                    <li key={guess.animalId} className="kinship-history-feed__item">
                      <button
                        type="button"
                        className="kinship-history-feed__btn encore-focus-ring"
                        onClick={() => setInspectedAnimalId(animal.id)}
                        title={`Inspect details for ${animal.name}`}
                      >
                        <span className="kinship-history-feed__num">#{index + 1}</span>
                        <div className="kinship-history-feed__info">
                          <strong>{animal.name}</strong>
                          <small>
                            {guess.correct ? 'Target species' : `${taxon.rank} ${taxon.name}`}
                          </small>
                        </div>
                        <span
                          className={`kinship-history-feed__status ${guess.correct ? 'kinship-history-feed__status--won' : ''}`}
                        >
                          {guess.correct ? 'Solved' : taxon.rank}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
          <div className="kinship-trail" aria-label="Known classification">
            {known.map((key) => (
              <span key={key}>{getTaxon(key).name}</span>
            ))}
          </div>
          {playing && (
            <div className="kinship-give-up">
              {confirmGiveUp ? (
                <>
                  <p>Reveal the animal and end this round?</p>
                  <button
                    type="button"
                    className="kinship-button encore-focus-ring"
                    {...buttonProps('confirm')}
                  >
                    Reveal and finish
                  </button>
                  <button
                    type="button"
                    className="kinship-button encore-focus-ring"
                    {...buttonProps('cancel')}
                  >
                    Keep playing
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="kinship-button encore-focus-ring"
                  {...buttonProps('give-up')}
                >
                  Give up
                </button>
              )}
              {!nextHint(playState) && (
                <small>All classification hints revealed. Find the exact species.</small>
              )}
            </div>
          )}
        </aside>
        <section className="kinship-diagram" aria-label="Animal relationships">
          <div className="kinship-view-controls" role="group" aria-label="Feedback view">
            <button
              type="button"
              aria-pressed={view === 'tree'}
              className="kinship-button encore-focus-ring"
              {...buttonProps('tree')}
            >
              Tree
            </button>
            <button
              type="button"
              aria-pressed={view === 'table'}
              className="kinship-button encore-focus-ring"
              {...buttonProps('table')}
            >
              Table
            </button>
            <span>
              {playState.guesses.length
                ? `${playState.guesses.length} species explored`
                : 'Your first branch starts here'}
            </span>
          </div>
          {view === 'tree' ? (
            <KinshipTree ref={tree} state={playState} buttonProps={buttonProps} />
          ) : (
            <div className="kinship-table-wrap">
              <table className="kinship-table">
                <caption>Guess history</caption>
                <thead>
                  <tr>
                    <th scope="col">Guess</th>
                    <th scope="col">Animal</th>
                    <th scope="col">Closest shared group</th>
                  </tr>
                </thead>
                <tbody>
                  {playState.guesses.map((guess, index) => (
                    <tr key={guess.animalId}>
                      <td>{index + 1}</td>
                      <th scope="row">
                        <button
                          type="button"
                          className="kinship-table-animal-btn encore-focus-ring"
                          onClick={() => setInspectedAnimalId(guess.animalId)}
                          title={`Inspect details for ${getGuessedAnimal(playState, guess.animalId).name}`}
                        >
                          {getGuessedAnimal(playState, guess.animalId).name}
                        </button>
                      </th>
                      <td>
                        {getTaxon(guess.sharedTaxonId).name}
                        <small>
                          {getTaxon(guess.sharedTaxonId).rank}
                          {guess.correct ? ' / found' : ''}
                        </small>
                      </td>
                    </tr>
                  ))}
                  {!playState.guesses.length && (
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
      {revealSolution && playing && <p>Developer answer: {getAnimal(puzzle.targetId).name}</p>}
      {inspectedAnimalId && (
        <TaxonDetailModal
          node={{
            id: inspectedAnimalId,
            name: getGuessedAnimal(playState, inspectedAnimalId).name,
            commonName: getGuessedAnimal(playState, inspectedAnimalId).name,
            scientificName: getGuessedAnimal(playState, inspectedAnimalId).scientificName,
            rank: 'species',
            guessed: true,
            isTarget: inspectedAnimalId === puzzle.targetId && playState.status !== 'playing',
          }}
          onClose={() => setInspectedAnimalId(null)}
        />
      )}
      <p className="kinship-source">
        Classifications:{' '}
        <a
          className="encore-focus-ring"
          href={LIBRARY_MANIFEST.sourceUrl}
          target="_blank"
          rel="noreferrer"
        >
          {LIBRARY_MANIFEST.source}
        </a>{' '}
        ({LIBRARY_MANIFEST.license}). Library frozen {LIBRARY_MANIFEST.retrieved}. Species without
        common names use scientific names. Only available ranks are shown.
      </p>
    </div>
  );
}
