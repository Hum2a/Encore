import { BattleMusic } from './components/battle-music.js';
import { lazy, Suspense, useEffect } from 'react';
import { Route, Routes } from 'react-router-dom';
import { AuthSignIn } from './routes/auth.js';
import { AuthForgot } from './routes/auth-forgot.js';
import { AuthMagic } from './routes/auth-magic.js';
import { AuthReset } from './routes/auth-reset.js';
import { AuthSignUp } from './routes/auth-sign-up.js';
import { AuthVerify } from './routes/auth-verify.js';
import { AdminShell } from './routes/admin/shell.js';
import { AdminOverview } from './routes/admin/overview.js';
import { AdminUsers } from './routes/admin/users.js';
import { AdminUserDetail } from './routes/admin/user-detail.js';
import { AdminOnline } from './routes/admin/online.js';
import { AdminPlays } from './routes/admin/plays.js';
import { AdminAnalytics } from './routes/admin/analytics.js';
import { AdminContent } from './routes/admin/content.js';
import { AdminDailies } from './routes/admin/dailies.js';
import { AdminSummit } from './routes/admin/summit.js';
import { AdminSummitDex } from './routes/admin/summit-dex.js';
import { AdminEmail } from './routes/admin/email.js';
import { AdminContact } from './routes/admin/contact.js';
import { AdminDevtools } from './routes/admin/devtools.js';
import { AdminAudit } from './routes/admin/audit.js';
import { CataloguePage } from './routes/catalogue.js';
import {
  ArchiveByDate,
  ArchiveGame,
  DailyGame,
  PracticeGame,
  SharedReplay,
  ChallengeRedirect,
  HallOfFame,
  Dex,
  Sandbox,
} from './routes/game-routes.js';
import { GameSettingsPage } from './routes/game-settings.js';
import { Home } from './routes/home.js';
import { PrivacyPage } from './routes/privacy.js';
import { TermsPage } from './routes/terms.js';
import { ContactPage } from './routes/contact.js';
import { WhatsNewPage } from './routes/whats-new.js';
import { AdminProduct } from './routes/admin/product.js';
import { AdminVisitor } from './routes/admin/visitor.js';
import { AccountPage } from './routes/account.js';
import { LeaderboardPage } from './routes/leaderboard.js';
import { PremiumPage } from './routes/premium.js';
import { LegacyGameRedirect, LEGACY_GAME_SLUGS } from './routes/legacy-game-redirect.js';

/** Dev-only (like isStubAllowed): dead code, and no chunk, in production builds. */
const SummitFixturesGallery = import.meta.env.DEV
  ? lazy(() => import('./games/summit/dev/fixtures-gallery.js'))
  : null;

const BattleCatalogue = lazy(() =>
  import('./games/summit/battle-catalogue.js').then((module) => ({
    default: module.BattleCatalogue,
  })),
);

const THEME_KEY = 'encore:theme-dark';

export function App() {
  useEffect(() => {
    try {
      document.documentElement.classList.toggle(
        'encore-theme-dark',
        localStorage.getItem(THEME_KEY) === '1',
      );
    } catch {
      /* private mode */
    }
  }, []);

  return (
    <>
      <a
        className="encore-skip encore-focus-ring"
        href="#main"
        onClick={(event) => {
          const target =
            document.querySelector('main') ??
            document.querySelector('#root h1') ??
            document.getElementById('root');
          if (!(target instanceof HTMLElement)) return;
          event.preventDefault();
          if (!target.hasAttribute('tabindex')) target.tabIndex = -1;
          target.focus();
        }}
      >
        Skip to content
      </a>
      <BattleMusic />
      <Routes>
        <Route
          path="/summit/battles"
          element={
            <Suspense fallback={<p role="status">Loading battles…</p>}>
              <BattleCatalogue />
            </Suspense>
          }
        />
        <Route path="/" element={<Home />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/terms" element={<TermsPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/whats-new" element={<WhatsNewPage />} />
        <Route path="/account" element={<AccountPage />} />
        <Route path="/premium" element={<PremiumPage />} />
        <Route path="/leaderboard" element={<LeaderboardPage />} />
        <Route path="/auth" element={<AuthSignIn />} />
        <Route path="/auth/sign-up" element={<AuthSignUp />} />
        <Route path="/auth/verify" element={<AuthVerify />} />
        <Route path="/auth/forgot" element={<AuthForgot />} />
        <Route path="/auth/reset" element={<AuthReset />} />
        <Route path="/auth/magic" element={<AuthMagic />} />
        <Route path="/admin" element={<AdminShell />}>
          <Route index element={<AdminOverview />} />
          <Route path="users" element={<AdminUsers />} />
          <Route path="users/:id" element={<AdminUserDetail />} />
          <Route path="online" element={<AdminOnline />} />
          <Route path="plays" element={<AdminPlays />} />
          <Route path="analytics" element={<AdminAnalytics />} />
          <Route path="product" element={<AdminProduct />} />
          <Route path="product/visitors/:id" element={<AdminVisitor />} />
          <Route path="content" element={<AdminContent />} />
          <Route path="dailies" element={<AdminDailies />} />
          <Route path="glyph" element={<AdminDailies />} />
          <Route path="summit" element={<AdminSummit />} />
          <Route path="pokemon" element={<AdminSummitDex />} />
          <Route path="email" element={<AdminEmail />} />
          <Route path="contact" element={<AdminContact />} />
          <Route path="devtools" element={<AdminDevtools />} />
          <Route path="audit" element={<AdminAudit />} />
        </Route>
        {SummitFixturesGallery ? (
          <Route
            path="/summit/dev/fixtures"
            element={
              <Suspense fallback={null}>
                <SummitFixturesGallery />
              </Suspense>
            }
          />
        ) : null}
        {LEGACY_GAME_SLUGS.map((slug) => (
          <Route key={slug} path={`/${slug}/*`} element={<LegacyGameRedirect />} />
        ))}
        {LEGACY_GAME_SLUGS.map((slug) => (
          <Route key={`${slug}-exact`} path={`/${slug}`} element={<LegacyGameRedirect />} />
        ))}
        <Route path="/:game/catalogue" element={<CataloguePage />} />
        <Route path="/:game/settings" element={<GameSettingsPage />} />
        <Route path="/:game/leaderboard" element={<LeaderboardPage />} />
        <Route path="/:game" element={<DailyGame />} />
        <Route path="/:game/practice" element={<PracticeGame />} />
        <Route path="/:game/archive" element={<ArchiveGame />} />
        <Route path="/:game/d/:date" element={<ArchiveByDate />} />
        <Route path="/:game/replay/:token" element={<SharedReplay />} />
        <Route path="/:game/challenge" element={<ChallengeRedirect />} />
        <Route path="/:game/hall-of-fame" element={<HallOfFame />} />
        <Route path="/:game/dex" element={<Dex />} />
        <Route path="/:game/sandbox" element={<Sandbox />} />
      </Routes>
    </>
  );
}
