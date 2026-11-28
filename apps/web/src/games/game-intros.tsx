import { useEffect, useId, useRef, useState, type ComponentType } from 'react';
import { ATLAS_CONTINENT_GAMES } from '@encore/game-atlas';
import { latestChallenge } from '@encore/game-summit/challenges';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import type { PlayerCatalogEntry } from './registry.js';

export type GameIntro = {
  /** Genre kinship without third-party product names (IP). */
  familiar: string;
  steps: readonly string[];
  Diagram: ComponentType<{ size?: number }>;
};

function Cell({
  x,
  y,
  size,
  fill,
  stroke = 'var(--encore-border)',
  children,
}: {
  x: number;
  y: number;
  size: number;
  fill?: string;
  stroke?: string;
  children?: React.ReactNode;
}) {
  return (
    <g transform={`translate(${x},${y})`}>
      <rect
        width={size}
        height={size}
        rx={2}
        fill={fill ?? 'var(--encore-surface)'}
        stroke={stroke}
        strokeWidth={1}
      />
      {children}
    </g>
  );
}

function GroveDiagram({ size = 64 }: { size?: number }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden className="game-intro-diagram">
      <path
        d="M32 54V28M32 36C24 36 18 28 18 18M32 32C40 32 48 24 50 14"
        fill="none"
        stroke="var(--encore-grove-root)"
        strokeWidth="2"
      />
      <circle cx="18" cy="16" r="4" fill="var(--encore-grove-leaf)" />
      <circle cx="50" cy="12" r="4" fill="var(--encore-grove-leaf)" />
      <circle
        cx="32"
        cy="54"
        r="4"
        fill="var(--encore-surface)"
        stroke="var(--encore-grove-root)"
        strokeWidth="2"
      />
    </svg>
  );
}

function KinshipDiagram({ size = 64 }: { size?: number }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden className="game-intro-diagram">
      <path
        d="M32 8V25M12 43V25H52V43M32 25V52"
        fill="none"
        stroke="var(--encore-accent)"
        strokeWidth="2"
      />
      {[
        [32, 8],
        [12, 43],
        [32, 52],
        [52, 43],
      ].map(([x, y], index) => (
        <circle
          key={index}
          cx={x}
          cy={y}
          r="5"
          fill={index === 2 ? 'var(--encore-accent)' : 'var(--encore-surface)'}
          stroke="var(--encore-accent)"
          strokeWidth="2"
        />
      ))}
    </svg>
  );
}

/** A peak with two battle platforms: your six below, the trainer's above. */
function SummitDiagram({ size = 64 }: { size?: number }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden className="game-intro-diagram">
      <path
        d="M4 50 L24 22 L32 32 L42 16 L60 50 Z"
        fill="var(--encore-surface)"
        stroke="var(--encore-accent)"
        strokeWidth="2"
      />
      <path d="M38 22 L42 16 L46 22 Z" fill="var(--encore-accent)" />
      <ellipse
        cx="44"
        cy="30"
        rx="8"
        ry="2.5"
        fill="none"
        stroke="var(--encore-accent)"
        strokeWidth="1.5"
      />
      <ellipse cx="20" cy="55" rx="10" ry="3" fill="var(--encore-accent)" opacity="0.35" />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <circle
          key={i}
          cx={10 + i * 8.8}
          cy={60}
          r="2"
          fill={i < 4 ? 'var(--encore-accent)' : 'none'}
          stroke="var(--encore-accent)"
          strokeWidth="1"
        />
      ))}
    </svg>
  );
}

