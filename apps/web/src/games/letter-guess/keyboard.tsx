import type { KeyboardKeyState } from '@encore/game-glyph';
import type { MouseEvent } from 'react';
import { letterGuessKeyClass } from './classes.js';
import { LETTER_GUESS_KEYBOARD_ROWS } from './constants.js';
import './glyph-day.css';

export type LetterGuessKeyboardProps = {
  readonly keyStates: Readonly<Partial<Record<string, KeyboardKeyState>>>;
  /** Letters that can still occur twice get a double pip. */
  readonly repeatLetters?: ReadonlySet<string>;
  readonly disabled: boolean;
  readonly onType: (letter: string) => void;
  readonly onSubmit: () => void;
  readonly onBackspace: () => void;
};

/** On-screen QWERTY chrome shared by Glyph and future letter-guess siblings. */
export function LetterGuessKeyboard({
  keyStates,
  repeatLetters,
  disabled,
  onType,
  onSubmit,
  onBackspace,
}: LetterGuessKeyboardProps) {
  const send = (fn: () => void, event?: MouseEvent<HTMLButtonElement>) => {
    fn();
    event?.currentTarget.blur();
  };

  return (
    <div className="glyph-keyboard" role="group" aria-label="Letter keyboard">
      {LETTER_GUESS_KEYBOARD_ROWS.map((row, i) => (
        <div key={i} className="glyph-keyboard__row">
          {row.map((key) => {
            if (key === 'ENTER') {
              return (
                <button
                  key={key}
                  type="button"
                  className="glyph-key glyph-key--wide encore-focus-ring"
                  onClick={(event) => send(onSubmit, event)}
                  disabled={disabled}
                >
                  Enter
                </button>
              );
            }
            if (key === 'BACK') {
              return (
                <button
                  key={key}
                  type="button"
                  className="glyph-key glyph-key--wide encore-focus-ring"
                  onClick={(event) => send(onBackspace, event)}
                  disabled={disabled}
                  aria-label="Backspace"
                >
                  Back
                </button>
              );
            }
            const mark = keyStates[key];
            const repeat = repeatLetters?.has(key) ?? false;
            const aria = [
              mark === 'conflict' ? `${key}, conflict across boards` : null,
              repeat ? (mark === 'conflict' ? 'can repeat' : `${key}, can repeat`) : null,
            ]
              .filter(Boolean)
              .join(', ');
            return (
              <button
                key={key}
                type="button"
                className={letterGuessKeyClass(mark, repeat)}
                onClick={(event) => send(() => onType(key), event)}
                disabled={disabled}
                aria-label={aria || undefined}
              >
                {key}
                {repeat ? (
                  <span className="glyph-key__pips" aria-hidden="true">
                    <i />
                    <i />
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
