import {
  battlePuzzle,
  currentTrainer,
  decodeReplayLink,
  encodeSummit,
  generateSummit,
  playStateFromReplayLink,
  puzzleContext,
  summitContent,
  type SummitPlayState,
} from '@encore/game-summit';
import { dailySeed } from '@encore/engine-core';
import { useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useSummitPrefs } from '../../lib/game-prefs.js';
import { utcTodayIso } from '../../lib/play-state-db.js';
import { BattleReportSheet } from './battle-report.js';
import { isStagedReplayToken, loadStagedReplay, stageReplayPayload } from './replay-stage.js';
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

function contextForReplay(playState: SummitPlayState) {
  const base = puzzleContext(summitContent, battlePuzzle(playState));
  const trainer = currentTrainer(playState, summitContent);
  return { ...base, trainer };
}

function resolveToken(raw: string, game: string) {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: false as const, error: 'empty' };
  const payload = isStagedReplayToken(trimmed) ? loadStagedReplay(trimmed) : trimmed;
  if (isStagedReplayToken(trimmed) && !payload) {
    return {
      ok: false as const,
      error:
        'This short replay link was saved on another device or has expired. Paste the full replay code instead.',
    };
  }
  return decodeReplayLink(payload ?? trimmed, game, summitContent, { allowPayload: true });
}

/**
 * `/summit/replay/<token>` (section 9, #4): a shared battle, re-simulated
 * locally from the link. Today's official battle stays hidden until the day
 * closes so links cannot spoil it.
 *
 * Token `load` opens a paste/upload form for long-battle and gauntlet payloads
 * (G02 / G01).
 */
export function SummitReplayPage({ game, token }: { game: string; token: string }) {
  const { prefs } = useSummitPrefs();
  const navigate = useNavigate();
  const [reportOpen, setReportOpen] = useState(false);
  const [paste, setPaste] = useState('');
  const [pasteError, setPasteError] = useState<string | null>(null);
  const isLoad = token === 'load' || token === '_';

  const decoded = useMemo(() => {
    if (isLoad) return null;
    return resolveToken(token, game);
  }, [token, game, isLoad]);

  const view = useMemo(() => {
    if (!decoded || !decoded.ok) return null;
    const playState = playStateFromReplayLink(decoded.link);
    return { playState, context: contextForReplay(playState) };
  }, [decoded]);

  const openPayload = (payload: string) => {
    const result = decodeReplayLink(payload.trim(), game, summitContent, { allowPayload: true });
    if (!result.ok) {
      setPasteError('That replay code could not be read. Check you copied the whole thing.');
      return;
    }
    const staged = stageReplayPayload(payload.trim());
    navigate(`/${game}/replay/${staged}`, { replace: true });
  };

  const onPasteSubmit = (event: FormEvent) => {
    event.preventDefault();
    setPasteError(null);
    openPayload(paste);
  };

  const onFile = async (file: File | null) => {
    if (!file) return;
    setPasteError(null);
    try {
      openPayload(await file.text());
    } catch {
      setPasteError('That file could not be read.');
    }
  };

  let body;
  if (isLoad) {
    body = (
      <form className="summit-replay-load" onSubmit={onPasteSubmit}>
        <p className="summit-replay-load__lede">
          Paste a Summit replay code, or open a downloaded replay file. Long battles and gauntlets
          use a code instead of a huge link.
        </p>
        <label className="summit-replay-load__label" htmlFor="summit-replay-paste">
          Replay code
        </label>
        <textarea
          id="summit-replay-paste"
          className="summit-replay-load__paste encore-focus-ring"
          rows={6}
          value={paste}
          onChange={(event) => setPaste(event.target.value)}
          spellCheck={false}
          autoComplete="off"
          placeholder="R1.… or J1.…"
        />
        <div className="summit-replay-load__actions">
          <button
            type="submit"
            className="summit-button encore-focus-ring"
            disabled={!paste.trim()}
          >
            Open replay
          </button>
          <label className="summit-button summit-button--quiet encore-focus-ring summit-replay-load__file">
            Open file
            <input
              type="file"
              accept=".txt,text/plain"
              hidden
              onChange={(event) => void onFile(event.target.files?.[0] ?? null)}
            />
          </label>
        </div>
        {pasteError ? (
          <p className="summit-notice summit-notice--error" role="alert">
            {pasteError}
          </p>
        ) : null}
      </form>
    );
  } else if (!decoded || !decoded.ok || !view) {
    body = (
      <div className="summit-replay-load">
        <p className="summit-notice summit-notice--error" role="alert">
          {decoded && !decoded.ok && decoded.error.includes('another device')
            ? decoded.error
            : 'This replay link is broken or from a newer version of Summit.'}
        </p>
        <p className="summit-replay-load__lede">
          Have a replay code or file?{' '}
          <Link to={`/${game}/replay/load`} className="encore-focus-ring">
            Paste it here
          </Link>
          .
        </p>
      </div>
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
