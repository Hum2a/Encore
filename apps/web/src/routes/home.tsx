import './grid-family.css';
import { FeedbackButton } from '../components/feedback-button.js';
import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { HiOutlineCalendarDays, HiOutlineTrophy } from 'react-icons/hi2';
import { LuDumbbell } from 'react-icons/lu';
import {
  CATALOG_FAMILIES,
  isCatalogEntryUnlocked,
  listPlayerGamesByFamily,
  loadGameModule,
  isSummitGameId,
  type PlayerCatalogEntry,
} from '../games/registry.js';
import { GameIntroTeaser } from '../games/game-intros.js';
import { HomeCategories } from './home-categories.js';
import { GlyphPassportStrip } from './home-glyph-passport.js';
import { LetterGuessLadder } from './home-letter-ladder.js';
import { SummitBattleCards } from './home-summit-cards.js';
import { GeographyHome } from './home-geography.js';
import { fetchAuthMeta, getAuthUser, signOut } from '../lib/auth.js';
import { fetchGameCatalogue, hasGameCatalogue } from '../lib/catalogue.js';
import {
  catalogueVersionForGame,
  curatedClearedCount,
  getCatalogueProgress,
} from '../lib/catalogue-progress.js';
import {
  DAILY_STATUS_LABEL,
  dailyDifficulty,
  dailyStatus,
  type DailyStatus,
} from '../lib/daily-status.js';
import { enterDelay } from '../lib/enter-delay.js';
import { loadSummitPrefs } from '../lib/game-prefs.js';
import {
  dailyPlayStateKey,
  isCurrentDatedSave,
  loadPlayState,
  utcTodayIso,
  type PersistedPlayState,
} from '../lib/play-state-db.js';
import { useProgressEpoch } from '../lib/use-progress-epoch.js';
import { canAccessAdminPanel, parseRole } from '@encore/shared';
import { getLastSeenWhatsNew, type WhatsNewEntry } from '../lib/whats-new.js';
import { HOME_VISITED_KEY, readJson, SWEEP_KEY, timeOfDayGreeting } from '../lib/shell-day.js';
import { applyPaperTheme, readPaperThemeDark } from '../lib/paper-theme.js';
import { ContinueStrip, DailyChecklist, FooterTip, ShellChrome } from './shell-chrome.js';
import './shell-day.css';

/** Match game-host / archive daily date (UTC calendar day). */
function todayIso(): string {
  return utcTodayIso();
}

function formatTodayLabel(iso: string): { short: string; long: string } {
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(Date.UTC(y!, (m ?? 1) - 1, d ?? 1));
  return {
    short: date.toLocaleDateString(undefined, {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      timeZone: 'UTC',
    }),
    long: date.toLocaleDateString(undefined, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      timeZone: 'UTC',
    }),
  };
}

function TodayTile({ gameId }: { gameId: string }) {
  const iso = todayIso();
  const labels = formatTodayLabel(iso);
  const [status, setStatus] = useState<DailyStatus | null>(null);
  const progressEpoch = useProgressEpoch();

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const difficulty = dailyDifficulty(gameId, loadSummitPrefs().tier);
        const [mod, saved] = await Promise.all([
          // Summit status is in the save; home must not preload every challenge's teams.
          isSummitGameId(gameId) ? undefined : loadGameModule(gameId),
          loadPlayState<PersistedPlayState>(dailyPlayStateKey(gameId, iso, difficulty)),
        ]);
        if (cancelled) return;
        if (
          !saved?.playState ||
          !isCurrentDatedSave(saved, iso, saved.difficulty || difficulty, { requireDate: true })
        ) {
          setStatus('open');
          return;
        }
        setStatus(dailyStatus(gameId, saved.playState, mod));
      } catch {
        if (!cancelled) setStatus('open');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [gameId, iso, progressEpoch]);

  const cleared = status === 'cleared' || status === 'played';
  const loading = status === null;
  const label = loading ? { badge: '…', word: 'loading' } : DAILY_STATUS_LABEL[status];

  return (
    <Link
      className={`home-mode-tile home-mode-tile--today encore-focus-ring${
        cleared ? ' home-mode-tile--today-cleared' : ''
      }${loading ? ' home-mode-tile--loading' : ''}`}
      to={`/${gameId}`}
      aria-label={`Today, ${labels.long}, ${label.word}`}
      aria-busy={loading}
    >
      <span className="home-mode-tile__kicker">Today</span>
      <span className="home-mode-tile__date">{labels.short}</span>
      <span className={`home-mode-tile__badge${cleared ? ' home-mode-tile__badge--cleared' : ''}`}>
        {label.badge}
      </span>
    </Link>
  );
}