function StitchDiagram({ size = 64 }: { size?: number }) {
  const c = size / 4;
  const path = `M ${c * 0.5} ${c * 3.5} L ${c * 0.5} ${c * 1.5} L ${c * 1.5} ${c * 1.5} L ${c * 1.5} ${c * 0.5} L ${c * 2.5} ${c * 0.5} L ${c * 2.5} ${c * 2.5} L ${c * 3.5} ${c * 2.5}`;
  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      width={size}
      height={size}
      aria-hidden
      className="game-intro-diagram"
    >
      {[0, 1, 2, 3].flatMap((r) =>
        [0, 1, 2, 3].map((col) => (
          <Cell
            key={`${r}-${col}`}
            x={col * c}
            y={r * c}
            size={c - 1}
            fill="var(--encore-cell-open)"
          />
        )),
      )}
      <path
        d={path}
        fill="none"
        stroke="var(--encore-accent)"
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {(
        [
          [0.5, 3.5, '1'],
          [1.5, 0.5, '2'],
          [3.5, 2.5, '3'],
        ] as const
      ).map(([cx, cy, n]) => (
        <text
          key={n}
          x={cx * c}
          y={cy * c + 1}
          textAnchor="middle"
          dominantBaseline="middle"
          fontSize={c * 0.45}
          fontWeight={700}
          fill="var(--encore-ink)"
          fontFamily="var(--encore-font-ui)"
        >
          {n}
        </text>
      ))}
    </svg>
  );
}

function QuiltDiagram({ size = 64 }: { size?: number }) {
  const c = size / 4;
  const regions: Array<{ x: number; y: number; w: number; h: number; fill: string }> = [
    { x: 0, y: 0, w: 2, h: 2, fill: 'color-mix(in srgb, var(--encore-accent) 18%, white)' },
    { x: 2, y: 0, w: 2, h: 1, fill: 'color-mix(in srgb, var(--encore-highlight) 22%, white)' },
    { x: 2, y: 1, w: 1, h: 2, fill: 'color-mix(in srgb, var(--encore-success) 16%, white)' },
    { x: 3, y: 1, w: 1, h: 1, fill: 'color-mix(in srgb, var(--encore-focus) 28%, white)' },
    { x: 0, y: 2, w: 2, h: 2, fill: 'color-mix(in srgb, var(--encore-muted) 14%, white)' },
    { x: 2, y: 3, w: 2, h: 1, fill: 'color-mix(in srgb, var(--encore-accent) 12%, white)' },
    { x: 3, y: 2, w: 1, h: 1, fill: 'color-mix(in srgb, var(--encore-highlight) 16%, white)' },
  ];
  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      width={size}
      height={size}
      aria-hidden
      className="game-intro-diagram"
    >
      {regions.map((r, i) => (
        <rect
          key={i}
          x={r.x * c + 0.5}
          y={r.y * c + 0.5}
          width={r.w * c - 1}
          height={r.h * c - 1}
          rx={3}
          fill={r.fill}
          stroke="var(--encore-border)"
          strokeWidth={1}
        />
      ))}
      <circle cx={c} cy={c} r={c * 0.22} fill="var(--encore-accent)" />
      <circle cx={c * 3} cy={c * 0.5} r={c * 0.18} fill="var(--encore-highlight)" />
      <circle cx={c * 2.5} cy={c * 2} r={c * 0.18} fill="var(--encore-success)" />
    </svg>
  );
}

function WeaveDiagram({ size = 64 }: { size?: number }) {
  const letters = ['C', 'A', 'T', '·', 'D', 'O', 'G', '·', '·', '·', '·', '·', '·', '·', '·', '·'];
  const c = size / 4;
  const path = `M ${c * 0.5} ${c * 0.5} L ${c * 2.5} ${c * 0.5} M ${c * 0.5} ${c * 1.5} L ${c * 2.5} ${c * 1.5}`;
  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      width={size}
      height={size}
      aria-hidden
      className="game-intro-diagram"
    >
      {letters.map((ch, i) => {
        const col = i % 4;
        const row = Math.floor(i / 4);
        return (
          <g key={i}>
            <Cell x={col * c} y={row * c} size={c - 1} fill="var(--encore-surface-elevated)" />
            {ch !== '·' ? (
              <text
                x={col * c + c / 2 - 0.5}
                y={row * c + c / 2 + 1}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={c * 0.42}
                fontWeight={600}
                fill="var(--encore-ink)"
                fontFamily="var(--encore-font-ui)"
              >
                {ch}
              </text>
            ) : null}
          </g>
        );
      })}
      <path
        d={path}
        fill="none"
        stroke="var(--encore-accent)"
        strokeWidth={2}
        strokeLinecap="round"
        opacity={0.85}
      />
    </svg>
  );
}

