import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import {
  getFeedback,
  getSearchableSpecies,
  type GuessFeedback,
  type PokeGuessMove,
  type PokeGuessPlayState,
  type PokeGuessPuzzle,
} from '@encore/game-pokeguess';
import type { GameBoardProps } from './registry.js';
import './pokeguess-board.css';

interface SearchResult {
  id: string;
  name: string;
  num: number;
}

function rankMatches(query: string, species: SearchResult): number {
  const q = query.toLowerCase();
  const name = species.name.toLowerCase();
  if (name === q) return 0;
  if (name.startsWith(q)) return 1;
  if (name.includes(q)) return 2;
  if (species.id.startsWith(q)) return 3;
  if (String(species.num) === q.replace(/^#/, '')) return 0;
  return 9;
}

export function PokeGuessBoard({
  puzzle,
  playState,
  onMove,
  onHelpVisibilityChange,
  date,
  rejectReason,
}: GameBoardProps) {
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<SearchResult[]>([]);
  const [activeSuggestion, setActiveSuggestion] = useState(-1);
  const [showHelp, setShowHelp] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const helpId = useId();

  const pokePuzzle = puzzle as PokeGuessPuzzle;
  const pokeState = playState as PokeGuessPlayState;
  const feedback = useMemo(
    () => (pokePuzzle && pokeState ? getFeedback(pokePuzzle, pokeState) : []),
    [pokePuzzle, pokeState],
  );

  const allSpecies = useRef<SearchResult[]>([]);

  useEffect(() => {
    allSpecies.current = getSearchableSpecies();
  }, []);

  useEffect(() => {
    if (!query.trim()) {
      setSuggestions([]);
      return;
    }

    const q = query.trim().toLowerCase();
    const matches = allSpecies.current
      .filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.id.includes(q) ||
          String(s.num) === q.replace(/^#/, ''),
      )
      .sort((a, b) => rankMatches(q, a) - rankMatches(q, b) || a.num - b.num)
      .slice(0, 10);
    setSuggestions(matches);
    setActiveSuggestion(matches.length ? 0 : -1);
  }, [query]);

  const submitGuess = (speciesId: string) => {
    if (pokeState.won) return;

    const move: PokeGuessMove = {
      type: 'guess',
      speciesId,
    };

    const accepted = onMove(move);
    if (accepted === false) {
      setNotice('Already guessed, or that name is not in the National Dex.');
      return;
    }
    setNotice(null);
    setQuery('');
    setSuggestions([]);
    setActiveSuggestion(-1);
    inputRef.current?.focus();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveSuggestion((prev) => Math.min(prev + 1, suggestions.length - 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveSuggestion((prev) => Math.max(prev - 1, 0));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const exact = suggestions.find((s) => s.name.toLowerCase() === query.trim().toLowerCase());
      if (activeSuggestion >= 0 && suggestions[activeSuggestion]) {
        submitGuess(suggestions[activeSuggestion]!.id);
      } else if (exact) {
        submitGuess(exact.id);
      } else if (suggestions.length === 1) {
        submitGuess(suggestions[0]!.id);
      }
    } else if (event.key === 'Escape') {
      setQuery('');
      setSuggestions([]);
      setActiveSuggestion(-1);
    }
  };

  const toggleHelp = () => {
    const next = !showHelp;
    setShowHelp(next);
    onHelpVisibilityChange?.(next);
  };

  const activeId =
    activeSuggestion >= 0 && suggestions[activeSuggestion]
      ? `${listId}-${suggestions[activeSuggestion]!.id}`
      : undefined;

  return (
    <div className="pokeguess-board">
      <div className="pokeguess-header">
        <h2 className="pokeguess-title">Guess that Pokémon</h2>
        <p className="pokeguess-subtitle">
          {pokeState.won
            ? `Found in ${pokeState.guesses.length} guess${pokeState.guesses.length !== 1 ? 'es' : ''}`
            : `${pokeState.guesses.length} guess${pokeState.guesses.length !== 1 ? 'es' : ''}${date ? ` · ${date}` : ''}`}
        </p>
        <button
          type="button"
          className="pokeguess-help-button encore-focus-ring"
          onClick={toggleHelp}
          aria-expanded={showHelp}
          aria-controls={helpId}
        >
          {showHelp ? 'Hide help' : 'How to play'}
        </button>
      </div>

      {showHelp ? (
        <div className="pokeguess-help" id={helpId}>
          <p>Search the full National Dex (#1-1025) and guess the daily Pokémon.</p>
          <p>Each guess shows which attributes match the target:</p>
          <ul>
            <li>
              <strong>Generation:</strong> games 1-9
            </li>
            <li>
              <strong>Type:</strong> primary and secondary types
            </li>
            <li>
              <strong>Color:</strong> Pokédex color
            </li>
            <li>
              <strong>Evo:</strong> base, stage 1, or stage 2+
            </li>
          </ul>
          <p>Green matches the target. Red does not. Regional forms count as their base species.</p>
        </div>
      ) : null}

      {!pokeState.won ? (
        <div className="pokeguess-input-section">
          <label className="pokeguess-search-label" htmlFor={`${listId}-input`}>
            Search Pokémon
          </label>
          <div className="pokeguess-search">
            <input
              id={`${listId}-input`}
              ref={inputRef}
              type="text"
              className="pokeguess-search-input encore-focus-ring"
              placeholder="Type a name or number"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={handleKeyDown}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              role="combobox"
              aria-autocomplete="list"
              aria-expanded={suggestions.length > 0}
              aria-controls={listId}
              aria-activedescendant={activeId}
            />
            {suggestions.length > 0 ? (
              <ul className="pokeguess-suggestions" id={listId} role="listbox">
                {suggestions.map((s, i) => (
                  <li key={s.id} role="presentation">
                    <button
                      type="button"
                      id={`${listId}-${s.id}`}
                      role="option"
                      aria-selected={i === activeSuggestion}
                      className={`pokeguess-suggestion${i === activeSuggestion ? ' is-active' : ''}`}
                      onClick={() => submitGuess(s.id)}
                    >
                      <span className="pokeguess-suggestion-num">#{s.num}</span>
                      <span className="pokeguess-suggestion-name">{s.name}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </div>
      ) : null}

      {rejectReason || notice ? (
        <p className="pokeguess-notice" role="status">
          {rejectReason ?? notice}
        </p>
      ) : null}

      <div className="pokeguess-feedback-list">
        {feedback.length === 0 && !pokeState.won ? (
          <p className="pokeguess-empty">Start typing to search and make your first guess.</p>
        ) : null}

        {feedback.map((item: GuessFeedback, index: number) => (
          <div
            key={`${item.speciesId}-${index}`}
            className={`pokeguess-guess${item.correct ? ' is-correct' : ''}`}
          >
            <div className="pokeguess-guess-header">
              <span className="pokeguess-guess-name">{item.name}</span>
              {item.correct ? <span className="pokeguess-correct-badge">Correct</span> : null}
            </div>

            <div className="pokeguess-attributes">
              <div className={`pokeguess-attr ${item.matches.generation ? 'is-match' : 'is-miss'}`}>
                <span className="pokeguess-attr-label">Gen</span>
                <span className="pokeguess-attr-value">{item.generation}</span>
              </div>

              <div className={`pokeguess-attr ${item.matches.types ? 'is-match' : 'is-miss'}`}>
                <span className="pokeguess-attr-label">Type</span>
                <span className="pokeguess-attr-value">{item.types.join('/')}</span>
              </div>

              <div className={`pokeguess-attr ${item.matches.color ? 'is-match' : 'is-miss'}`}>
                <span className="pokeguess-attr-label">Color</span>
                <span className="pokeguess-attr-value">{item.color}</span>
              </div>

              <div
                className={`pokeguess-attr ${item.matches.evolutionStage ? 'is-match' : 'is-miss'}`}
              >
                <span className="pokeguess-attr-label">Evo</span>
                <span className="pokeguess-attr-value">
                  {item.evolutionStage === 0 ? 'Base' : `Stage ${item.evolutionStage}`}
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
