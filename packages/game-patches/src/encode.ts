import type { PatchesClue, PatchesPuzzle, ShapeClass } from './types.js';
import { GENERATOR_VERSION, MIN_DECODE_VERSION } from './types.js';

const SHAPE_TO_CHAR: Record<ShapeClass, string> = {
  square: 's',
  wide: 'w',
  tall: 't',
  any: 'a',
};

const CHAR_TO_SHAPE: Record<string, ShapeClass> = {
  s: 'square',
  w: 'wide',
  t: 'tall',
  a: 'any',
};

function encodeClue(clue: PatchesClue): string {
  const size = clue.size == null ? '-' : String(clue.size);
  return `${clue.cell}:${size}:${SHAPE_TO_CHAR[clue.shape]}`;
}

function decodeClue(raw: string): PatchesClue {
  const parts = raw.split(':');
  if (parts.length !== 3) throw new Error(`Bad clue token: ${raw}`);
  const cell = Number(parts[0]);
  if (!Number.isInteger(cell) || cell < 0) throw new Error(`Bad clue cell: ${raw}`);
  const size = parts[1] === '-' ? null : Number(parts[1]);
  if (size != null && (!Number.isInteger(size) || size < 1)) {
    throw new Error(`Bad clue size: ${raw}`);
  }
  const shape = CHAR_TO_SHAPE[parts[2]!];
  if (!shape) throw new Error(`Bad clue shape: ${raw}`);
  return { cell, size, shape };
}

/**
 * Compact text encoding: `P{ver}|{n}|{clue;clue;…}`
 * Each clue: `cell:sizeOr-:shapeLetter`
 */
export function encode(puzzle: PatchesPuzzle): string {
  if (puzzle.rows !== puzzle.cols) {
    throw new Error('Patches v1 encoding requires square grids');
  }
  const body = puzzle.clues.map(encodeClue).join(';');
  return `P${puzzle.version}|${puzzle.rows}|${body}`;
}

export function decode(encoded: string): PatchesPuzzle {
  const parts = encoded.split('|');
  if (parts.length !== 3 || !parts[0]!.startsWith('P')) {
    throw new Error('Invalid Patches encoding');
  }
  const version = Number(parts[0]!.slice(1));
  if (!Number.isInteger(version) || version < MIN_DECODE_VERSION || version > GENERATOR_VERSION) {
    throw new Error(`Unsupported Patches version ${version}`);
  }
  const n = Number(parts[1]);
  if (!Number.isInteger(n) || n < 2 || n > 16) {
    throw new Error(`Invalid Patches size ${n}`);
  }
  const clueRaw = parts[2]!;
  if (!clueRaw) throw new Error('Patches puzzle needs clues');
  const clues = clueRaw.split(';').map(decodeClue);
  const cells = new Set<number>();
  for (const clue of clues) {
    if (clue.cell >= n * n) throw new Error(`Clue cell out of range: ${clue.cell}`);
    if (cells.has(clue.cell)) throw new Error(`Duplicate clue cell: ${clue.cell}`);
    cells.add(clue.cell);
  }
  return { rows: n, cols: n, clues, version };
}
