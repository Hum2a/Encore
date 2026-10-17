import {
  SUMMIT_BADGES,
  shinyDaySlot,
  battlePuzzle,
  battleScore,
  voluntarySwitchCount,
  coachAdvice,
  getRuleset,
  planReplayShare,
  carryFor,
  gauntletOpponents,
  puzzleContext,
  puzzleTier,
  stageOf,
  resultFromState,
  summitContent,
  hallOfFameEntry,
  summitShareCard,
  summitShareText,
  type SummitMove,
  type SummitPlayState,
  type SummitPuzzle,
} from '@encore/game-summit';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { SummitDayStats } from '@encore/shared';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { track } from '../../lib/analytics.js';
import { challengeVerdict, parseChallenge } from '../../lib/summit-challenge.js';
import { fetchSummitDayStats } from '../../lib/leaderboard-api.js';
import { useSummitPrefs } from '../../lib/game-prefs.js';
import { dailyPlayStateKey, playStateKey, utcTodayIso } from '../../lib/play-state-db.js';
import { summitTierSuffix } from '../../routes/host-adapters/summit.js';
import { subscribeSummitSyncNotices, takeSummitSyncNotice } from '../../lib/progress-sync.js';
import type { GameBoardProps } from '../registry.js';
import { BattlePanel } from './battle-panel.js';
import { CoachPanel } from './coach-panel.js';
import { ShinySlotContext } from './shiny-context.js';
import { DraftPicker } from './draft-picker.js';
import { BattleReportSheet } from './battle-report.js';
import {
  challengeLinkPreview,
  clampBeatScore,
  otherLiveChallenges,
  playOutcomeSting,
  SHARE_BG_DEFAULTS,
  type ShareExportOptions,
} from './delight-helpers.js';
import { GauntletBreak } from './gauntlet-break.js';
import { PreBattle } from './pre-battle.js';
import {
  downloadReplayPayload,
  replayPayloadShareText,
  stageReplayPayload,
} from './replay-stage.js';
import { ReplayViewer } from './replay-viewer.js';
import { SummitSkinProvider } from './slots/index.js';
import { useSkin } from './slots/registry.js';
import { topPercent } from './leaderboard-helpers.js';
import { TodayStatsPanel } from './today-stats.js';
import { loadLockDeviceHint, rememberLastLoss, rememberRematchPuzzle } from './qol-local.js';
import { lockCopy, outcomeStingDelayMs, REMATCH_SEED_COPY, resultVoiceLine } from './qol-wave.js';
import { SUMMIT_HOW_TO, summitBattleEndProps } from './summit-helpers.js';
import { SummitHub } from './summit-hub.js';
import { useBattle } from './use-battle.js';
import { useBattleFeedback } from './use-battle-feedback.js';
import { HallOfFameParade } from './hall-of-fame.js';
import { bestScoreForChallenge, loadHallOfFame, recordHallOfFame } from './hall-of-fame-store.js';
import { recordLocalBadges } from './badges-store.js';

type Pip = 'standing' | 'down' | 'unknown';

/** Unknown protocol kinds already reported this session. */
const reportedProtocolKinds = new Set<string>();

/**
 * Shows a notice when account sync replaced this battle with the copy from
 * another device (divergent journals keep the server copy).
 */
function useSyncNotice(storageKey: string | null): boolean {
  const [replaced, setReplaced] = useState(false);
  useEffect(() => {
    if (!storageKey) return;
    const check = () => {
      if (takeSummitSyncNotice(storageKey)) setReplaced(true);
    };
    check();
    return subscribeSummitSyncNotices(check);
  }, [storageKey]);
  return replaced;
}

