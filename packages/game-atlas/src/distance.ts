import distancesPayload from './data/distances-v1.json' with { type: 'json' };

type Payload = {
  readonly version: number;
  readonly pairs: Readonly<Record<string, number>>;
};

const pairs = (distancesPayload as Payload).pairs;

function pairKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

export function distanceKm(a: string, b: string): number {
  if (a === b) return 0;
  const d = pairs[pairKey(a, b)];
  if (typeof d !== 'number') throw new Error(`Missing Atlas distance for ${a}/${b}`);
  return d;
}

/**
 * Pinned heat curve: 0 at ~12_500 km (far), 1 at 0 km (adjacent).
 * Piecewise so mid-range stays readable on the globe.
 */
export function proximity01(distanceKmValue: number): number {
  if (distanceKmValue <= 0) return 1;
  if (distanceKmValue >= 12_500) return 0;
  // Square-root ease so near misses stay hot.
  const t = 1 - distanceKmValue / 12_500;
  return Math.round(Math.sqrt(t) * 1000) / 1000;
}
