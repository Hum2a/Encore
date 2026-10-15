import { lazy, Suspense } from 'react';
import { Navigate, useParams, useSearchParams } from 'react-router-dom';
import { BetaLockedNotice } from '../components/beta-locked.js';
import { SummitContent } from '../components/summit-content.js';
import { summitPracticeNeedsPicker } from '../games/summit/practice-presets.js';
import { isSummitGameId } from '../games/registry.js';
import { challengeTarget, parseChallenge } from '../lib/summit-challenge.js';
import { utcTodayIso } from '../lib/play-state-db.js';
import { useCatalogAccess } from '../lib/beta-access.js';
import { ArchiveList } from './archive-list.js';
import { GameHost } from './game-host.js';

export function DailyGame() {
  return <GameHost mode="daily" />;
}

export function PracticeGame() {
  const { game = '' } = useParams();
  const [params] = useSearchParams();
  if (isSummitGameId(game) && summitPracticeNeedsPicker(params)) {
    return (
      <Suspense
        fallback={
          <p className="p-8 encore-enter--soft" role="status">
            Loading practice…
          </p>
        }
      >
        <SummitContent game={game}>
          <SummitPracticePicker gameId={game} />
        </SummitContent>
      </Suspense>
    );
  }
  const token = params.get('token') ?? params.get('seed') ?? 'practice';
  return <GameHost key={token} mode="practice" />;
}

export function ArchiveGame() {
  return <ArchiveList />;
}

export function ArchiveByDate() {
  return <GameHost mode="archive" />;
}

const SummitReplayPage = lazy(() =>
  import('../games/summit/replay-page.js').then((m) => ({ default: m.SummitReplayPage })),
);

/** `/:game/replay/:token`: shared Summit replays (other games have none). */
export function SharedReplay() {
  const { game = '', token = '' } = useParams();
  const access = useCatalogAccess(game);
  if (!isSummitGameId(game)) {
    return <p className="p-8 encore-enter--soft">This game has no shared replays.</p>;
  }
  if (access === 'loading') {
    return (
      <p className="p-8 encore-enter--soft" role="status">
        Loading…
      </p>
    );
  }
  if (access === 'locked') return <BetaLockedNotice />;
  return (
    <Suspense
      fallback={
        <p className="p-8 encore-enter--soft" role="status">
          Loading replay…
        </p>
      }
    >
      <SummitContent game={game}>
        <SummitReplayPage game={game} token={token} />
      </SummitContent>
    </Suspense>
  );
}

const SummitHallOfFame = lazy(() =>
  import('../games/summit/hall-of-fame.js').then((m) => ({ default: m.SummitHallOfFame })),
);

/** `/:game/hall-of-fame`: Summit's personal gallery of winning teams. */
export function HallOfFame() {
  const { game = '' } = useParams();
  const access = useCatalogAccess(game);
  if (!isSummitGameId(game)) return <Navigate to={`/${game}`} replace />;
  if (access === 'loading') {
    return (
      <p className="p-8 encore-enter--soft" role="status">
        Loading…
      </p>
    );
  }
  if (access === 'locked') return <BetaLockedNotice />;
  return (
    <Suspense
      fallback={
        <p className="p-8 encore-enter--soft" role="status">
          Loading…
        </p>
      }
    >
      <SummitContent game={game} all>
        <SummitHallOfFame game={game} />
      </SummitContent>
    </Suspense>
  );
}

const SummitDex = lazy(() =>
  import('../games/summit/dex-page.js').then((m) => ({ default: m.SummitDex })),
);

/** `/:game/dex`: Summit species you have used, won with and MVP'd (v2). */
export function Dex() {
  const { game = '' } = useParams();
  const access = useCatalogAccess(game);
  if (!isSummitGameId(game)) return <Navigate to={`/${game}`} replace />;
  if (access === 'loading') {
    return (
      <p className="p-8 encore-enter--soft" role="status">
        Loading…
      </p>
    );
  }
  if (access === 'locked') return <BetaLockedNotice />;
  return (
    <Suspense
      fallback={
        <p className="p-8 encore-enter--soft" role="status">
          Loading…
        </p>
      }
    >
      <SummitContent game={game} all>
        <SummitDex game={game} />
      </SummitContent>
    </Suspense>
  );
}

const SummitSandbox = lazy(() =>
  import('../games/summit/sandbox-page.js').then((m) => ({ default: m.SummitSandbox })),
);

const SummitPracticePicker = lazy(() =>
  import('../games/summit/summit-practice-picker.js').then((m) => ({
    default: m.SummitPracticePicker,
  })),
);

/** `/:game/sandbox`: Summit free battles (never recorded; Premium when billing is on). */
export function Sandbox() {
  const { game = '' } = useParams();
  const access = useCatalogAccess(game);
  if (!isSummitGameId(game)) return <Navigate to={`/${game}`} replace />;
  if (access === 'loading') {
    return (
      <p className="p-8 encore-enter--soft" role="status">
        Loading…
      </p>
    );
  }
  if (access === 'locked') return <BetaLockedNotice />;
  return (
    <Suspense
      fallback={
        <p className="p-8 encore-enter--soft" role="status">
          Loading…
        </p>
      }
    >
      <SummitContent game={game} all>
        <SummitSandbox game={game} />
      </SummitContent>
    </Suspense>
  );
}

/** `/:game/challenge?beat=&day=`: send a challenge link to today's daily or the archive date. */
export function ChallengeRedirect() {
  const { game = '' } = useParams();
  const [params] = useSearchParams();
  const challenge = parseChallenge(params);
  if (!isSummitGameId(game) || !challenge) return <Navigate to={`/${game}`} replace />;
  return <Navigate to={challengeTarget(game, challenge, utcTodayIso())} replace />;
}
