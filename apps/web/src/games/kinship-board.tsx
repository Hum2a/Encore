import {
  ANIMALS,
  TAXONOMY_SOURCE,
  getAnimal,
  getTaxon,
  nextHint,
  revealedLineage,
  resolveAnimalName,
  searchAnimals,
  type KinshipMove,
  type KinshipPlayState,
  type KinshipPuzzle,
} from '@encore/game-kinship';
import { usePointerInput } from '@encore/ui-kit';
import { useId, useMemo, useRef, useState } from 'react';
import './kinship-board.css';

import { KinshipSvgTree, TaxonDetailModal } from './kinship-tree';

interface KinshipBoardProps {
  puzzle: KinshipPuzzle;
  playState: KinshipPlayState;
  onMove: (move: KinshipMove) => boolean | void;
  solved: boolean;
  assistive?: boolean;
  revealSolution?: boolean;
}

export function KinshipBoard({
  puzzle,
  playState,
  onMove,
  assistive,
  revealSolution,
}: KinshipBoardProps) {
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [active, setActive] = useState(-1);
  const [message, setMessage] = useState('');
  const [view, setView] = useState<'tree' | 'table'>('tree');
  const [confirmGiveUp, setConfirmGiveUp] = useState(false);
  const [inspectedAnimalId, setInspectedAnimalId] = useState<string | null>(null);
  const guessedIds = useMemo(
    () => new Set(playState.guesses.map((guess) => guess.animalId)),
    [playState.guesses],
  );
  const suggestions = useMemo(
    () => (selectedId ? [] : searchAnimals(query).filter((animal) => !guessedIds.has(animal.id))),
    [query, selectedId, guessedIds],
  );
  const resolvedAnimal = useMemo(() => {
    if (selectedId) return getAnimal(selectedId);
    return resolveAnimalName(query);
  }, [selectedId, query]);
  const isAlreadyGuessed = Boolean(resolvedAnimal && guessedIds.has(resolvedAnimal.id));
  const guessedIndex = useMemo(() => {
    if (!resolvedAnimal) return -1;
    return playState.guesses.findIndex((g) => g.animalId === resolvedAnimal.id);
  }, [resolvedAnimal, playState.guesses]);
  const playing = playState.status === 'playing';
  const known = revealedLineage(playState);
  const best = getTaxon(known[known.length - 1]!);
  const latest = playState.guesses[playState.guesses.length - 1];
  const resultMessage = latest
    ? `${getAnimal(latest.animalId).name}: ${latest.correct ? 'found the mystery animal' : `shares ${getTaxon(latest.sharedTaxonId).rank} ${getTaxon(latest.sharedTaxonId).name}`}.`
    : 'Search for an animal to make your first guess.';

  function choose(animalId: string) {
    if (guessedIds.has(animalId)) return;
    setSelectedId(animalId);
    setQuery(getAnimal(animalId).name);
    setActive(-1);
    setMessage('');
    input.current?.focus();
  }
  function submit() {
    if (!playing) return;
    const animal = selectedId ? getAnimal(selectedId) : resolveAnimalName(query);
    if (!animal) {
      setMessage(
        'Choose a species from the suggestions. Some names refer to more than one animal.',
      );
      return;
    }
    if (guessedIds.has(animal.id)) {
      const idx = playState.guesses.findIndex((guess) => guess.animalId === animal.id);
      setMessage(
        `You have already guessed ${animal.name} (Guess #${idx + 1}). Try another species.`,
      );
      return;
    }
    if (onMove({ type: 'guess', animalId: animal.id }) === false) {
      setMessage('That guess was not accepted.');
      return;
    }
    setQuery('');
    setSelectedId(null);
    setActive(-1);
    setMessage('');
    input.current?.focus();
  }
  function action(value: string) {
    if (value.startsWith('select:')) {
      choose(value.slice(7));
      return;
    }
    if (value === 'guess') submit();
    if (value === 'tree' || value === 'table') setView(value);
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
      if (event.type === 'pointercancel') return;
      if (path[0]?.row !== cell.row) return;
      const button =
        root.current?.querySelectorAll<HTMLButtonElement>('[data-kinship-action]')[cell.row];
      if (button && !button.disabled) action(button.dataset.kinshipAction!);
    },
  });
  const buttonProps = (value: string) => ({
    'data-kinship-action': value,
    // Native keyboard and assistive activation share the same action dispatcher.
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
      <div className="kinship-board__layout">
        {/* Controls, Search, Clue & History Sidebar */}
        <aside
          className="kinship-pane kinship-pane--controls"
          aria-label="Game controls and clue panel"
        >
          <div className="kinship-intro">
            <p className="kinship-eyebrow">Explore the animal family tree</p>
            <h2>
              {playing
                ? 'Who is hiding on this branch?'
                : playState.status === 'won'
                  ? 'A family resemblance.'
                  : 'Meet the mystery animal.'}
            </h2>
            <p>
              Every guess reveals your closest shared classification. Find the species in{' '}
              {puzzle.maxGuesses} guesses.
            </p>
          </div>

          {playing ? (
            <div className="kinship-search">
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
                  placeholder="Try lion, frog or Apis mellifera"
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
                    setSelectedId(null);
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
                      if (active >= 0 && suggestions[active]) choose(suggestions[active]!.id);
                      else if (!isAlreadyGuessed) submit();
                      else {
                        setMessage(
                          `You have already guessed ${resolvedAnimal?.name} (Guess #${guessedIndex + 1}). Try another species.`,
                        );
                      }
                    } else if (event.key === 'Escape') {
                      setQuery('');
                      setSelectedId(null);
                      setActive(-1);
                    }
                  }}
                />
                <button
                  type="button"
                  className="encore-shell-action kinship-button encore-focus-ring"
                  disabled={!query.trim() || isAlreadyGuessed}
                  title={isAlreadyGuessed ? 'This animal has already been guessed' : undefined}
                  {...buttonProps('guess')}
                >
                  Guess
                </button>
              </div>
              <p id={`${id}-search-help`} className="kinship-search-help">
                {ANIMALS.length - playState.guesses.length} remaining species. Common and scientific
                names welcome. Use arrow keys to choose, then Enter.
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
                      <i>{animal.scientificName}</i>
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
            </div>
          ) : (
            <div className="kinship-answer" role="status">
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

          <p className="kinship-feedback" id={`${id}-feedback`} role="status" aria-live="polite">
            {message || resultMessage}
          </p>

          <div className="kinship-clue" role="status" aria-live="polite">
            <span>Closest revealed group</span>
            <strong>{best.name}</strong>
            <small>
              {best.rank} / {puzzle.maxGuesses - playState.guesses.length} guesses left /{' '}
              {playState.hints.length} hints
            </small>
          </div>

          {/* Previous Guesses Summary Trail */}
          {playState.guesses.length > 0 && (
            <div className="kinship-history-feed" aria-label="Previous guesses summary">
              <div className="kinship-history-feed__header">
                <span className="kinship-history-feed__title">Guesses Made</span>
                <span className="kinship-history-feed__badge">
                  {playState.guesses.length} / {puzzle.maxGuesses}
                </span>
              </div>
              <ul className="kinship-history-feed__list">
                {playState.guesses.map((g, idx) => {
                  const animal = getAnimal(g.animalId);
                  const taxon = getTaxon(g.sharedTaxonId);
                  return (
                    <li key={g.animalId} className="kinship-history-feed__item">
                      <button
                        type="button"
                        className="kinship-history-feed__btn encore-focus-ring"
                        onClick={() => setInspectedAnimalId(animal.id)}
                        title={`Inspect details for ${animal.name}`}
                      >
                        <span className="kinship-history-feed__num">#{idx + 1}</span>
                        <div className="kinship-history-feed__info">
                          <strong>{animal.name}</strong>
                          <small>
                            {g.correct ? 'Target species' : `${taxon.rank} ${taxon.name}`}
                          </small>
                        </div>
                        <span
                          className={`kinship-history-feed__status ${g.correct ? 'kinship-history-feed__status--won' : ''}`}
                        >
                          {g.correct ? 'Solved' : taxon.rank}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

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

          {revealSolution && playing && <p>Developer answer: {getAnimal(puzzle.targetId).name}</p>}
        </aside>

        {/* Cladogram & Table View Stage */}
        <section className="kinship-pane kinship-pane--stage" aria-label="Evolutionary tree view">
          <div className="kinship-stage-header">
            <div className="kinship-stage-title">
              <h3>{view === 'tree' ? 'Phylogenetic Cladogram' : 'Guess History Table'}</h3>
              <small>
                {view === 'tree'
                  ? 'Interactive evolutionary hierarchy showing shared divergences'
                  : 'Tabular comparison of species and taxonomic classifications'}
              </small>
            </div>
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
            </div>
          </div>

          {view === 'tree' ? (
            <KinshipSvgTree state={playState} />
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
                  {playState.guesses.map((guess, index) => {
                    const animal = getAnimal(guess.animalId);
                    return (
                      <tr key={guess.animalId}>
                        <td>{index + 1}</td>
                        <th scope="row">
                          <button
                            type="button"
                            className="kinship-table-animal-btn encore-focus-ring"
                            onClick={() => setInspectedAnimalId(animal.id)}
                            title={`Inspect details for ${animal.name}`}
                          >
                            {animal.name}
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
                    );
                  })}
                  {!playState.guesses.length && (
                    <tr>
                      <td colSpan={3}>Your guesses will appear here.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          <p className="kinship-source">
            Classifications:{' '}
            <a
              className="encore-focus-ring"
              href={TAXONOMY_SOURCE.url}
              target="_blank"
              rel="noreferrer"
            >
              {TAXONOMY_SOURCE.name}
            </a>{' '}
            ({TAXONOMY_SOURCE.license}). Frozen {TAXONOMY_SOURCE.retrieved}. Only available ranks
            are shown; classifications can differ between sources.
          </p>
        </section>
      </div>

      {inspectedAnimalId && (
        <TaxonDetailModal
          node={{
            id: inspectedAnimalId,
            name: getAnimal(inspectedAnimalId).name,
            commonName: getAnimal(inspectedAnimalId).name,
            scientificName: getAnimal(inspectedAnimalId).scientificName,
            rank: 'species',
            guessed: true,
            isTarget: inspectedAnimalId === puzzle.targetId && playState.status !== 'playing',
          }}
          onClose={() => setInspectedAnimalId(null)}
        />
      )}
    </div>
  );
}
