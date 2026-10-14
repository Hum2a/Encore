import type { BattleReport, LuckStat, MonReport } from '@encore/battle-engine';
import {
  battlePuzzle,
  battleSetup,
  type ContentRegistry,
  type puzzleContext,
  type SummitPlayState,
} from '@encore/game-summit';
import { useEffect, useRef, useState } from 'react';
import { takeBattleClient, type BattleClientLike } from './engine.js';
import { luckLabel } from './summit-helpers.js';

export interface BattleReportSheetProps {
  playState: SummitPlayState;
  context: ReturnType<typeof puzzleContext>;
  onClose: () => void;
  content?: ContentRegistry;
  clientFactory?: () => { client: Promise<BattleClientLike>; started: number };
}

function LuckRow({ label, stat }: { label: string; stat: LuckStat }) {
  return (
    <tr>
      <th scope="row">{label}</th>
      <td>{stat.observed}</td>
      <td>{stat.expected.toFixed(1)}</td>
    </tr>
  );
}

function TeamTable({ title, mons }: { title: string; mons: MonReport[] }) {
  return (
    <table className="summit-report__table">
      <caption>{title}</caption>
      <thead>
        <tr>
          <th scope="col">Pokémon</th>
          <th scope="col">Dealt</th>
          <th scope="col">Taken</th>
          <th scope="col">KOs</th>
        </tr>
      </thead>
      <tbody>
        {mons.map((m) => (
          <tr key={`${m.side}${m.slot}`} className={m.fainted ? 'summit-report__down' : undefined}>
            <th scope="row">
              {m.name}
              {m.fainted ? <span className="summit-visually-hidden"> (fainted)</span> : null}
            </th>
            <td>{Math.round(m.damageDealt)}%</td>
            <td>{Math.round(m.damageTaken)}%</td>
            <td>{m.kos}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/**
 * Battle report (section 9, #5): the worker re-simulates the journal and
 * analyses it (`report` RPC). MVP, damage per Pokémon, KOs and a luck meter.
 */
export function BattleReportSheet({
  playState,
  context,
  onClose,
  content,
  clientFactory,
}: BattleReportSheetProps) {
  const [report, setReport] = useState<BattleReport | null>(null);
  const [failed, setFailed] = useState(false);
  const dialog = useRef<HTMLDivElement>(null);

  useEffect(() => {
    dialog.current?.focus();
    let cancelled = false;
    let client: BattleClientLike | null = null;
    (async () => {
      try {
        client = await (clientFactory ?? takeBattleClient)().client;
        if (!client.report) throw new Error('report unavailable');
        const result = await client.report(
          battleSetup(battlePuzzle(playState), playState.lead, content),
          playState.turns.map((t) => t.action),
        );
        if (!cancelled) setReport(result);
      } catch {
        if (!cancelled) setFailed(true);
      } finally {
        void client?.dispose().catch(() => undefined);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [playState, clientFactory, content]);

  const trainer = context.trainer.name;
  return (
    <div
      className="encore-sheet-backdrop summit-sheet-backdrop"
      onKeyDown={(event) => {
        if (event.key === 'Escape') onClose();
      }}
    >
      <div
        className="encore-sheet summit-report"
        role="dialog"
        aria-modal="true"
        aria-labelledby="summit-report-title"
        tabIndex={-1}
        ref={dialog}
      >
        <div className="encore-sheet__header">
          <h2 className="encore-sheet__title" id="summit-report-title">
            Battle report
          </h2>
        </div>
        {failed ? (
          <p role="alert">The report could not be built for this battle.</p>
        ) : !report ? (
          <p role="status">Analysing the battle…</p>
        ) : (
          <>
            <dl className="summit-report__headline">
              <div>
                <dt>MVP</dt>
                <dd>{report.mvp?.name ?? 'Nobody'}</dd>
              </div>
              <div>
                <dt>Biggest hit</dt>
                <dd>
                  {report.biggestHit
                    ? `${report.biggestHit.side === 'r' ? `${trainer}'s ` : ''}${report.biggestHit.name}'s ${report.biggestHit.move} (${Math.round(report.biggestHit.percent)}%)`
                    : 'None'}
                </dd>
              </div>
              <div>
                <dt>Turns</dt>
                <dd>{report.turns}</dd>
              </div>
            </dl>
            <section aria-labelledby="summit-luck-title" className="summit-report__luck">
              <h3 id="summit-luck-title">Luck: {luckLabel(report.luckMeter)}</h3>
              <div
                className="summit-report__meter"
                role="meter"
                aria-label="Luck meter"
                aria-valuemin={-100}
                aria-valuemax={100}
                aria-valuenow={report.luckMeter}
                aria-valuetext={`${luckLabel(report.luckMeter)} (${report.luckMeter})`}
              >
                <span style={{ left: `${(report.luckMeter + 100) / 2}%` }} />
              </div>
              <table className="summit-report__table">
                <caption>Your luck against the odds</caption>
                <thead>
                  <tr>
                    <th scope="col">Event</th>
                    <th scope="col">Happened</th>
                    <th scope="col">Expected</th>
                  </tr>
                </thead>
                <tbody>
                  <LuckRow label="Your critical hits" stat={report.luck.player.crits} />
                  <LuckRow label="Your misses" stat={report.luck.player.misses} />
                  <LuckRow label="Your added effects" stat={report.luck.player.secondary} />
                  <LuckRow label={`${trainer}'s critical hits`} stat={report.luck.trainer.crits} />
                  <LuckRow label={`${trainer}'s misses`} stat={report.luck.trainer.misses} />
                </tbody>
              </table>
            </section>
            <TeamTable title="Your team" mons={report.mons.filter((m) => m.side === 'p')} />
            <TeamTable
              title={`${trainer}'s team`}
              mons={report.mons.filter((m) => m.side === 'r')}
            />
          </>
        )}
        <button
          type="button"
          className="summit-button summit-button--quiet encore-focus-ring"
          onClick={onClose}
        >
          Close
        </button>
      </div>
    </div>
  );
}