function LatticeDiagram({ size = 64 }: { size?: number }) {
  const cols = 6;
  const c = size / cols;
  const givens = new Map<number, number>([
    [0, 1],
    [2, 4],
    [7, 5],
    [14, 2],
    [20, 6],
    [28, 3],
    [35, 4],
  ]);
  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      width={size}
      height={size}
      aria-hidden
      className="game-intro-diagram"
    >
      {Array.from({ length: 36 }, (_, i) => {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const band = Math.floor(row / 2) * 2 + Math.floor(col / 3);
        const tint =
          band % 2 === 0
            ? 'color-mix(in srgb, var(--encore-accent) 10%, white)'
            : 'var(--encore-surface)';
        const g = givens.get(i);
        return (
          <g key={i}>
            <rect
              x={col * c + 0.4}
              y={row * c + 0.4}
              width={c - 0.8}
              height={c - 0.8}
              fill={tint}
              stroke="var(--encore-border)"
              strokeWidth={0.6}
            />
            {g != null ? (
              <text
                x={col * c + c / 2}
                y={row * c + c / 2 + 0.5}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={c * 0.55}
                fontWeight={700}
                fill="var(--encore-ink)"
                fontFamily="var(--encore-font-ui)"
              >
                {g}
              </text>
            ) : null}
          </g>
        );
      })}
      <path
        d={`M ${c * 3} 0 V ${size} M 0 ${c * 2} H ${size} M 0 ${c * 4} H ${size}`}
        fill="none"
        stroke="var(--encore-ink)"
        strokeWidth={1.4}
        opacity={0.55}
      />
    </svg>
  );
}

function PolarDiagram({ size = 64 }: { size?: number }) {
  const c = size / 4;
  const cells = [1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1];
  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      width={size}
      height={size}
      aria-hidden
      className="game-intro-diagram"
    >
      {cells.map((v, i) => {
        const col = i % 4;
        const row = Math.floor(i / 4);
        return (
          <rect
            key={i}
            x={col * c + 0.5}
            y={row * c + 0.5}
            width={c - 1}
            height={c - 1}
            rx={2}
            fill={v ? 'var(--encore-ink)' : 'var(--encore-surface)'}
            stroke="var(--encore-border)"
          />
        );
      })}
    </svg>
  );
}

function CrestDiagram({ size = 64 }: { size?: number }) {
  const c = size / 4;
  const marks = [
    [0, 1],
    [1, 3],
    [2, 0],
    [3, 2],
  ] as const;
  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      width={size}
      height={size}
      aria-hidden
      className="game-intro-diagram"
    >
      {[0, 1, 2, 3].flatMap((r) =>
        [0, 1, 2, 3].map((col) => (
          <Cell
            key={`${r}-${col}`}
            x={col * c}
            y={r * c}
            size={c - 1}
            fill="var(--encore-surface-elevated)"
          />
        )),
      )}
      {marks.map(([col, row]) => (
        <circle
          key={`${col}-${row}`}
          cx={col * c + c / 2}
          cy={row * c + c / 2}
          r={c * 0.22}
          fill="var(--encore-accent)"
        />
      ))}
    </svg>
  );
}

