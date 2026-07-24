/** Client-side progressScore for play-state merge (higher = more progress). */

function rectArea(rect: {
  r0?: number;
  c0?: number;
  r1?: number;
  c1?: number;
}): number {
  if (
    typeof rect.r0 !== 'number' ||
    typeof rect.c0 !== 'number' ||
    typeof rect.r1 !== 'number' ||
    typeof rect.c1 !== 'number'
  ) {
    return 1;
  }
  return (rect.r1 - rect.r0 + 1) * (rect.c1 - rect.c0 + 1);
}

export function computePlayProgressScore(gameId: string, playState: unknown): number {
  if (!playState || typeof playState !== 'object') return 0;
  const s = playState as Record<string, unknown>;

  if (gameId === 'stitch') {
    const path = s.path;
    return Array.isArray(path) ? path.length : 0;
  }

  if (gameId === 'weave') {
    const completed = s.completed;
    const active = s.activePath;
    let n = 0;
    if (Array.isArray(completed)) {
      for (const w of completed) {
        if (w && typeof w === 'object' && Array.isArray((w as { path?: unknown }).path)) {
          n += ((w as { path: unknown[] }).path).length;
        } else {
          n += 1;
        }
      }
    }
    if (Array.isArray(active)) n += active.length;
    return n;
  }

  if (gameId === 'quilt') {
    const regions = s.regions;
    if (!Array.isArray(regions)) return 0;
    let cells = 0;
    for (const r of regions) {
      if (!r || typeof r !== 'object') continue;
      cells += rectArea(r as { r0?: number; c0?: number; r1?: number; c1?: number });
    }
    return cells;
  }

  return 0;
}