function CatalogueTile({ gameId }: { gameId: string }) {
  const [cleared, setCleared] = useState<number | null>(null);
  const [total, setTotal] = useState<number | null>(null);
  const progressEpoch = useProgressEpoch();

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      if (!hasGameCatalogue(gameId)) {
        if (!cancelled) {
          setCleared(0);
          setTotal(0);
        }
        return;
      }
      try {
        const version = catalogueVersionForGame(gameId);
        const [progress, catalog] = await Promise.all([
          getCatalogueProgress(gameId, version),
          fetchGameCatalogue(gameId),
        ]);
        if (cancelled) return;
        const tokens = catalog.puzzles.map((p) => p.token);
        setCleared(curatedClearedCount(progress, tokens));
        setTotal(catalog.counts.total ?? tokens.length);
      } catch {
        if (!cancelled) {
          setCleared(0);
          setTotal(null);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [gameId, progressEpoch]);

  const ratio = cleared !== null && total !== null && total > 0 ? Math.min(1, cleared / total) : 0;
  const countLabel = cleared === null || total === null ? '…' : `${cleared} / ${total}`;
  const a11y =
    cleared === null || total === null
      ? 'Catalogue, loading progress'
      : `Catalogue, ${cleared} of ${total} cleared`;

  return (
    <Link
      className="home-mode-tile home-mode-tile--catalogue encore-focus-ring"
      to={`/${gameId}/catalogue`}
      aria-label={a11y}
      style={{ '--home-catalogue-progress': String(ratio) } as CSSProperties}
    >
      <span className="home-mode-tile__kicker">Catalogue</span>
      <span className="home-mode-tile__count">{countLabel}</span>
      <span className="home-mode-tile__hint">cleared</span>
    </Link>
  );
}

function ModeIconTile({ to, label, icon }: { to: string; label: string; icon: ReactNode }) {
  return (
    <Link className="home-mode-tile home-mode-tile--icon encore-focus-ring" to={to}>
      <span className="home-mode-tile__icon" aria-hidden="true">
        {icon}
      </span>
      <span className="home-mode-tile__label">{label}</span>
    </Link>
  );
}

function ModeRail({ gameId }: { gameId: string }) {
  const showCatalogue = hasGameCatalogue(gameId);
  return (
    <div className="home-mode-rail" role="group" aria-label={`${gameId} play modes`}>
      <div className="home-mode-rail__primary">
        <TodayTile gameId={gameId} />
        {showCatalogue ? <CatalogueTile gameId={gameId} /> : null}
      </div>
      <div className="home-mode-rail__secondary">
        <ModeIconTile to={`/${gameId}/practice`} label="Practice" icon={<LuDumbbell size={18} />} />
        <ModeIconTile
          to={`/${gameId}/archive`}
          label="Archive"
          icon={<HiOutlineCalendarDays size={18} />}
        />
        <ModeIconTile
          to={`/${gameId}/leaderboard`}
          label="Board"
          icon={<HiOutlineTrophy size={18} />}
        />
      </div>
    </div>
  );
}

function KeepOutTape({ label }: { label: string }) {
  const unit = `${label}  ·  `;
  const repeat = unit.repeat(10);
  return (
    <div className="home-game-row__tape" aria-hidden="true">
      <div className="home-game-row__tape-band home-game-row__tape-band--a">
        <div className="home-game-row__tape-track">
          <span className="home-game-row__tape-text">{repeat}</span>
          <span className="home-game-row__tape-text">{repeat}</span>
        </div>
      </div>
      <div className="home-game-row__tape-band home-game-row__tape-band--b">
        <div className="home-game-row__tape-track home-game-row__tape-track--reverse">
          <span className="home-game-row__tape-text">{repeat}</span>
          <span className="home-game-row__tape-text">{repeat}</span>
        </div>
      </div>
    </div>
  );
}

function GameRow({
  entry,
  index,
  unlocked,
  mark,
}: {
  entry: PlayerCatalogEntry;
  index: number;
  unlocked: boolean;
  mark: 'clear' | 'loss' | 'open' | 'progress';
}) {
  const soonLabel = entry.status === 'beta' ? 'BETA' : 'COMING SOON';
  const soonAnnounce = entry.status === 'beta' ? 'Beta' : 'Coming soon';

  return (
    <li
      className={`home-game-row encore-enter--fast${unlocked ? '' : ' home-game-row--soon'}`}
      style={enterDelay(index)}
      aria-disabled={unlocked || entry.status === 'beta' ? undefined : true}
      aria-label={unlocked ? undefined : `${entry.displayName}, ${soonAnnounce}`}
    >
      {!unlocked && entry.status !== 'beta' ? <KeepOutTape label={soonLabel} /> : null}
      <div className="home-game-row__copy">
        <div className="home-game-row__titles">
          <h3 className="home-game-row__name">
            <i
              className={`shell-day-mark shell-day-mark--${mark === 'progress' ? 'open' : mark}`}
              aria-hidden="true"
            />
            {entry.displayName}
          </h3>
          <span className="home-game-row__genre">{entry.genre}</span>
        </div>
        <p className="home-game-row__blurb">{entry.blurb}</p>
        <GameIntroTeaser entry={entry} unlocked={unlocked} />
      </div>
      {unlocked ? (
        <ModeRail gameId={entry.id} />
      ) : (
        <div className="home-game-row__status">
          <span>{soonAnnounce}</span>
          {entry.status === 'beta' ? (
            <>
              <p>Available to invited beta testers.</p>
              <Link className="encore-focus-ring" to="/account">
                Check account access
              </Link>
            </>
          ) : null}
        </div>
      )}
    </li>
  );
}

function ThemePaperButton() {
  const [dark, setDark] = useState(readPaperThemeDark);

  return (
    <button
      type="button"
      className="home-footer__theme encore-focus-ring"
      aria-pressed={dark}
      onClick={() => {
        const next = !dark;
        applyPaperTheme(next, { animate: true, onApply: () => setDark(next) });
      }}
    >
      {dark ? 'Light paper' : 'Dark paper'}
    </button>
  );
}

export function Home() {
  const [accountEmail, setAccountEmail] = useState<string | null>(null);
  const [isStaff, setIsStaff] = useState(false);
  const [isBetaTester, setIsBetaTester] = useState(false);
  const [accountsEnabled, setAccountsEnabled] = useState(true);
  const [whatsNewUnread, setWhatsNewUnread] = useState(false);
  const [catalogQuery, setCatalogQuery] = useState('');
  const [startCue, setStartCue] = useState<string | null>(null);
  const [marks, setMarks] = useState<Record<string, 'clear' | 'loss' | 'open' | 'progress'>>({});
  const [gPressed, setGPressed] = useState(false);
  const progressEpoch = useProgressEpoch();
  const greeting = timeOfDayGreeting(new Date().getHours());

  useEffect(() => {
    const CATEGORY_KEYS: Record<string, string> = {
      l: 'grid-logic',
      w: 'letter-guess',
      t: 'trees',
      g: 'geography',
      p: 'pokemon-battle',
    };

    let gTimeout: number | undefined;
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      if (typing || event.metaKey || event.ctrlKey || event.altKey) return;

      if (event.key === 'g') {
        setGPressed(true);
        if (gTimeout) window.clearTimeout(gTimeout);
        gTimeout = window.setTimeout(() => setGPressed(false), 1500);
      } else if (gPressed && CATEGORY_KEYS[event.key]) {
        event.preventDefault();
        setGPressed(false);
        if (gTimeout) window.clearTimeout(gTimeout);
        const categoryId = CATEGORY_KEYS[event.key]!;
        const tab = document.querySelector<HTMLButtonElement>(`#home-tab-${categoryId}`);
        if (tab) tab.click();
      }
    };

    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      if (gTimeout) window.clearTimeout(gTimeout);
    };
  }, [gPressed]);

  useEffect(() => {
    void fetchAuthMeta()
      .then((m) => {
        setAccountsEnabled(m.accountsEnabled);
        setIsBetaTester(m.isBetaTester);
      })
      .catch(() => {
        setAccountsEnabled(false);
        setIsBetaTester(false);
      });
    void getAuthUser()
      .then((u) => {
        setAccountEmail(u?.email ?? null);
        setIsStaff(u ? canAccessAdminPanel(parseRole(u.role)) : false);
      })
      .catch(() => {
        setAccountEmail(null);
        setIsStaff(false);
      });
    void fetch('/whats-new.json')
      .then(async (res) => (res.ok ? ((await res.json()) as WhatsNewEntry[]) : []))
      .then((list) => {
        const latest = Array.isArray(list) && list[0]?.version ? list[0].version : null;
        if (!latest) return;
        setWhatsNewUnread(getLastSeenWhatsNew() !== latest);
      })
      .catch(() => undefined);
  }, []);

  const catalogIds = useMemo(() => {
    const ids: string[] = [];
    for (const family of CATALOG_FAMILIES) {
      for (const entry of listPlayerGamesByFamily(family.id)) {
        if (isCatalogEntryUnlocked(entry, isBetaTester)) ids.push(entry.id);
      }
    }
    return ids;
  }, [isBetaTester]);

  useEffect(() => {
    try {
      if (!localStorage.getItem(HOME_VISITED_KEY)) {
        setStartCue('Pick a game and clear today. That is how a streak starts.');
        localStorage.setItem(HOME_VISITED_KEY, '1');
      }
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const iso = todayIso();
    void (async () => {
      const next: Record<string, 'clear' | 'loss' | 'open' | 'progress'> = {};
      await Promise.all(
        catalogIds.map(async (gameId) => {
          try {
            const difficulty = dailyDifficulty(gameId, loadSummitPrefs().tier);
            const [mod, saved] = await Promise.all([
              isSummitGameId(gameId) ? undefined : loadGameModule(gameId),
              loadPlayState<PersistedPlayState>(dailyPlayStateKey(gameId, iso, difficulty)),
            ]);
            if (
              !saved?.playState ||
              !isCurrentDatedSave(saved, iso, saved.difficulty || difficulty, { requireDate: true })
            ) {
              next[gameId] = 'open';
              return;
            }
            const status = dailyStatus(gameId, saved.playState, mod);
            const failed = Boolean(mod?.isFailed?.(saved.playState));
            if (status === 'cleared') next[gameId] = 'clear';
            else if (status === 'played' || failed) next[gameId] = 'loss';
            else if (status === 'in-progress') next[gameId] = 'progress';
            else next[gameId] = 'open';
          } catch {
            next[gameId] = 'open';
          }
        }),
      );
      if (cancelled) return;
      setMarks(next);
      const familiesCleared = CATALOG_FAMILIES.every((family) =>
        listPlayerGamesByFamily(family.id).some(
          (entry) => isCatalogEntryUnlocked(entry, isBetaTester) && next[entry.id] === 'clear',
        ),
      );
      if (familiesCleared) {
        try {
          const days = readJson<string[]>(localStorage.getItem(SWEEP_KEY), []);
          if (!days.includes(iso)) localStorage.setItem(SWEEP_KEY, JSON.stringify([...days, iso]));
        } catch {
          /* ignore */
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [catalogIds, isBetaTester, progressEpoch]);

  return (
    <div className="home">
      <div className="home-atmosphere" aria-hidden="true" />

      <nav className="home-account encore-enter--soft" aria-label="Account">
        {accountEmail ? (
          <>
            {isStaff ? (
              <Link to="/admin" className="home-account__link encore-focus-ring">
                Admin
              </Link>
            ) : null}
            <Link
              to="/account"
              className="home-account__link encore-focus-ring"
              title={accountEmail}
            >
              Account
            </Link>
            <button
              type="button"
              className="home-account__link encore-focus-ring"
              onClick={() => {
                void signOut()
                  .then(() => {
                    setAccountEmail(null);
                    setIsStaff(false);
                  })
                  .catch(() => undefined);
              }}
            >
              Sign out
            </button>
          </>
        ) : accountsEnabled ? (
          <Link to="/auth" className="home-account__link encore-focus-ring">
            Sign in
          </Link>
        ) : null}
        <FeedbackButton />
      </nav>

      <header className="home-hero">
        <p className="home-hero__eyebrow encore-enter--soft">{greeting}. Daily puzzles</p>
        <h1 className="home-hero__brand encore-enter--brand">
          <img
            className="home-hero__wordmark"
            src="/brand/encore-wordmark.svg"
            alt="Encore"
            width={688}
            height={240}
            decoding="async"
          />
        </h1>
        <p className="home-hero__tagline encore-enter encore-enter-delay-1">
          Infinite practice. Replay any day.
        </p>
        <div className="home-hero__ctas encore-enter encore-enter-delay-2">
          <a
            className="home-cta home-cta--primary"
            href="#games"
            onClick={(e) => {
              e.preventDefault();
              document.getElementById('games')?.scrollIntoView({
                behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
                  ? 'auto'
                  : 'smooth',
                block: 'start',
              });
            }}
          >
            Choose a game
          </a>
        </div>
      </header>
      <ShellChrome showSearch onSearch={setCatalogQuery} />
      <ContinueStrip />

      <section className="shell-day-today" aria-label="Today by family">
        {CATALOG_FAMILIES.map((family) => {
          const entries = listPlayerGamesByFamily(family.id).filter((entry) =>
            isCatalogEntryUnlocked(entry, isBetaTester),
          );
          const states = entries.map((entry) => marks[entry.id] ?? 'open');
          const status =
            states.length > 0 && states.every((state) => state === 'clear')
              ? 'clear'
              : states.some((state) => state === 'loss')
                ? 'loss'
                : 'open';
          return (
            <div key={family.id} className="shell-day-today__col">
              <h3>{family.title}</h3>
              <p>{status}</p>
            </div>
          );
        })}
      </section>

      <section id="games" className="home-games" aria-labelledby="games-heading">
        <h2 id="games-heading" className="home-games__heading encore-enter encore-enter-delay-3">
          Select game
        </h2>
        <HomeCategories
          startCue={startCue}
          categories={CATALOG_FAMILIES.map((family) => {
            const q = catalogQuery.trim().toLowerCase();
            const entries = listPlayerGamesByFamily(family.id).filter(
              (entry) => !q || entry.displayName.toLowerCase().includes(q),
            );
            const unlocked = (entry: PlayerCatalogEntry) =>
              isCatalogEntryUnlocked(entry, isBetaTester);
            let content: ReactNode;
            if (family.id === 'letter-guess') {
              content = (
                <>
                  <GlyphPassportStrip />
                  <LetterGuessLadder entries={entries} unlocked={unlocked} />
                </>
              );
            } else if (family.id === 'geography') {
              content = (
                <GeographyHome
                  entries={entries}
                  unlocked={unlocked}
                  marks={marks}
                  actions={(entry) => <ModeRail gameId={entry.id} />}
                />
              );
            } else if (family.id === 'pokemon-battle') {
              const guessEntries = entries.filter((entry) => entry.id === 'pokeguess');
              const battleEntries = entries.filter((entry) => entry.id !== 'pokeguess');
              content = (
                <>
                  {guessEntries.length > 0 ? (
                    <>
                      <h3 className="home-games__family-title">Daily guesses</h3>
                      <ul className="home-games__list">
                        {guessEntries.map((entry, index) => (
                          <GameRow
                            key={entry.id}
                            entry={entry}
                            index={index}
                            unlocked={unlocked(entry)}
                            mark={marks[entry.id] ?? 'open'}
                          />
                        ))}
                      </ul>
                    </>
                  ) : null}
                  <h3 className="home-games__family-title">Daily battles</h3>
                  <SummitBattleCards
                    entries={battleEntries}
                    today={todayIso()}
                    unlocked={unlocked}
                    actions={(entry) => <ModeRail gameId={entry.id} />}
                    locked={(entry) => (
                      <span className="home-battle-card__ribbon">
                        {entry.status === 'beta' ? 'Beta' : 'Soon'}
                      </span>
                    )}
                  />
                </>
              );
            } else {
              content = (
                <ul className="home-games__list">
                  {entries.map((entry, index) => (
                    <GameRow
                      key={entry.id}
                      entry={entry}
                      index={index}
                      unlocked={unlocked(entry)}
                      mark={marks[entry.id] ?? 'open'}
                    />
                  ))}
                </ul>
              );
            }
            return { ...family, content };
          })}
        />
      </section>

      <footer className="home-footer encore-enter encore-enter-delay-4">
        <nav className="home-footer__nav" aria-label="Site">
          <Link
            to="/whats-new"
            className={`home-footer__link encore-focus-ring${whatsNewUnread ? ' home-footer__link--unread' : ''}`}
          >
            What's New
          </Link>
          <Link to="/privacy" className="home-footer__link encore-focus-ring">
            Privacy
          </Link>
          <Link to="/terms" className="home-footer__link encore-focus-ring">
            Terms
          </Link>
          <Link to="/contact" className="home-footer__link encore-focus-ring">
            Contact
          </Link>
          <ThemePaperButton />
        </nav>
        <p className="home-footer__hint">Press g, then l, w, t, g, or p to switch category.</p>
        <FooterTip />
        <DailyChecklist
          items={CATALOG_FAMILIES.flatMap((family) =>
            listPlayerGamesByFamily(family.id)
              .filter((entry) => entry.status === 'live')
              .map((entry) => ({
                id: entry.id,
                name: entry.displayName,
                done: marks[entry.id] === 'clear',
              })),
          )}
        />
      </footer>
    </div>
  );
}
