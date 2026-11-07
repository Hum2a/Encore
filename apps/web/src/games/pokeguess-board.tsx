import { useEffect, useState, useRef, type KeyboardEvent } from 'react';
import {
  getFeedback,
  getSearchableSpecies,
  type PokeGuessPuzzle,
  type PokeGuessPlayState,
  type PokeGuessMove,
  type GuessFeedback,
} from '@encore/game-pokeguess';
import type { GameBoardProps } from './registry.js';

interface SearchResult {
  id: string;
  name: string;
  num: number;
}

export function PokeGuessBoard({ puzzle, playState, onMove }: GameBoardProps) {
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<SearchResult[]>([]);
  const [activeSuggestion, setActiveSuggestion] = useState(-1);
  const [showHelp, setShowHelp] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  
  const pokePuzzle = puzzle as PokeGuessPuzzle;
  const pokeState = playState as PokeGuessPlayState;
  const feedback = getFeedback(pokePuzzle, pokeState);
  
  const allSpecies = useRef<SearchResult[]>([]);
  
  useEffect(() => {
    allSpecies.current = getSearchableSpecies();
  }, []);
  
  useEffect(() => {
    if (!query.trim()) {
      setSuggestions([]);
      return;
    }
    
    const q = query.toLowerCase();
    const matches = allSpecies.current
      .filter(s => s.name.toLowerCase().includes(q))
      .slice(0, 10);
    setSuggestions(matches);
    setActiveSuggestion(-1);
  }, [query]);
  
  const submitGuess = (speciesId: string) => {
    if (pokeState.won) return;
    
    const move: PokeGuessMove = {
      type: 'guess',
      speciesId,
    };
    
    onMove(move);
    setQuery('');
    setSuggestions([]);
    setActiveSuggestion(-1);
    inputRef.current?.focus();
  };
  
  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveSuggestion(prev => 
        Math.min(prev + 1, suggestions.length - 1)
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveSuggestion(prev => Math.max(prev - 1, -1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (activeSuggestion >= 0 && suggestions[activeSuggestion]) {
        submitGuess(suggestions[activeSuggestion]!.id);
      } else if (suggestions.length === 1) {
        submitGuess(suggestions[0]!.id);
      }
    } else if (e.key === 'Escape') {
      setQuery('');
      setSuggestions([]);
    }
  };
  
  return (
    <div className="pokeguess-board">
      <div className="pokeguess-header">
        <h2 className="pokeguess-title">Guess that Pokémon!</h2>
        <p className="pokeguess-subtitle">
          {pokeState.won 
            ? '🎉 You got it!'
            : `${pokeState.guesses.length} guess${pokeState.guesses.length !== 1 ? 'es' : ''}`
          }
        </p>
        <button
          type="button"
          className="pokeguess-help-button"
          onClick={() => setShowHelp(!showHelp)}
        >
          {showHelp ? 'Hide' : 'Show'} Help
        </button>
      </div>
      
      {showHelp && (
        <div className="pokeguess-help">
          <p>Search and guess Pokémon from the full National Dex (#1-1025).</p>
          <p>After each guess, see which attributes match the target:</p>
          <ul>
            <li><strong>Generation:</strong> Which game generation (1-9)</li>
            <li><strong>Type(s):</strong> Primary and secondary types</li>
            <li><strong>Color:</strong> Pokédex color category</li>
            <li><strong>Evolution:</strong> Base, Stage 1, or Stage 2+</li>
          </ul>
          <p>Green = match, Red = no match. Keep guessing until you find it!</p>
        </div>
      )}
      
      {!pokeState.won && (
        <div className="pokeguess-input-section">
          <div className="pokeguess-search">
            <input
              ref={inputRef}
              type="text"
              className="pokeguess-search-input"
              placeholder="Search Pokémon..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleKeyDown}
              autoFocus
              autoComplete="off"
            />
            {suggestions.length > 0 && (
              <ul className="pokeguess-suggestions">
                {suggestions.map((s, i) => (
                  <li key={s.id}>
                    <button
                      type="button"
                      className={`pokeguess-suggestion ${i === activeSuggestion ? 'active' : ''}`}
                      onClick={() => submitGuess(s.id)}
                    >
                      <span className="pokeguess-suggestion-num">#{s.num}</span>
                      <span className="pokeguess-suggestion-name">{s.name}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
      
      <div className="pokeguess-feedback-list">
        {feedback.length === 0 && !pokeState.won && (
          <p className="pokeguess-empty">Start typing to search and make your first guess!</p>
        )}
        
        {feedback.map((f: GuessFeedback, i: number) => (
          <div key={i} className={`pokeguess-guess ${f.correct ? 'correct' : ''}`}>
            <div className="pokeguess-guess-header">
              <span className="pokeguess-guess-name">{f.name}</span>
              {f.correct && <span className="pokeguess-correct-badge">✓ Correct!</span>}
            </div>
            
            <div className="pokeguess-attributes">
              <div className={`pokeguess-attr ${f.matches.generation ? 'match' : 'no-match'}`}>
                <span className="pokeguess-attr-label">Gen</span>
                <span className="pokeguess-attr-value">{f.generation}</span>
              </div>
              
              <div className={`pokeguess-attr ${f.matches.types ? 'match' : 'no-match'}`}>
                <span className="pokeguess-attr-label">Type</span>
                <span className="pokeguess-attr-value">{f.types.join('/')}</span>
              </div>
              
              <div className={`pokeguess-attr ${f.matches.color ? 'match' : 'no-match'}`}>
                <span className="pokeguess-attr-label">Color</span>
                <span className="pokeguess-attr-value">{f.color}</span>
              </div>
              
              <div className={`pokeguess-attr ${f.matches.evolutionStage ? 'match' : 'no-match'}`}>
                <span className="pokeguess-attr-label">Evo</span>
                <span className="pokeguess-attr-value">
                  {f.evolutionStage === 0 ? 'Base' : `Stage ${f.evolutionStage}`}
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>
      
      {pokeState.won && (
        <div className="pokeguess-win">
          <p>Found it in {pokeState.guesses.length} guess{pokeState.guesses.length !== 1 ? 'es' : ''}!</p>
          <button
            type="button"
            className="pokeguess-share-button"
            onClick={() => {
              const text = `Guess that Pokémon ${new Date().toISOString().slice(0, 10)}\n${pokeState.guesses.length} guess${pokeState.guesses.length !== 1 ? 'es' : ''}\nhttps://encore.casa/pokeguess`;
              navigator.clipboard?.writeText(text);
              alert('Copied to clipboard!');
            }}
          >
            Share Result
          </button>
        </div>
      )}
    </div>
  );
}
