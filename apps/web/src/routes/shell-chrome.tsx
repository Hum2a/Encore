import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';
import { listPlayerGames } from '../games/registry.js';
import {
  closestCatalogNames,
  familyForInitial,
  footerTip,
  formatCountdown,
  linkGameMentions,
  msUntilUtcMidnight,
  pickContinue,
  playUiClick,
  prefersReducedData,
  readJson,
  REDUCED_DATA_KEY,
  RECENT_PLAYS_KEY,
  tipIndexForIso,
  type RecentPlay,
  type TextPart,
} from '../lib/shell-day.js';
import { utcTodayIso } from '../lib/play-state-db.js';
import './shell-day.css';

function readRecent(): RecentPlay[] {
  try {
    return readJson<RecentPlay[]>(localStorage.getItem(RECENT_PLAYS_KEY), []);
  } catch {
    return [];
  }
}

function useReducedData(): [boolean, (next: boolean) => void] {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const nav = navigator as Navigator & { connection?: { saveData?: boolean } };
    let stored: string | null = null;
    try {
      stored = localStorage.getItem(REDUCED_DATA_KEY);
    } catch {
      stored = null;
    }
    const next = prefersReducedData(stored, Boolean(nav.connection?.saveData));
    setOn(next);
    document.documentElement.dataset.reducedData = next ? 'on' : 'off';
  }, []);
  const update = (next: boolean) => {
    setOn(next);
    document.documentElement.dataset.reducedData = next ? 'on' : 'off';
    try {
      localStorage.setItem(REDUCED_DATA_KEY, next ? '1' : '0');
    } catch {
      /* ignore */
    }
  };
  return [on, update];
}

