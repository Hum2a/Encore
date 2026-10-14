import { deflateSync } from 'node:zlib';
import type { BalanceGate, BalanceRow } from './balance-sim.js';

type Rgb = readonly [number, number, number];

const COLORS = {
  background: [255, 255, 255],
  grid: [226, 229, 236],
  axis: [120, 124, 134],
  band: [234, 244, 236],
  heuristic: [56, 117, 192],
  greedy: [188, 86, 37],
  outlier: [176, 55, 46],
} as const satisfies Record<string, Rgb>;

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (const b of bytes) c = CRC_TABLE[(c ^ b) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Uint8Array): Buffer {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])), 0);
  return Buffer.concat([head, data, crc]);
}

/** Encode an RGB raster as a PNG (8-bit truecolour, no filtering). */
export function encodePng(width: number, height: number, rgb: Uint8Array): Buffer {
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 3 + 1)] = 0;
    rgb.subarray(y * width * 3, (y + 1) * width * 3).forEach((v, i) => {
      raw[y * (width * 3 + 1) + 1 + i] = v;
    });
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', new Uint8Array()),
  ]);
}

/**
 * Win rate per date: heuristic bars (red when outside the gate band), greedy
 * as a dot, the gate band shaded, gridlines every 25%. No text: the CSV and
 * Markdown summary carry the labels.
 */
export function balanceChartPng(rows: readonly BalanceRow[], gate: BalanceGate): Buffer {
  const dates = [...new Set(rows.map((r) => r.date))];
  const pad = 24;
  const bar = 8;
  const width = Math.max(320, pad * 2 + dates.length * bar);
  const height = 260;
  const plot = { x: pad, y: pad, w: width - pad * 2, h: height - pad * 2 };
  const rgb = new Uint8Array(width * height * 3);
  const set = (x: number, y: number, c: Rgb) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const i = (Math.round(y) * width + Math.round(x)) * 3;
    rgb[i] = c[0];
    rgb[i + 1] = c[1];
    rgb[i + 2] = c[2];
  };
  const rect = (x0: number, y0: number, x1: number, y1: number, c: Rgb) => {
    for (let y = Math.floor(y0); y < Math.ceil(y1); y++) {
      for (let x = Math.floor(x0); x < Math.ceil(x1); x++) set(x, y, c);
    }
  };
  const yOf = (rate: number) => plot.y + plot.h * (1 - rate);

  rect(0, 0, width, height, COLORS.background);
  rect(plot.x, yOf(gate.ceiling), plot.x + plot.w, yOf(gate.floor), COLORS.band);
  for (const tick of [0, 0.25, 0.5, 0.75, 1]) {
    rect(plot.x, yOf(tick), plot.x + plot.w, yOf(tick) + 1, COLORS.grid);
  }
  dates.forEach((date, i) => {
    const x = plot.x + i * (plot.w / dates.length);
    const heuristic = rows.find((r) => r.date === date && r.bot === gate.bot);
    if (heuristic) {
      const outside = heuristic.winRate < gate.floor || heuristic.winRate > gate.ceiling;
      rect(
        x + 1,
        yOf(heuristic.winRate),
        x + bar - 2,
        yOf(0),
        outside ? COLORS.outlier : COLORS.heuristic,
      );
    }
    const greedy = rows.find((r) => r.date === date && r.bot === 'greedy');
    if (greedy)
      rect(x + 2, yOf(greedy.winRate) - 1, x + bar - 3, yOf(greedy.winRate) + 2, COLORS.greedy);
  });
  rect(plot.x - 1, plot.y, plot.x, plot.y + plot.h, COLORS.axis);
  rect(plot.x, yOf(0), plot.x + plot.w, yOf(0) + 1, COLORS.axis);
  return encodePng(width, height, rgb);
}
