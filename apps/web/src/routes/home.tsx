import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  isCatalogEntryUnlocked,
  listPlayerGames,
  type PlayerCatalogEntry,
} from '../games/registry.js';
import { fetchAuthMeta, getAuthUser, signOut } from '../lib/auth.js';
import { enterDelay } from '../lib/enter-delay.js';
import { canAccessAdminPanel, parseRole } from '@encore/shared';
import { getLastSeenWhatsNew, type WhatsNewEntry } from '../lib/whats-new.js';

function ModeRail({ gameId }: { gameId: string }) {
  return (
    <div className="home-mode-rail" role="group" aria-label={`${gameId} play modes`}>
      <Link className="home-mode-link home-mode-link--primary" to={`/${gameId}`}>
        Today
      </Link>
      <Link className="home-mode-link" to={`/${gameId}/practice`}>
        Practice
      </Link>
      <Link className="home-mode-link" to={`/${gameId}/catalogue`}>
        Catalogue
      </Link>
      <Link className="home-mode-link" to={`/${gameId}/archive`}>
        Archive
      </Link>
      <Link className="home-mode-link" to={`/${gameId}/leaderboard`}>
        Board
      </Link>
    </div>
  );
}

function GameRow({
  entry,
  index,
  unlocked,
}: {
  entry: PlayerCatalogEntry;
  index: number;
  unlocked: boolean;
}) {
  return (
    <li
      className={`home-game-row encore-enter--fast${unlocked ? '' : ' home-game-row--soon'}`}
      style={enterDelay(index)}
      aria-disabled={unlocked ? undefined : true}
    >
      <div className="home-game-row__copy">
        <div className="home-game-row__titles">
          <h3 className="home-game-row__name">{entry.displayName}</h3>
          <span className="home-game-row__genre">{entry.genre}</span>
        </div>
        <p className="home-game-row__blurb">{entry.blurb}</p>
      </div>
      {unlocked ? (
        <ModeRail gameId={entry.id} />
      ) : (
        <span className="home-game-row__status">
          {entry.status === 'beta' ? 'Beta' : 'Coming soon'}
        </span>
      )}
    </li>
  );
}

export function Home() {
  const games = listPlayerGames();
  const [accountEmail, setAccountEmail] = useState<string | null>(null);
  const [isStaff, setIsStaff] = useState(false);
  const [isBetaTester, setIsBetaTester] = useState(false);
  const [accountsEnabled, setAccountsEnabled] = useState(true);
  const [whatsNewUnread, setWhatsNewUnread] = useState(false);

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

  return (
    <div className="home">
      <div className="home-atmosphere" aria-hidden="true" />

      <div className="home-account encore-enter--soft">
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
      </div>

      <header className="home-hero">
        <p className="home-hero__eyebrow encore-enter--soft">Daily grid logic</p>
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
          <Link className="home-cta home-cta--secondary" to="/stitch">
            Play Stitch today
          </Link>
        </div>
      </header>

      <section id="games" className="home-games" aria-labelledby="games-heading">
        <h2 id="games-heading" className="home-games__heading encore-enter encore-enter-delay-3">
          Select game
        </h2>
        <ul className="home-games__list">
          {games.map((entry, index) => (
            <GameRow
              key={entry.id}
              entry={entry}
              index={index}
              unlocked={isCatalogEntryUnlocked(entry, isBetaTester)}
            />
          ))}
        </ul>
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
        </nav>
      </footer>
    </div>
  );
}