export function ShellChrome({
  showSearch = false,
  compact = false,
  onSearch,
}: {
  showSearch?: boolean;
  compact?: boolean;
  onSearch?: (query: string) => void;
}) {
  const [left, setLeft] = useState(() => formatCountdown(msUntilUtcMidnight(Date.now())));
  const [collapsed, setCollapsed] = useState(false);
  const [offline, setOffline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine === false : false,
  );
  const [palette, setPalette] = useState(false);
  const [query, setQuery] = useState('');
  const [paletteQuery, setPaletteQuery] = useState('');
  const [recentOpen, setRecentOpen] = useState(false);
  const [recent, setRecent] = useState<RecentPlay[]>([]);
  const [reduced, setReduced] = useReducedData();
  const [active, setActive] = useState(0);
  const searchId = useId();
  const navigate = useNavigate();
  const opener = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const tick = () => setLeft(formatCountdown(msUntilUtcMidnight(Date.now())));
    const id = window.setInterval(tick, 1000);
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (reducedMotion.matches) window.clearInterval(id);
    const contrast = window.matchMedia('(prefers-contrast: more)');
    const applyContrast = () => {
      document.documentElement.classList.toggle('shell-day-contrast', contrast.matches);
    };
    applyContrast();
    contrast.addEventListener?.('change', applyContrast);
    const onOff = () => setOffline(navigator.onLine === false);
    window.addEventListener('online', onOff);
    window.addEventListener('offline', onOff);
    setRecent(readRecent());
    return () => {
      window.clearInterval(id);
      contrast.removeEventListener?.('change', applyContrast);
      window.removeEventListener('online', onOff);
      window.removeEventListener('offline', onOff);
    };
  }, []);

  const games = useMemo(
    () => listPlayerGames().filter((game) => game.status === 'live' || game.status === 'beta'),
    [],
  );

  const commands = useMemo(() => {
    const q = paletteQuery.trim().toLowerCase();
    const rows: { label: string; href: string }[] = [
      ...games.map((game) => ({ label: game.displayName, href: `/${game.id}` })),
      ...games.map((game) => ({
        label: `${game.displayName} archive`,
        href: `/${game.id}/archive`,
      })),
      { label: 'Account', href: '/account' },
      { label: "What's new", href: '/whats-new' },
    ];
    return rows.filter((row) => !q || row.label.toLowerCase().includes(q)).slice(0, 12);
  }, [games, paletteQuery]);

  useEffect(() => {
    setActive(0);
  }, [paletteQuery, palette]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      if (event.key === '/' && !typing && !event.metaKey && !event.ctrlKey) {
        event.preventDefault();
        opener.current = target;
        setPalette(true);
        playUiClick();
      } else if (event.key === 'Escape' && palette) {
        setPalette(false);
        opener.current?.focus();
      } else if (palette && event.key === 'ArrowDown') {
        event.preventDefault();
        setActive((i) => Math.min(commands.length - 1, i + 1));
      } else if (palette && event.key === 'ArrowUp') {
        event.preventDefault();
        setActive((i) => Math.max(0, i - 1));
      } else if (palette && event.key === 'Enter' && commands[active]) {
        event.preventDefault();
        setPalette(false);
        navigate(commands[active].href);
      }
      if (typing || palette) return;
      if (!document.getElementById('home-tab-grid-logic')) return;
      if (event.key === 'g' || event.key === 'G') {
        const wait = (next: KeyboardEvent) => {
          window.removeEventListener('keydown', wait);
          const family = familyForInitial(next.key);
          if (!family) return;
          next.preventDefault();
          document.getElementById(`home-tab-${family}`)?.click();
        };
        window.addEventListener('keydown', wait, { once: true });
        window.setTimeout(() => window.removeEventListener('keydown', wait), 1200);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, commands, navigate, palette]);

  const closePalette = () => {
    setPalette(false);
    opener.current?.focus();
  };

  const Utilities = compact ? 'details' : 'div';

  return (
    <>
      {offline ? (
        <p className="shell-day-offline" role="status">
          You are offline. Saved boards on this browser can still be played.
        </p>
      ) : null}
      <Utilities className={compact ? 'grid-family-utilities' : 'shell-utilities'}>
        {compact ? <summary className="encore-focus-ring">Day and recent games</summary> : null}
        <div className="shell-day-countdown">
          <button
            type="button"
            className="encore-focus-ring"
            aria-expanded={!collapsed}
            onClick={() => setCollapsed((v) => !v)}
          >
            {collapsed ? 'Show time left today' : `Today left ${left} UTC`}
          </button>
        </div>
        <div className="shell-day-bar">
          {showSearch ? (
            <label className="shell-day-search" htmlFor={searchId}>
              <span className="sr-only">Search games</span>
              <input
                id={searchId}
                className="encore-focus-ring"
                type="search"
                placeholder="Search games"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  onSearch?.(event.target.value);
                }}
              />
            </label>
          ) : null}
          <div className="shell-day-menu">
            <button
              type="button"
              className="encore-focus-ring"
              aria-expanded={recentOpen}
              onClick={() => {
                setRecent(readRecent());
                setRecentOpen((v) => !v);
              }}
            >
              Recent
            </button>
            {recentOpen ? (
              <ul className="shell-day-menu__list">
                {recent.length === 0 ? <li>No recent games yet.</li> : null}
                {recent.map((play) => (
                  <li key={play.href}>
                    <Link to={play.href} onClick={() => setRecentOpen(false)}>
                      {play.name} · {play.label}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
          <label className="shell-day-chip">
            <input
              type="checkbox"
              checked={reduced}
              onChange={(event) => setReduced(event.target.checked)}
            />{' '}
            Reduced data
          </label>
        </div>
      </Utilities>
      {palette ? (
        <div className="shell-day-palette" role="presentation" onClick={closePalette}>
          <div
            className="shell-day-palette__panel"
            role="dialog"
            aria-modal="true"
            aria-label="Jump to"
            onClick={(event) => event.stopPropagation()}
          >
            <input
              className="encore-focus-ring"
              autoFocus
              placeholder="Game, archive, account, what's new"
              value={paletteQuery}
              onChange={(event) => setPaletteQuery(event.target.value)}
              aria-label="Command search"
            />
            <ul className="shell-day-palette__list">
              {commands.map((command, index) => (
                <li key={command.href + command.label} aria-selected={index === active}>
                  <Link
                    to={command.href}
                    onClick={() => {
                      setPalette(false);
                      opener.current?.focus();
                    }}
                  >
                    {command.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}
      <div id="shell-day-music" />
    </>
  );
}

export function UnknownGame({ id }: { id: string }) {
  const games = listPlayerGames();
  const near = closestCatalogNames(
    id,
    games.map((game) => game.displayName),
  );
  return (
    <p className="p-8 encore-enter--soft">
      Unknown game: {id}. Closest:{' '}
      {near.map((name, index) => {
        const game = games.find((entry) => entry.displayName === name);
        return (
          <span key={name}>
            {index > 0 ? ', ' : ''}
            {game ? (
              <Link className="encore-focus-ring" to={`/${game.id}`}>
                {name}
              </Link>
            ) : (
              name
            )}
          </span>
        );
      })}
      .{' '}
      <Link to="/" className="encore-focus-ring">
        Back home
      </Link>
    </p>
  );
}

export function SheetBridge({ open, children }: { open: boolean; children: ReactNode }) {
  const [node, setNode] = useState<HTMLElement | null>(null);
  useEffect(() => {
    if (!open) {
      setNode(null);
      return;
    }
    let stop = false;
    let frames = 0;
    const look = () => {
      if (stop || frames > 40) return;
      frames += 1;
      const found = document.querySelector<HTMLElement>('.encore-sheet--victory');
      if (found) setNode(found);
      else window.requestAnimationFrame(look);
    };
    look();
    return () => {
      stop = true;
    };
  }, [open]);
  if (!node) return null;
  return createPortal(<div className="shell-day-bridge">{children}</div>, node);
}

export function ContinueStrip() {
  const [play, setPlay] = useState<RecentPlay | null>(null);
  useEffect(() => {
    setPlay(pickContinue(readRecent()));
  }, []);
  if (!play) return null;
  return (
    <p className="shell-day-continue">
      <span>
        Continue {play.name} · {play.label}
      </span>
      <Link className="encore-focus-ring" to={play.href}>
        Resume
      </Link>
    </p>
  );
}

export function DailyChecklist({
  items,
}: {
  items: readonly { id: string; name: string; done: boolean }[];
}) {
  if (items.length === 0) return null;
  return (
    <ul className="shell-day-check" aria-label="Today's dailies">
      {items.map((item) => (
        <li key={item.id} className={item.done ? 'shell-day-check__item--clear' : undefined}>
          <Link className="encore-focus-ring" to={`/${item.id}`}>
            <i
              className={`shell-day-mark${item.done ? ' shell-day-mark--clear' : ' shell-day-mark--open'}`}
              aria-hidden="true"
            />
            {item.name}
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function FooterTip() {
  const tip = footerTip(tipIndexForIso(utcTodayIso()));
  return <p className="shell-day-tip">{tip}</p>;
}

export function LinkedLine({
  line,
  games,
}: {
  line: string;
  games: readonly { id: string; name: string }[];
}) {
  const parts: TextPart[] = linkGameMentions(line, games);
  return (
    <>
      {parts.map((part, index) =>
        part.kind === 'game' ? (
          <Link key={`${part.id}-${index}`} to={`/${part.id}`}>
            {part.text}
          </Link>
        ) : (
          <span key={index}>{part.text}</span>
        ),
      )}
    </>
  );
}

export function HostSheet({
  open,
  title,
  label,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  label: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const opener = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (!open) return;
    opener.current = document.activeElement as HTMLElement | null;
    playUiClick();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      opener.current?.focus();
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div
      className="shell-day-sheet-backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="shell-day-sheet" role="dialog" aria-modal="true" aria-label={label}>
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  );
}
