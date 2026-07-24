import { encodePlayPath, type AnalyticsEventName, type PathCell } from '@encore/analytics';
import { analyticsIngestResponseSchema } from '@encore/shared';
import { apiUrl, ensureSession } from './session.js';

const VISITOR_KEY = 'encore_vid_client';
const FLUSH_MS = 80;
const MAX_BATCH = 40;
/** Cap reported dwell so a forgotten tab does not dominate totals. */
const MAX_VISIBLE_MS = 30 * 60 * 1000;
/** After a failed flush (API down / network), wait before retrying — avoids Vite proxy log storms. */
const FLUSH_BACKOFF_START_MS = 1_000;
const FLUSH_BACKOFF_MAX_MS = 30_000;

type Queued = {
  clientEventId: string;
  name: string;
  ts: string;
  path?: string;
  referrer?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmContent?: string;
  utmTerm?: string;
  via?: string;
  deviceClass?: string;
  language?: string;
  screen?: string;
  props?: Record<string, unknown>;
  pathBlobBase64?: string;
  playId?: string;
  moveCount?: number;
};

const queue: Queued[] = [];
let flushTimer: number | null = null;
let flushInFlight: Promise<void> | null = null;
/** 0 = healthy; otherwise ms to wait after the next failed flush. */
let flushBackoffMs = 0;
let visitorId: string | undefined =
  typeof localStorage !== 'undefined' ? localStorage.getItem(VISITOR_KEY) || undefined : undefined;
let bootstrapped = false;
let frictionBound = false;
let visibleSince = typeof performance !== 'undefined' ? performance.now() : Date.now();

function deviceClass(): string {
  const w = window.innerWidth;
  if (w < 700) return 'mobile';
  if (w < 1100) return 'tablet';
  return 'desktop';
}

function utmFromSearch(search: string): Partial<Queued> {
  const p = new URLSearchParams(search);
  const out: Partial<Queued> = {};
  const utmSource = p.get('utm_source');
  const utmMedium = p.get('utm_medium');
  const utmCampaign = p.get('utm_campaign');
  const utmContent = p.get('utm_content');
  const utmTerm = p.get('utm_term');
  const via = p.get('via');
  if (utmSource) out.utmSource = utmSource;
  if (utmMedium) out.utmMedium = utmMedium;
  if (utmCampaign) out.utmCampaign = utmCampaign;
  if (utmContent) out.utmContent = utmContent;
  if (utmTerm) out.utmTerm = utmTerm;
  if (via) out.via = via;
  return out;
}

function markVisible() {
  visibleSince = typeof performance !== 'undefined' ? performance.now() : Date.now();
}

function takeVisibleMs(): number {
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const ms = Math.round(now - visibleSince);
  markVisible();
  if (!Number.isFinite(ms) || ms < 0) return 0;
  return Math.min(ms, MAX_VISIBLE_MS);
}

function scheduleFlush(delayMs?: number) {
  if (flushTimer != null) return;
  const wait = delayMs ?? (flushBackoffMs > 0 ? flushBackoffMs : FLUSH_MS);
  const run = () => {
    flushTimer = null;
    void flush();
  };
  if (wait <= FLUSH_MS && flushBackoffMs === 0 && typeof requestIdleCallback !== 'undefined') {
    flushTimer = requestIdleCallback(run, { timeout: FLUSH_MS }) as unknown as number;
  } else {
    flushTimer = window.setTimeout(run, wait);
  }
}

async function flush(): Promise<void> {
  if (flushInFlight) return flushInFlight;
  flushInFlight = (async () => {
    const ok = await runFlush();
    if (ok) {
      flushBackoffMs = 0;
      if (queue.length) scheduleFlush();
      return;
    }
    if (!queue.length) return;
    flushBackoffMs =
      flushBackoffMs === 0
        ? FLUSH_BACKOFF_START_MS
        : Math.min(FLUSH_BACKOFF_MAX_MS, flushBackoffMs * 2);
    scheduleFlush(flushBackoffMs);
  })().finally(() => {
    flushInFlight = null;
  });
  return flushInFlight;
}

/** @returns true if the queue drained without a transport/server failure. */
async function runFlush(): Promise<boolean> {
  while (queue.length) {
    const batch = queue.splice(0, MAX_BATCH);
    try {
      await ensureSession().catch(() => undefined);
      const body: { visitorId?: string; events: Queued[] } = { events: batch };
      if (visitorId) body.visitorId = visitorId;
      const res = await fetch(`${apiUrl}/v1/analytics/ingest`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        keepalive: true,
      });
      if (!res.ok) {
        queue.unshift(...batch);
        return false;
      }
      let json: unknown;
      try {
        json = await res.json();
      } catch {
        queue.unshift(...batch);
        return false;
      }
      const parsed = analyticsIngestResponseSchema.safeParse(json);
      if (!parsed.success) {
        // Server may have minted an id even if schema drifts — try to stick to it.
        const maybeId = (json as { visitorId?: unknown })?.visitorId;
        if (typeof maybeId === 'string' && maybeId.length > 0) {
          visitorId = maybeId;
          try {
            localStorage.setItem(VISITOR_KEY, visitorId);
          } catch {
            /* ignore */
          }
        }
        queue.unshift(...batch);
        return false;
      }
      visitorId = parsed.data.visitorId;
      try {
        localStorage.setItem(VISITOR_KEY, visitorId);
      } catch {
        /* ignore */
      }
    } catch {
      queue.unshift(...batch);
      return false;
    }
  }
  return true;
}

