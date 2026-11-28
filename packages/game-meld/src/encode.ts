import { addTile, multiplyTile, numberTile, tileKey } from './tiles.js';
import {
  GENERATOR_VERSION,
  MIN_DECODE_VERSION,
  type MeldCell,
  type MeldPuzzle,
} from './types.js';

/** `M1|3|1 1 8 . 2 4 4 2 2` - version, size, row-major cells. */
export function encode(puzzle: MeldPuzzle): string {
  const cells = puzzle.cells.map((cell) => (cell ? tileKey(cell) : '.')).join(' ');
  return `M${puzzle.version}|${puzzle.size}|${cells}`;
}

function parseCell(token: string): MeldCell {
  if (token === '.') return null;
  const number = /^(\d{1,4})$/.exec(token);
  if (number) {
    const value = Number(number[1]);
    if (value < 1) throw new Error('Invalid Meld tile value');
    return numberTile(value);
  }
  const add = /^\+(\d{1,3})$/.exec(token);
  if (add) {
    const value = Number(add[1]);
    if (value < 1) throw new Error('Invalid Meld wildcard amount');
    return addTile(value);
  }
  const multiply = /^x(\d{1,3})$/.exec(token);
  if (multiply) {
    const value = Number(multiply[1]);
    if (value < 2) throw new Error('Invalid Meld wildcard factor');
    return multiplyTile(value);
  }
  throw new Error(`Invalid Meld cell: ${token}`);
}

export function decode(encoded: string): MeldPuzzle {
  const match = /^M(\d+)\|(\d+)\|(.+)$/.exec(encoded.trim());
  if (!match) throw new Error('Invalid Meld puzzle encoding');
  const version = Number(match[1]);
  if (version < MIN_DECODE_VERSION || version > GENERATOR_VERSION + 5) {
    throw new Error(`Unsupported Meld version ${version}`);
  }
  const size = Number(match[2]);
  if (!Number.isInteger(size) || size < 3 || size > 8) {
    throw new Error('Invalid Meld board size');
  }
  const tokens = match[3]!.split(' ');
  if (tokens.length !== size * size) throw new Error('Invalid Meld cell count');
  const cells = tokens.map(parseCell);
  if (cells.every((cell) => cell === null)) throw new Error('Empty Meld board');
  return { version, size, cells };
}
