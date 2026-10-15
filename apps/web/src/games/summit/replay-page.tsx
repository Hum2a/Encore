import {
  battlePuzzle,
  decodeReplayLink,
  encodeSummit,
  generateSummit,
  puzzleContext,
  summitContent,
  type SummitPlayState,
} from '@encore/game-summit';
import { dailySeed } from '@encore/engine-core';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useSummitPrefs } from '../../lib/game-prefs.js';
import { utcTodayIso } from '../../lib/play-state-db.js';
import { BattleReportSheet } from './battle-report.js';
import { ReplayViewer } from './replay-viewer.js';
import { SummitSkinProvider } from './slots/index.js';

/** True when the puzzle is today's official daily (its replay waits for 00:00 UTC). */
function isTodaysOfficial(gameId: string, encoded: string): boolean {
  const today = utcTodayIso();
  try {
    const official = generateSummit(
      summitContent,
      gameId,
      dailySeed(gameId, today, 'medium'),
      today,
    );
    // Every tier plays the day's six: strip the tier suffix before comparing.
    return encodeSummit(official.puzzle) === encoded.replace(/\|[eh]$/, '');
  } catch {
    return false;
  }
}

/**
 * `/summit/replay/<token>` (section 9, #4): a shared battle, re-simulated
 * locally from the link. Today's official battle stays hidden until the day
 * closes so links cannot spoil it.
 */
export function SummitReplayPage({ game, token }: { game: string; token: string }) {
  const { prefs } = useSummitPrefs();
  const navigate = useNavigate();
  const [reportOpen, setReportOpen] = useState(false);
  const decoded = useMemo(() => decodeReplayLink(token, game), [token, game]);
  const view = useMemo(() => {
    if (!decoded.ok) return null;
    const { link } = decoded;
    const playState = {
      puzzle: link.puzzle,
      phase: 'over',
      lead: link.lead,
      turns: link.actions.map((action, i) => ({
        action,
        logHash: i === link.actions.length - 1 ? link.finalHash : -1,
      })),
      outcome: link.outcome,
      forfeited: false,
      voidReason: null,
      ...(link.drafted ? { drafted: link.drafted, draftPick: link.drafted.length } : {}),
    } as unknown as SummitPlayState;
    return { playState, context: puzzleContext(summitContent, battlePuzzle(playState)) };
  }, [decoded]);

  let body;
  if (!decoded.ok || !view) {
    body = (
      <p className="summit-notice summit-notice--error" role="alert">
        This replay link is broken or from a newer version of Summit.
      </p>
    );
  } else if (isTodaysOfficial(game, encodeSummit(decoded.link.puzzle))) {
    body = (
      <p className="summit-notice" role="status">
        This is today&apos;s official battle. Its replay opens after the day ends at 00:00 UTC, so
        nobody gets spoiled. Play it yourself first!
      </p>
    );
  } else {
    body = (
      <>
        <ReplayViewer
          playState={view.playState}
          context={view.context}
          onClose={() => navigate(`/${game}`)}
          onReport={() => setReportOpen(true)}
        />
        {reportOpen ? (
          <BattleReportSheet
            playState={view.playState}
            context={view.context}
            onClose={() => setReportOpen(false)}
          />
        ) : null}
      </>
    );
  }

  return (
    <SummitSkinProvider skinId={prefs.skin}>
      <main className="summit-lb">
        <header className="summit-lb__header">
          <Link to={`/${game}`} className="summit-button summit-button--quiet encore-focus-ring">
            Play Summit
          </Link>
          <h1 className="summit-archive__title">Shared replay</h1>
        </header>
        {body}
      </main>
    </SummitSkinProvider>
  );
}