function enqueue(partial: { name: string; ts?: string } & Partial<Queued>) {
  const item: Queued = {
    clientEventId: crypto.randomUUID(),
    name: partial.name,
    ts: partial.ts ?? new Date().toISOString(),
    path: partial.path ?? `${window.location.pathname}${window.location.search}`,
    deviceClass: partial.deviceClass ?? deviceClass(),
    language: partial.language ?? navigator.language,
    screen: partial.screen ?? `${window.screen.width}x${window.screen.height}`,
    ...utmFromSearch(window.location.search),
  };
  const ref = partial.referrer ?? (document.referrer || '');
  if (ref) item.referrer = ref;
  if (partial.props) item.props = partial.props;
  if (partial.pathBlobBase64) item.pathBlobBase64 = partial.pathBlobBase64;
  if (partial.playId) item.playId = partial.playId;
  if (partial.moveCount != null) item.moveCount = partial.moveCount;
  if (partial.utmSource) item.utmSource = partial.utmSource;
  if (partial.utmMedium) item.utmMedium = partial.utmMedium;
  if (partial.utmCampaign) item.utmCampaign = partial.utmCampaign;
  if (partial.utmContent) item.utmContent = partial.utmContent;
  if (partial.utmTerm) item.utmTerm = partial.utmTerm;
  if (partial.via) item.via = partial.via;
  queue.push(item);
  if (queue.length >= MAX_BATCH) void flush();
  else scheduleFlush();
}

export function track(
  name: AnalyticsEventName | string,
  props?: Record<string, unknown>,
  extra?: Partial<Queued>,
) {
  const payload: { name: string; ts?: string } & Partial<Queued> = { name, ...(extra ?? {}) };
  if (props) payload.props = props;
  enqueue(payload);
}

export async function trackPlayPath(playId: string, cells: PathCell[]) {
  const blob = await encodePlayPath(cells);
  let binary = '';
  for (let i = 0; i < blob.length; i++) binary += String.fromCharCode(blob[i]!);
  track(
    'play.move_batch',
    { playId, moves: cells.length },
    {
      playId,
      moveCount: cells.length,
      pathBlobBase64: btoa(binary),
    },
  );
}

function bindFriction() {
  if (frictionBound) return;
  frictionBound = true;
  let lastScroll = 0;
  let idleTimer: number | null = null;

  const bumpIdle = () => {
    if (idleTimer != null) window.clearTimeout(idleTimer);
    idleTimer = window.setTimeout(() => track('ui.idle', { ms: 60_000 }), 60_000);
  };
  bumpIdle();

  window.addEventListener(
    'scroll',
    () => {
      const now = Date.now();
      if (now - lastScroll > 2000) {
        lastScroll = now;
        track('ui.scroll', { y: Math.round(window.scrollY) });
      }
      bumpIdle();
    },
    { passive: true },
  );

  document.addEventListener(
    'click',
    (e) => {
      const t = e.target as HTMLElement | null;
      const tag = t?.closest?.('a,button,[data-track]') as HTMLElement | null;
      if (!tag) return;
      const text = (tag.textContent ?? '').trim().slice(0, 80);
      track('ui.click', {
        tag: tag.tagName.toLowerCase(),
        ...(tag.id ? { id: tag.id } : {}),
        ...(text ? { text } : {}),
      });
      bumpIdle();
    },
    true,
  );

  document.addEventListener(
    'pointerover',
    (e) => {
      const t = e.target as HTMLElement | null;
      const tag = t?.closest?.('[data-track-hover]') as HTMLElement | null;
      if (!tag) return;
      track('ui.hover', {
        id: tag.id || tag.getAttribute('data-track-hover') || undefined,
      });
    },
    true,
  );

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      track('page.hide', { visibleMs: takeVisibleMs() });
      void flush();
    } else {
      markVisible();
      track('tab.focus');
    }
  });

  window.addEventListener('blur', () => track('tab.blur'));
  window.addEventListener('focus', () => {
    markVisible();
    track('tab.focus');
  });
  window.addEventListener('pagehide', () => {
    track('page.hide', { visibleMs: takeVisibleMs() });
    void flush();
  });

  window.addEventListener('error', (ev) => {
    track('error.client', {
      message: String(ev.message ?? 'error').slice(0, 300),
      source: String(ev.filename ?? '').slice(0, 200),
    });
  });
  window.addEventListener('unhandledrejection', (ev) => {
    track('error.client', {
      message: String((ev.reason as { message?: string })?.message ?? ev.reason).slice(0, 300),
      kind: 'unhandledrejection',
    });
  });
}

/** Call once from app root; also on every route change. */
export function bootstrapAnalytics(pathname?: string) {
  bindFriction();
  const path = pathname ?? `${window.location.pathname}${window.location.search}`;
  markVisible();
  track('page.view', { boot: !bootstrapped }, { path });
  bootstrapped = true;
  void ensureSession().catch(() => undefined);
}

export function getClientVisitorId(): string | undefined {
  return visitorId;
}