function SummitBoardInner(props: GameBoardProps) {
  const puzzle = props.puzzle as SummitPuzzle;
  const playState = props.playState as SummitPlayState;
  const gameId = props.gameId ?? puzzle.challengeId;
  const mode = props.mode ?? 'daily';
  const date = props.date ?? null;
  const practice = mode === 'practice';
  const { slots } = useSkin();
  const { prefs, updatePrefs } = useSummitPrefs();
  const navigate = useNavigate();
  // Draft days fight with the kept sets; every other day this is the puzzle.
  const fightPuzzle = useMemo(
    () => battlePuzzle({ puzzle, ...(playState.drafted ? { drafted: playState.drafted } : {}) }),
    [puzzle, playState.drafted],
  );
  const context = useMemo(() => puzzleContext(summitContent, fightPuzzle), [fightPuzzle]);
  // Gauntlets: who is next, and who was just beaten (shown while its last messages play).
  const stage = stageOf(playState);
  const lineup = useMemo(
    () => (playState.gauntlet ? gauntletOpponents(summitContent, fightPuzzle) : null),
    [playState.gauntlet, fightPuzzle],
  );
  const offer = useMemo(
    () => (playState.draftPick ? puzzleContext(summitContent, puzzle).team : null),
    [puzzle, playState.draftPick],
  );
  const [drafting, setDrafting] = useState(false);
  const setName = useCallback(
    (id: string) => {
      const set = context.pool.sets.find((s) => s.id === id);
      return set ? (set.name ?? set.species) : id;
    },
    [context],
  );
  const onMove = props.onMove as (move: SummitMove) => boolean | void;

  const [finishing, setFinishing] = useState(false);
  const foe = lineup ? lineup.opponents[finishing ? stage - 1 : stage]! : context.trainer;
  const battleContext = useMemo(() => ({ ...context, trainer: foe }), [context, foe]);

  const battle = useBattle({
    puzzle: fightPuzzle,
    playState,
    onMove,
    trainerName: foe.name,
    queue: { textSpeed: prefs.textSpeed, autoAdvance: prefs.autoAdvance },
    lockKey: mode === 'daily' && date ? `encore:summit:${gameId}:${date}` : null,
    forecast: prefs.damageRanges,
    onEngineLoaded: (ms) => track('summit_engine_loaded', { gameId, mode, ms }),
    onError: (fault) => track('summit_worker_error', { gameId, mode, code: fault.code }),
    onVoid: (code) => track('summit_replay_rejected', { gameId, mode, code }),
    onUnknownProtocol: (kind) => {
      if (reportedProtocolKinds.has(kind)) return;
      reportedProtocolKinds.add(kind);
      track('battle_unknown_protocol', { gameId, kind });
    },
  });

  useBattleFeedback(battle.queue.state.current, battle.queue.playing, prefs);

  // Keep the battle on screen until a won gauntlet battle's last messages finish.
  useEffect(() => {
    setFinishing(battle.status === 'cleared' && battle.queue.playing);
  }, [battle.status, battle.queue.playing]);

  // One battle_end per attempt that finishes while this board is open; wins
  // also enter the Hall of Fame (and get the parade).
  const phaseRef = useRef(playState.phase);
  const [freshWin, setFreshWin] = useState(false);
  const [hofCeremonyKey, setHofCeremonyKey] = useState<string | null>(null);
  const [priorChallengeBest, setPriorChallengeBest] = useState<number | null | undefined>(
    undefined,
  );
  const [newBadges, setNewBadges] = useState<string[]>([]);
  useEffect(() => {
    const previous = phaseRef.current;
    phaseRef.current = playState.phase;
    if (previous !== 'battle' || playState.phase !== 'over') return;
    const props = summitBattleEndProps(playState);
    if (props) track('summit_battle_end', { gameId, mode, ...props });
    const entry = hallOfFameEntry(playState, {
      mode,
      day: practice ? null : date,
      wonAt: new Date().toISOString(),
    });
    if (entry) {
      setPriorChallengeBest(
        bestScoreForChallenge(
          loadHallOfFame().filter((e) => e.challengeId === entry.challengeId),
          entry.challengeId,
        ),
      );
      recordHallOfFame(entry);
      setFreshWin(true);
      setHofCeremonyKey(entry.id);
    }
    // Official results earn badges (the server awards signed-in players too).
    const result = resultFromState(playState);
    if (!practice && result) {
      const won = loadHallOfFame()
        .filter((e) => e.mode !== 'practice')
        .map((e) => e.challengeId);
      setNewBadges(
        recordLocalBadges(
          gameId,
          {
            ...result,
            switches: voluntarySwitchCount(playState),
            teamSize: battlePuzzle(playState).teamSetIds.length,
          },
          won,
        ).map((b) => b.id),
      );
    }
  }, [playState, gameId, mode, practice, date]);
  const parade = useMemo(
    () =>
      [playState.lead, ...context.team.map((_, i) => i).filter((i) => i !== playState.lead)].map(
        (slot) => ({ species: context.team[slot]!.species, lead: slot === playState.lead }),
      ),
    [context, playState.lead],
  );

  const syncKey =
    mode === 'daily' && date
      ? dailyPlayStateKey(gameId, date, puzzleTier(playState.puzzle))
      : mode === 'archive' && date
        ? playStateKey(gameId, `archive:${date}${summitTierSuffix(puzzleTier(playState.puzzle))}`)
        : null;
  const replacedBySync = useSyncNotice(syncKey);
  const [searchParams] = useSearchParams();
  // A friend's challenge applies to the same battle (that day's daily or archive date).
  const challenge = useMemo(() => {
    const parsed = parseChallenge(searchParams);
    return parsed && !practice && parsed.day === date ? parsed : null;
  }, [searchParams, practice, date]);

  const [entered, setEntered] = useState(mode !== 'daily' || playState.phase !== 'lead');
  const [resultOpen, setResultOpen] = useState(false);
  const [replayOpen, setReplayOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [dayStats, setDayStats] = useState<SummitDayStats | null>(null);
  const [shareOpts, setShareOpts] = useState<ShareExportOptions>(() => ({
    ...SHARE_BG_DEFAULTS,
    skin: prefs.skin,
  }));
  const [challengeBeat, setChallengeBeat] = useState<number | null>(null);
  const stingKey = useRef<string | null>(null);

  // Official dailies: percentile and rank once the result has been recorded.
  const officialOver = mode === 'daily' && Boolean(date) && playState.phase === 'over';
  useEffect(() => {
    if (!officialOver || !resultOpen || !date || playState.outcome === 'void') return;
    let cancelled = false;
    const load = (retries: number) => {
      void fetchSummitDayStats(gameId, date, puzzleTier(playState.puzzle))
        .then((stats) => {
          if (cancelled) return;
          if (!stats.viewer && retries > 0) {
            window.setTimeout(() => load(retries - 1), 1500);
            return;
          }
          setDayStats(stats);
        })
        .catch(() => undefined);
    };
    load(2);
    return () => {
      cancelled = true;
    };
  }, [officialOver, resultOpen, gameId, date, playState.outcome, playState.puzzle]);
  const onFinished = useCallback(() => setResultOpen(true), []);

  // Z02: one victory/defeat sting when the result sheet opens (sound pref).
  useEffect(() => {
    if (!resultOpen || playState.phase !== 'over' || !playState.outcome) return;
    const key = `${gameId}:${date ?? 'x'}:${playState.turns.length}:${playState.outcome}`;
    if (stingKey.current === key) return;
    stingKey.current = key;
    const voice = resultVoiceLine(playState.outcome, context.trainer.name, playState.forfeited);
    const timer = window.setTimeout(
      () => playOutcomeSting(playState.outcome!, prefs),
      outcomeStingDelayMs(voice),
    );
    return () => window.clearTimeout(timer);
  }, [
    resultOpen,
    playState.phase,
    playState.outcome,
    playState.forfeited,
    playState.turns.length,
    gameId,
    date,
    prefs,
    context.trainer.name,
  ]);

  useEffect(() => {
    if (playState.phase !== 'over' || playState.outcome !== 'lost') return;
    rememberLastLoss({
      puzzle: playState.puzzle,
      trainerName: context.trainer.name,
      foeSetIds: context.trainer.team.map((set) => set.id),
    });
  }, [playState.phase, playState.outcome, playState.puzzle, context.trainer]);

  const result = resultFromState(playState);
  const score = result ? battleScore(result) : null;
  const challengeId = playState.puzzle?.challengeId;
  const challengeBestForSheet =
    priorChallengeBest !== undefined
      ? priorChallengeBest
      : challengeId
        ? bestScoreForChallenge(loadHallOfFame(), challengeId)
        : undefined;
  const last = playState.turns[playState.turns.length - 1]?.snapshot ?? battle.snapshot;
  const pips = (side: 'p' | 'r'): Pip[] =>
    (last?.[side] ?? []).map((mon) => (mon.fainted ? 'down' : 'standing'));

  const shareReplay = async () => {
    const plan = planReplayShare(playState);
    if (!plan) {
      setCopied('This battle cannot be shared as a replay.');
      return;
    }
    const origin = window.location.origin;
    const note = mode === 'daily' ? ' It opens for others after today ends (00:00 UTC).' : '';

    if (plan.kind === 'link') {
      const url = `${origin}/${gameId}/replay/${plan.token}`;
      try {
        await navigator.clipboard.writeText(url);
        setCopied(`Replay link copied.${note}`);
      } catch {
        setCopied(url);
      }
      return;
    }

    const payload = plan.kind === 'payload' ? plan.token : plan.full.token;
    const staged = stageReplayPayload(payload);
    const localUrl = `${origin}/${gameId}/replay/${staged}`;
    downloadReplayPayload(payload, `summit-replay-${gameId}.txt`);

    let text: string;
    if (plan.kind === 'stages') {
      const lines = [
        'Summit gauntlet replay codes (paste at the load page):',
        `Full run:`,
        payload,
        '',
        ...plan.stages.flatMap((stage) => [stage.label + ':', stage.share.token, '']),
        `Paste any code at ${origin}/${gameId}/replay/load`,
        `Short local link on this device: ${localUrl}`,
      ];
      text = lines.join('\n');
    } else {
      text = `${replayPayloadShareText(gameId, payload, origin)}\nShort local link on this device: ${localUrl}`;
    }

    try {
      await navigator.clipboard.writeText(text);
      setCopied(
        plan.kind === 'stages'
          ? 'Gauntlet replay codes copied and a file downloaded. Friends paste a code at Shared replay → load.'
          : 'Battle too long for a chat link. Replay code copied and a file downloaded - friends paste it at Shared replay → load.',
      );
    } catch {
      setCopied(text);
    }
  };

  const share = async () => {
    const text = summitShareText(playState, {
      day: practice ? 'Practice' : (date ?? 'Archive'),
      url: `${window.location.origin}/${gameId}`,
    });
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied('Result copied. Paste it anywhere.');
    } catch {
      setCopied(text);
    }
  };

  const shareImage = async () => {
    const day = practice ? 'Practice' : (date ?? 'Archive');
    // Today's official six stay hidden (tiles), like the text share.
    const card = summitShareCard(playState, { day, revealTeam: mode !== 'daily' });
    const text = summitShareText(playState, { day, url: `${window.location.origin}/${gameId}` });
    if (!card || !text) return;
    try {
      const { renderShareCard, shareCardImage } = await import('./share-card.js');
      const blob = await renderShareCard(card, { ...shareOpts, skin: prefs.skin });
      const outcome = await shareCardImage(blob, text, `summit-${day.toLowerCase()}.png`);
      if (outcome === 'downloaded') setCopied('Result image saved.');
      track('summit_share_image', { gameId, mode, outcome });
    } catch {
      setCopied('The image could not be made. Use Share for the text instead.');
    }
  };

  const syncNotice = replacedBySync ? (
    <div className="summit-notice" role="alert">
      <p>This battle was continued on another device, so that copy was kept. Reload to see it.</p>
      <button
        type="button"
        className="summit-button encore-focus-ring"
        onClick={() => window.location.reload()}
      >
        Reload
      </button>
    </div>
  ) : null;

  const challengeBanner = challenge ? (
    <p className="summit-notice summit-challenge" role="status">
      Challenge: beat {challenge.from ? `${challenge.from}'s` : 'a friend\u2019s'} Battle Score of{' '}
      <strong>{challenge.beat}</strong> on this battle.
    </p>
  ) : null;

  const challengeBeatValue = challengeBeat ?? score?.score ?? 0;
  const challengePreview =
    date && score
      ? challengeLinkPreview(window.location.origin, gameId, date, challengeBeatValue)
      : null;

  const copyChallengeLink = async () => {
    if (!challengePreview) return;
    try {
      await navigator.clipboard.writeText(challengePreview.url);
      setCopied('Challenge link copied. Send it to a friend.');
    } catch {
      setCopied(challengePreview.url);
    }
  };

  const moreLive =
    playState.outcome === 'won' && !practice
      ? otherLiveChallenges(date ?? utcTodayIso(), gameId)
      : [];

  if (playState.phase === 'lead' && stage > 0 && lineup && !finishing) {
    return (
      <>
        {syncNotice}
        {challengeBanner}
        {battle.readOnly ? (
          <p className="summit-notice" role="status">
            {lockCopy(battle.lock, loadLockDeviceHint())}
          </p>
        ) : null}
        <GauntletBreak
          opponents={lineup.opponents}
          stage={stage}
          team={context.team}
          carry={carryFor(playState, lineup) ?? []}
          restore={lineup.restore}
          revive={lineup.revive}
          lead={playState.lead}
          disabled={battle.readOnly || battle.busy}
          onLead={(slot) => onMove({ type: 'lead', idx: slot })}
          onStart={() => {
            track('summit_battle_start', { gameId, mode, lead: playState.lead, stage });
            void battle.start();
          }}
        />
      </>
    );
  }

  if (playState.phase === 'lead' && !entered) {
    return (
      <>
        {challengeBanner}
        <SummitHub
          gameId={gameId}
          date={date}
          trainer={context.trainer}
          location={context.location}
          playState={playState}
          {...(lineup ? { lineup: lineup.opponents } : {})}
          onEnter={() => setEntered(true)}
          howTo={SUMMIT_HOW_TO}
          {...(playState.draftPick ? { enterLabel: 'See today’s offer' } : {})}
        />
      </>
    );
  }

  if (playState.phase === 'lead' && offer && (!playState.drafted || drafting)) {
    return (
      <>
        {syncNotice}
        {challengeBanner}
        <DraftPicker
          offer={offer}
          pick={playState.draftPick!}
          initial={playState.drafted ?? []}
          disabled={battle.readOnly}
          gameId={gameId}
          ruleset={context.challenge.ruleset}
          onConfirm={(picks) => {
            if (onMove({ type: 'draft', picks }) !== false) setDrafting(false);
          }}
        />
      </>
    );
  }

  if (playState.phase === 'lead' && !finishing) {
    return (
      <>
        {syncNotice}
        {challengeBanner}
        {offer ? (
          <button
            type="button"
            className="summit-button summit-button--quiet encore-focus-ring"
            disabled={battle.readOnly || battle.busy}
            onClick={() => setDrafting(true)}
          >
            Change your draft
          </button>
        ) : null}
        {battle.readOnly ? (
          <p className="summit-notice" role="status">
            {lockCopy(battle.lock, loadLockDeviceHint())}
          </p>
        ) : null}
        <PreBattle
          gameId={gameId}
          team={context.team}
          trainer={foe}
          ruleset={context.challenge.ruleset}
          lead={playState.lead}
          practice={practice}
          archive={mode === 'archive'}
          date={date}
          disabled={battle.readOnly || battle.busy}
          onLead={(slot) => {
            if (onMove({ type: 'lead', idx: slot }) !== false) {
              track('summit_lead_set', { gameId, mode, slot });
            }
          }}
          onStart={() => {
            track('summit_battle_start', { gameId, mode, lead: playState.lead });
            void battle.start();
          }}
          coach={
            <CoachPanel
              advice={
                playState.coached
                  ? coachAdvice(
                      context.team,
                      context.trainer,
                      getRuleset(context.challenge.ruleset).generation,
                      context.challenge.modifiers,
                    )
                  : null
              }
              practice={practice}
              showCostTip={!practice && !prefs.coachTipDismissed}
              onDismissCostTip={() => updatePrefs({ coachTipDismissed: true })}
              disabled={battle.readOnly || battle.busy}
              onAsk={() => {
                if (onMove({ type: 'coach' }) !== false)
                  track('summit_coach_used', { gameId, mode });
              }}
              onLead={(slot) => onMove({ type: 'lead', idx: slot })}
            />
          }
        />
      </>
    );
  }

  const outcome = playState.outcome ?? 'lost';
  const soundPrompt =
    !practice &&
    outcome === 'won' &&
    !playState.forfeited &&
    !prefs.sound &&
    !prefs.soundPromptDismissed;
  return (
    <>
      {syncNotice}
      {challengeBanner}
      <BattlePanel
        battle={battle}
        playState={playState}
        context={battleContext}
        practice={practice}
        damageRanges={prefs.damageRanges}
        onFinished={onFinished}
      />
      {playState.phase === 'over' && !resultOpen && !battle.queue.playing ? (
        <button
          type="button"
          className="summit-button encore-focus-ring summit-panel__result"
          onClick={() => setResultOpen(true)}
        >
          See result
        </button>
      ) : null}
      {copied ? (
        <p className="summit-notice" role="status">
          {copied}
        </p>
      ) : null}
      <slots.ResultSheet
        open={resultOpen && playState.phase === 'over'}
        outcome={outcome}
        forfeited={playState.forfeited}
        trainerName={context.trainer.name}
        playerPips={pips('p')}
        trainerPips={pips('r')}
        left={result?.left ?? 0}
        turns={result?.turns ?? last?.turn ?? 0}
        score={score}
        streak={null}
        {...(challengeBestForSheet !== undefined
          ? { priorChallengeBest: challengeBestForSheet }
          : {})}
        rankSlot={
          <>
            {newBadges.length ? (
              <p className="summit-result__badges" role="status">
                New badge{newBadges.length === 1 ? '' : 's'}:{' '}
                {newBadges
                  .map((id) => SUMMIT_BADGES.find((badge) => badge.id === id)?.name ?? id)
                  .join(', ')}
              </p>
            ) : null}
            {challenge && score ? (
              <p className="summit-result__challenge">{challengeVerdict(challenge, score.score)}</p>
            ) : null}
            {dayStats?.viewer ? (
              <p className="summit-result__percentile">
                {topPercent(dayStats.viewer.percentile)} of {dayStats.plays} official battle
                {dayStats.plays === 1 ? '' : 's'} today
                {dayStats.viewer.rank ? `, rank ${dayStats.viewer.rank}` : ''}.{' '}
                <Link to={`/${gameId}/leaderboard`} className="encore-focus-ring">
                  See the board
                </Link>
              </p>
            ) : null}
            {dayStats ? <TodayStatsPanel stats={dayStats} nameOf={setName} /> : null}
          </>
        }
        {...(playState.outcome === 'won' && !playState.forfeited
          ? {
              hofSlot: (
                <HallOfFameParade
                  team={parade}
                  animate={freshWin && prefs.animations}
                  galleryTo={`/${gameId}/hall-of-fame`}
                  score={score?.score}
                  turns={result?.turns}
                  left={result?.left}
                  teamSize={battlePuzzle(playState).teamSetIds.length}
                  {...(hofCeremonyKey && freshWin ? { ceremonyKey: hofCeremonyKey } : {})}
                />
              ),
            }
          : {})}
        practice={practice}
        onShare={() => void share()}
        onShareReplay={() => void shareReplay()}
        onShareImage={() => void shareImage()}
        shareImageOptions={
          <fieldset className="summit-share-options__fields">
            <legend>Share image options</legend>
            <label>
              Background{' '}
              <select
                className="encore-focus-ring"
                value={shareOpts.background}
                onChange={(e) =>
                  setShareOpts((o) => ({
                    ...o,
                    background: e.target.value as ShareExportOptions['background'],
                  }))
                }
              >
                <option value="paper">Paper</option>
                <option value="ink">Ink</option>
                <option value="stage">Stage</option>
              </select>
            </label>
            <label>
              <input
                type="checkbox"
                checked={shareOpts.shiny}
                onChange={(e) => setShareOpts((o) => ({ ...o, shiny: e.target.checked }))}
              />{' '}
              Shiny sprites
            </label>
            <p className="summit-share-options__hint">
              Uses your current battle skin ({prefs.skin}) for stage tint.
            </p>
          </fieldset>
        }
        {...(!practice && date && score && challengePreview
          ? {
              challengeEditor: {
                beat: challengeBeatValue,
                preview: challengePreview.blurb,
                onBeatChange: (beat: number) => setChallengeBeat(clampBeatScore(beat)),
                onCopy: () => void copyChallengeLink(),
              },
            }
          : {})}
        {...(moreLive.length ? { moreChallenges: moreLive } : {})}
        onReport={() => {
          setResultOpen(false);
          setReportOpen(true);
        }}
        onReplay={() => {
          setResultOpen(false);
          setReplayOpen(true);
          track('summit_replay_viewed', { gameId, mode });
        }}
        {...(!practice && date
          ? { onPractice: () => navigate(`/${gameId}/practice?today=${date}`) }
          : {})}
        {...(practice && battle.canUndo
          ? {
              onUndo: () => {
                setResultOpen(false);
                void battle.undo();
              },
            }
          : {})}
        {...(practice
          ? {
              rematchNote: REMATCH_SEED_COPY,
              onRematch: () => {
                rememberRematchPuzzle(playState.puzzle);
                setResultOpen(false);
                const token = crypto.randomUUID();
                navigate(`/${gameId}/practice?preset=rematch&token=${encodeURIComponent(token)}`, {
                  replace: true,
                });
              },
            }
          : {})}
        {...(practice && props.onPlayAgain
          ? {
              onNewBattle: () => {
                setResultOpen(false);
                props.onPlayAgain?.();
                navigate(`/${gameId}/practice`, { replace: true });
              },
            }
          : {})}
        onHome={() => navigate('/')}
        {...(soundPrompt
          ? {
              soundPrompt: resultOpen,
              onEnableSound: () => updatePrefs({ sound: true, soundPromptDismissed: true }),
              onDismissSoundPrompt: () => updatePrefs({ soundPromptDismissed: true }),
            }
          : {})}
        onClose={() => setResultOpen(false)}
      />
      {replayOpen ? (
        <ReplayViewer
          playState={playState}
          context={context}
          onClose={() => setReplayOpen(false)}
          onRejected={() => track('summit_replay_rejected', { gameId, mode, code: 'replay' })}
          onReport={() => {
            setReplayOpen(false);
            setReportOpen(true);
          }}
        />
      ) : null}
      {reportOpen ? (
        <BattleReportSheet
          playState={playState}
          context={context}
          onClose={() => setReportOpen(false)}
        />
      ) : null}
    </>
  );
}

/** The shiny-day slot for official days (daily and archive), never practice. */
function shinyFor(props: GameBoardProps): number | null {
  const puzzle = props.puzzle as SummitPuzzle | undefined;
  const state = props.playState as SummitPlayState | undefined;
  if (!puzzle || !state || props.mode === 'practice' || !props.date) return null;
  return shinyDaySlot(puzzle.challengeId, props.date, battlePuzzle(state).teamSetIds.length);
}

/** Summit board (GameBoardProps). The host persists every move before the board animates it. */
export function SummitBoard(props: GameBoardProps) {
  const { prefs } = useSummitPrefs();
  return (
    <SummitSkinProvider skinId={prefs.skin}>
      <div
        className={`summit-board${prefs.animations ? '' : ' summit-board--still'}`}
        data-mode={props.mode ?? 'daily'}
        data-speed={prefs.textSpeed}
      >
        <ShinySlotContext.Provider value={shinyFor(props)}>
          <SummitBoardInner {...props} />
        </ShinySlotContext.Provider>
      </div>
    </SummitSkinProvider>
  );
}