function RungDiagram({ size = 64 }: { size?: number }) {
  const words = ['COLD', 'CORD', 'CARD', 'WARD', 'WARM'];
  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      width={size}
      height={size}
      aria-hidden
      className="game-intro-diagram"
    >
      {words.map((w, i) => {
        const y = 10 + i * ((size - 16) / 4.2);
        const active = i === 0 || i === words.length - 1;
        return (
          <g key={w}>
            <rect
              x={6}
              y={y - 7}
              width={size - 12}
              height={14}
              rx={7}
              fill={
                active
                  ? 'color-mix(in srgb, var(--encore-accent) 16%, white)'
                  : 'var(--encore-surface)'
              }
              stroke="var(--encore-border)"
            />
            <text
              x={size / 2}
              y={y + 1}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize={9}
              fontWeight={active ? 700 : 500}
              letterSpacing={1.2}
              fill="var(--encore-ink)"
              fontFamily="var(--encore-font-ui)"
            >
              {w}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function GlyphDiagram({ size = 64 }: { size?: number }) {
  const marks = ['C', 'R', 'A', 'N', 'E'];
  const fills = [
    'var(--encore-success)',
    'var(--encore-glyph-present, #c2410c)',
    'var(--encore-surface-elevated)',
    'var(--encore-success)',
    '#3d4454',
  ];
  const inks = ['#fff', '#fff', 'var(--encore-ink)', '#fff', '#f4f6fb'];
  const tile = (size - 8) / 5;
  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      width={size}
      height={size}
      aria-hidden
      className="game-intro-diagram"
    >
      {marks.map((ch, i) => (
        <g key={ch + i}>
          <rect
            x={4 + i * tile}
            y={(size - tile) / 2}
            width={tile - 2}
            height={tile - 2}
            rx={3}
            fill={fills[i]}
            stroke="var(--encore-border)"
          />
          <text
            x={4 + i * tile + (tile - 2) / 2}
            y={size / 2 + 1}
            textAnchor="middle"
            dominantBaseline="middle"
            fontSize={tile * 0.45}
            fontWeight={700}
            fill={inks[i]}
            fontFamily="var(--encore-font-ui)"
          >
            {ch}
          </text>
        </g>
      ))}
    </svg>
  );
}

function NeedleDiagram({ size = 64 }: { size?: number }) {
  const chips = ['Oak', 'Pine', 'Maple', '?'];
  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      width={size}
      height={size}
      aria-hidden
      className="game-intro-diagram"
    >
      {chips.map((label, i) => {
        const col = i % 2;
        const row = Math.floor(i / 2);
        const x = 4 + col * (size / 2);
        const y = 6 + row * (size / 2);
        return (
          <g key={label}>
            <rect
              x={x}
              y={y}
              width={size / 2 - 8}
              height={size / 2 - 14}
              rx={8}
              fill={
                i === 3
                  ? 'color-mix(in srgb, var(--encore-focus) 22%, white)'
                  : 'var(--encore-surface-elevated)'
              }
              stroke="var(--encore-border)"
            />
            <text
              x={x + (size / 2 - 8) / 2}
              y={y + (size / 2 - 14) / 2 + 1}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize={10}
              fontWeight={600}
              fill="var(--encore-ink)"
              fontFamily="var(--encore-font-ui)"
            >
              {label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

const GLYPH_INTRO: GameIntro = {
  familiar: 'Same idea as the daily letter-mark word games you have seen elsewhere.',
  steps: [
    'Type a five-letter word and press Enter.',
    'Teal is the right letter in the right place. Amber is in the word, wrong place.',
    'Use the marks to narrow the hidden word.',
    'Solve before you run out of rows.',
  ],
  Diagram: GlyphDiagram,
};

const BOARD_COUNT_WORDS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'] as const;

function glyphMultiIntro(boardCount: number): GameIntro {
  const word = BOARD_COUNT_WORDS[boardCount - 1] ?? String(boardCount);
  return {
    ...GLYPH_INTRO,
    steps: [
      `One guess is marked on ${word} hidden words at once.`,
      'Teal is the right letter in the right place. Amber is in the word, wrong place.',
      'A solved board locks. Keep guessing for the rest.',
      'Clear every board before the rows run out.',
    ],
  };
}

function AtlasDiagram({ size = 168 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 168 168" aria-hidden="true">
      <circle cx="84" cy="84" r="70" fill="#d7ecec" stroke="var(--encore-border)" />
      <ellipse
        cx="84"
        cy="84"
        rx="28"
        ry="70"
        fill="none"
        stroke="#1a6b6b"
        strokeWidth="1.5"
        opacity="0.45"
      />
      <ellipse
        cx="84"
        cy="84"
        rx="70"
        ry="28"
        fill="none"
        stroke="#1a6b6b"
        strokeWidth="1.5"
        opacity="0.45"
      />
      <path
        d="M48 70c12-18 28-22 44-10 10 8 22 6 34-2"
        fill="none"
        stroke="#c45c26"
        strokeWidth="8"
        strokeLinecap="round"
        opacity="0.85"
      />
      <circle cx="118" cy="58" r="7" fill="#1a7a4c" />
    </svg>
  );
}

function continentIntro(continent: string): GameIntro {
  return {
    familiar: `A mystery country in ${continent}, guided by how close each guess is.`,
    steps: [
      `Type a country in ${continent} and submit a guess.`,
      'The globe colours that country by proximity - hotter means closer.',
      'Use the distance list to home in.',
      'Find the mystery country in as few guesses as you can.',
    ],
    Diagram: AtlasDiagram,
  };
}

function MeldDiagram({ size = 64 }: { size?: number }) {
  const c = size / 3;
  const labels = ['2', '2', '', '4', '+2', '', '', '8', ''];
  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      width={size}
      height={size}
      aria-hidden
      className="game-intro-diagram"
    >
      {labels.map((label, i) => {
        const col = i % 3;
        const row = Math.floor(i / 3);
        const wildcard = label.startsWith('+');
        return (
          <g key={i} transform={`translate(${col * c},${row * c})`}>
            <rect
              width={c - 1}
              height={c - 1}
              rx={2}
              fill={
                wildcard
                  ? 'color-mix(in srgb, var(--encore-accent) 16%, var(--encore-surface))'
                  : 'var(--encore-surface)'
              }
              stroke="var(--encore-border)"
            />
            {label ? (
              <text
                x={c / 2}
                y={c / 2 + 1}
                textAnchor="middle"
                dominantBaseline="middle"
                fill={wildcard ? 'var(--encore-accent)' : 'var(--encore-ink)'}
                fontSize={c * 0.42}
                fontFamily="var(--encore-font-display, Georgia, serif)"
                fontWeight={650}
              >
                {label}
              </text>
            ) : null}
          </g>
        );
      })}
    </svg>
  );
}

const INTROS: Record<string, GameIntro> = {
  parlance: {
    familiar: 'One hidden language. A world of family connections.',
    steps: [
      'Search for a language by English name, native name or ISO code.',
      'Each guess reveals its branches and the closest documented shared family.',
      'World languages is a navigation root. Isolates have no known shared family.',
      'Find the exact language in 20 guesses. Hints reveal a branch or isolate status.',
    ],
    Diagram: KinshipDiagram,
  },
  stack: {
    familiar: 'A mystery technology and a software tree to explore.',
    steps: [
      'Search for a language, framework, library, compiler or tool.',
      'Each guess reveals the deepest shared branch in our curated map.',
      'The answer can be that branch itself or one of its descendants.',
      'Find it in 20 guesses. Hints reveal the next group.',
    ],
    Diagram: KinshipDiagram,
  },
  atlas: {
    familiar: 'A mystery country on a globe, guided by how close each guess is.',
    steps: [
      'Type a country name and submit a guess.',
      'The globe colours that country by proximity - hotter means closer.',
      'Use the distance list to home in on the region.',
      'Find the mystery country in as few guesses as you can. Hints reveal the continent.',
    ],
    Diagram: AtlasDiagram,
  },
  ...Object.fromEntries(
    ATLAS_CONTINENT_GAMES.map((game) => [game.id, continentIntro(game.continent)]),
  ),
  grove: {
    familiar: 'A mystery plant and a family tree to explore.',
    steps: [
      'Search for a plant by common or scientific name.',
      'Each guess reveals the closest shared classification.',
      'Follow the shared branch and narrow down to the species.',
      'Find the mystery plant in 20 guesses. Hints are optional.',
    ],
    Diagram: GroveDiagram,
  },
  kinship: {
    familiar: 'A mystery species and a family tree to explore.',
    steps: [
      'Search for an animal by common or scientific name.',
      'Each guess reveals the closest shared classification.',
      'Follow the shared branch and narrow down to the species.',
      'Find the mystery animal in 20 guesses. Hints are optional.',
    ],
    Diagram: KinshipDiagram,
  },
  summit: {
    familiar: 'A turn-based Pokémon battle with a daily team.',
    steps: [
      'Everyone gets the same six Pokémon today.',
      'Pick a lead, then choose a move or a switch each turn.',
      'Knock out all six of Red’s Pokémon to win.',
      'One official battle a day. Practice is unlimited.',
    ],
    Diagram: SummitDiagram,
  },
  glyph: GLYPH_INTRO,
  'glyph-duo': glyphMultiIntro(2),
  'glyph-trio': glyphMultiIntro(3),
  'glyph-quad': glyphMultiIntro(4),
  'glyph-quint': glyphMultiIntro(5),
  'glyph-hex': glyphMultiIntro(6),
  'glyph-sept': glyphMultiIntro(7),
  'glyph-octo': glyphMultiIntro(8),
  stitch: {
    familiar: 'Join the numbers in order and fill every cell with one line.',
    steps: [
      'Start at 1 and draw one continuous line through the grid.',
      'Visit numbered waypoints in order - you cannot skip ahead.',
      'Do not cross walls or revisit a cell.',
      'Fill every open cell to clear the puzzle.',
    ],
    Diagram: StitchDiagram,
  },
  quilt: {
    familiar: 'Grow each clue into a rectangle until the grid is covered.',
    steps: [
      'Each coloured seed grows into a rectangle.',
      'Drag from a seed to size its region; release to lock it.',
      'Match the chip’s shape and size clues.',
      'Cover the whole board without overlaps.',
    ],
    Diagram: QuiltDiagram,
  },
  weave: {
    familiar: 'Find words in neighboring letters and use every cell once.',
    steps: [
      'Trace an orthogonal path that spells each word in the bank.',
      'Every letter cell is used exactly once.',
      'Walls block edges between cells.',
      'Finish all words to clear the puzzle.',
    ],
    Diagram: WeaveDiagram,
  },
  lattice: {
    familiar: 'Place digits 1-6 once in every row, column and box.',
    steps: [
      'Fill the 6×6 board with digits 1-6.',
      'Each row, column, and 2×3 box must contain each digit once.',
      'Tap a cell, then a digit - use Notes for pencil marks.',
      'Clear conflicts until the grid is complete.',
    ],
    Diagram: LatticeDiagram,
  },
  polar: {
    familiar: 'Balance ink and open tiles without making a run of three.',
    steps: [
      'Paint each cell with one of two values.',
      'Balance rows and columns as the rules require.',
      'Avoid three identical values in a row.',
      'Reach a unique valid colouring.',
    ],
    Diagram: PolarDiagram,
  },
  crest: {
    familiar: 'Place one mark in each row without sharing a column or diagonal.',
    steps: [
      'Place the required marks on the board.',
      'No two may share a row, column, or diagonal.',
      'Use the clues to force each placement.',
      'Finish when every mark is safely placed.',
    ],
    Diagram: CrestDiagram,
  },
  rung: {
    familiar: 'Change one letter per step to connect the two end words.',
    steps: [
      'Start from the bottom word.',
      'Change one letter at a time to climb each rung.',
      'Every step must be a valid word.',
      'Reach the top word to clear the puzzle.',
    ],
    Diagram: RungDiagram,
  },
  needle: {
    familiar: 'Find the one category shared by all the clue words.',
    steps: [
      'Read the clue words on the board.',
      'Infer the shared category that ties them together.',
      'Narrow the field until only one answer fits.',
      'Lock in the category to clear the puzzle.',
    ],
    Diagram: NeedleDiagram,
  },
  meld: {
    familiar: 'Combine equal neighbours until a single tile remains.',
    steps: [
      'Drag a number onto an equal neighbour. The sum stays put.',
      'Wildcards marked +2, +4, or x2 merge with any number.',
      'Two wildcards cannot merge.',
      'Keep merging until one tile remains.',
    ],
    Diagram: MeldDiagram,
  },
};

/** Intro for a non-flagship Summit challenge, from the generated manifest. */
function summitChallengeIntro(gameId: string): GameIntro | undefined {
  const info = latestChallenge(gameId);
  if (!info || gameId === 'summit') return undefined;
  const team =
    info.strategy === 'draft'
      ? `Draft your ${info.teamSize} from today’s offer.`
      : `Everyone gets the same ${info.teamSize} Pokémon today.`;
  return {
    familiar: `A turn-based Pokémon battle against ${info.trainer.name}.`,
    steps: [
      team,
      'Pick a lead, then choose a move or a switch each turn.',
      `Knock out all of ${info.trainer.name}’s Pokémon to win.`,
      'One official battle on each of its days. Practice is unlimited.',
    ],
    Diagram: SummitDiagram,
  };
}

export function getGameIntro(gameId: string): GameIntro | undefined {
  return INTROS[gameId] ?? summitChallengeIntro(gameId);
}

function TutorialSheet({
  entry,
  intro,
  unlocked,
  onClose,
}: {
  entry: PlayerCatalogEntry;
  intro: GameIntro;
  unlocked: boolean;
  onClose: () => void;
}) {
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);
  const Diagram = intro.Diagram;

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  return createPortal(
    <div
      className="encore-sheet-backdrop game-intro-sheet-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="encore-sheet game-intro-sheet">
        <header className="encore-sheet__header">
          <p className="encore-sheet__eyebrow">{entry.genre}</p>
          <h2 id={titleId} className="encore-sheet__title">
            How to play {entry.displayName}
          </h2>
          <p className="encore-sheet__lede game-intro-sheet__familiar">{intro.familiar}</p>
        </header>

        <div className="game-intro-sheet__diagram" aria-hidden>
          <Diagram size={120} />
        </div>

        <ol className="game-intro-sheet__steps">
          {intro.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>

        <div className="encore-sheet__actions">
          <button
            ref={closeRef}
            type="button"
            className="encore-sheet__btn encore-focus-ring"
            onClick={onClose}
          >
            Close
          </button>
          {unlocked ? (
            <Link
              to={`/${entry.id}`}
              className="encore-sheet__btn encore-sheet__btn--primary encore-focus-ring"
              onClick={onClose}
            >
              Play today
            </Link>
          ) : null}
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** Mini board + familiarity line under a home game row; opens a how-to sheet. */
export function GameIntroTeaser({
  entry,
  unlocked,
}: {
  entry: PlayerCatalogEntry;
  unlocked: boolean;
}) {
  const intro = getGameIntro(entry.id);
  const [open, setOpen] = useState(false);
  if (!intro) return null;
  const Diagram = intro.Diagram;

  return (
    <div className="game-intro-teaser">
      <button
        type="button"
        className="game-intro-teaser__preview encore-focus-ring"
        onClick={() => setOpen(true)}
        aria-label={`How to play ${entry.displayName}`}
      >
        <span className="game-intro-teaser__diagram">
          <Diagram size={56} />
        </span>
        <span className="game-intro-teaser__meta">
          <span className="game-intro-teaser__familiar">{intro.familiar}</span>
          <span className="game-intro-teaser__cta">How to play</span>
        </span>
      </button>
      {open ? (
        <TutorialSheet
          entry={entry}
          intro={intro}
          unlocked={unlocked}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </div>
  );
}
