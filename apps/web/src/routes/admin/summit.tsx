import { SummitPoolDraft } from './summit-pool-draft.js';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  adminApi,
  type SummitBattleEntry,
  type SummitVerifyIssue,
  type SummitCalendarDay,
  type SummitDayInfo,
} from '../../lib/admin-api.js';
import { latestChallenge, summitChallengeIds } from '@encore/game-summit/challenges';
import { utcTodayIso } from '../../lib/play-state-db.js';
import { useAdminConfirm } from './admin-confirm.js';
import { AdminPage } from './shell.js';
import { BAND, effectiveDay, formatWinRate, winRateOutOfBand } from './summit-helpers.js';

function DaySummary({ info }: { info: SummitDayInfo }) {
  return (
    <>
      <strong>{info.lead}</strong> lead: {info.team.join(', ')}
      <br />
      <span className="admin-shell__muted">
        vs {info.trainer} ({info.challengeId}@{info.contentVersion})
      </span>
    </>
  );
}

/**
 * `/admin/summit` (S11): the next 30 days of official battles with their
 * static balance score and offline simulated win rate, staff overrides for
 * future dates (another fair-day candidate or a pasted puzzle), and
 * leaderboard moderation for any day.
 */
export function AdminSummit() {
  const [gameId, setGameId] = useState('summit');
  const [days, setDays] = useState<SummitCalendarDay[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<SummitCalendarDay | null>(null);
  const [source, setSource] = useState<'attempt' | 'encoded'>('attempt');
  const [attempt, setAttempt] = useState('0');
  const [encoded, setEncoded] = useState('');
  const [note, setNote] = useState('');
  const [modDate, setModDate] = useState(utcTodayIso());
  const [entries, setEntries] = useState<SummitBattleEntry[] | null>(null);
  const [modTier, setModTier] = useState('medium');
  const [issues, setIssues] = useState<SummitVerifyIssue[] | null>(null);
  const { ask, sheet } = useAdminConfirm();

  async function loadDays() {
    setBusy(true);
    setErr(null);
    try {
      setDays((await adminApi.summitCalendar(gameId)).days);
    } catch (e) {
      setDays([]);
      setErr(e instanceof Error ? e.message : 'Failed to load the calendar');
    } finally {
      setBusy(false);
    }
  }

  async function loadEntries(date: string) {
    setErr(null);
    try {
      setEntries((await adminApi.summitLeaderboard(gameId, date, modTier)).entries);
    } catch (e) {
      setEntries(null);
      setErr(e instanceof Error ? e.message : 'Failed to load the leaderboard');
    }
  }

  useEffect(() => {
    void loadDays();
    setEntries(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reload when the challenge changes
  }, [gameId]);

  function openEditor(day: SummitCalendarDay) {
    setEditing(day);
    setSource('attempt');
    setAttempt(String(day.attempt === 0 ? 1 : 0));
    setEncoded(day.override?.preview?.encoded ?? day.encoded);
    setNote(day.override?.note ?? '');
    setMsg(null);
    setErr(null);
  }

  function save() {
    if (!editing) return;
    setBusy(true);
    setErr(null);
    void adminApi
      .summitOverride({
        gameId: gameId,
        date: editing.date,
        ...(source === 'attempt' ? { attempt: Number(attempt) } : { encoded }),
        note: note.trim() || null,
      })
      .then(() => {
        setMsg(`Overrode ${editing.date}`);
        setEditing(null);
        void loadDays();
      })
      .catch((e: Error) => setErr(e.message))
      .finally(() => setBusy(false));
  }

  function clear() {
    if (!editing) return;
    void ask({
      title: 'Clear override',
      body: `Clear the override for ${editing.date}?`,
      confirmLabel: 'Clear override',
      danger: true,
    }).then((ok) => {
      if (!ok || !editing) return;
      setBusy(true);
      void adminApi
        .summitClearOverride(gameId, editing.date)
        .then(() => {
          setMsg(`Cleared ${editing.date}`);
          setEditing(null);
          void loadDays();
        })
        .catch((e: Error) => setErr(e.message))
        .finally(() => setBusy(false));
    });
  }

  function verifyDay(date: string) {
    setErr(null);
    void adminApi
      .summitVerifyDay(date)
      .then((r) => {
        setMsg(
          `Verified ${r.checked} battles for ${date}: ${r.passed} ok, ${r.mismatch} mismatch, ${r.error} error (${r.ms} ms)`,
        );
        void loadEntries(date);
      })
      .catch((e: Error) => setErr(e.message));
  }

  function loadIssues() {
    setErr(null);
    void adminApi
      .summitVerifyIssues()
      .then((r) => setIssues(r.issues))
      .catch((e: Error) => setErr(e.message));
  }

  function toggleHidden(entry: SummitBattleEntry) {
    void adminApi
      .hideBattleEntry(gameId, modDate, entry.userId, !entry.hidden, modTier)
      .then(() => loadEntries(modDate))
      .catch((e: Error) => setErr(e.message));
  }

  return (
    <AdminPage title="Summit">
      <SummitPoolDraft />
      {err && <p className="admin-page__error">{err}</p>}
      {msg && (
        <p className="admin-shell__muted" role="status">
          {msg}
        </p>
      )}
      <p className="admin-shell__muted">
        Official battles for the next 30 UTC days (weekly challenges list only their days). Win rate
        is the competent bot&apos;s, simulated offline by <code>npm run summit:daily-index</code>{' '}
        (band {BAND.floor * 100}%-
        {BAND.ceiling * 100}%). Overrides are for future dates only, so no started battle changes.
      </p>
      <div className="admin-toolbar">
        <label>
          Challenge{' '}
          <select value={gameId} onChange={(e) => setGameId(e.target.value)}>
            {summitChallengeIds().map((id) => (
              <option key={id} value={id}>
                {latestChallenge(id)?.name ?? id}
              </option>
            ))}
          </select>
        </label>
      </div>
      {busy ? <p className="admin-shell__muted">Loading…</p> : null}
      <p className="admin-count">{days.length} days</p>
      <table className="admin-table admin-table--sticky admin-summit__table">
        <thead>
          <tr>
            <th>Date</th>
            <th>Battle</th>
            <th>Balance</th>
            <th>Win rate</th>
            <th>Source</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {days.map((day) => {
            const info = effectiveDay(day);
            const rate = day.override ? null : day.winRate;
            return (
              <tr key={day.date}>
                <td>{day.date}</td>
                <td>
                  <DaySummary info={info} />
                </td>
                <td>
                  {info.balanceScore}/100
                  {info.failedChecks.length ? (
                    <span className="admin-shell__muted"> ({info.failedChecks.join(', ')})</span>
                  ) : null}
                </td>
                <td className={winRateOutOfBand(rate) ? 'admin-summit__flag' : undefined}>
                  {day.override ? 'override' : formatWinRate(rate)}
                </td>
                <td>
                  {day.override
                    ? `Override${day.override.note ? `: ${day.override.note}` : ''}`
                    : day.pinned
                      ? `Index #${day.attempt}`
                      : `Generated #${day.attempt}`}
                </td>
                <td>
                  <Link className="encore-focus-ring" to={`/${gameId}/d/${day.date}`}>
                    Open
                  </Link>{' '}
                  {day.editable ? (
                    <button
                      type="button"
                      className="encore-focus-ring"
                      onClick={() => openEditor(day)}
                    >
                      {day.override ? 'Edit' : 'Override'}
                    </button>
                  ) : null}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <h2 className="admin-summit__heading">Leaderboard moderation</h2>
      <div className="admin-toolbar">
        <label>
          Day <input type="date" value={modDate} onChange={(e) => setModDate(e.target.value)} />
        </label>
        <label>
          Difficulty{' '}
          <select value={modTier} onChange={(e) => setModTier(e.target.value)}>
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
        </label>
        <button
          type="button"
          className="encore-focus-ring"
          onClick={() => void loadEntries(modDate)}
        >
          Load entries
        </button>
        <button
          type="button"
          className="encore-focus-ring"
          disabled={modDate >= utcTodayIso()}
          onClick={() => verifyDay(modDate)}
        >
          Verify this day
        </button>
      </div>
      {entries ? (
        entries.length === 0 ? (
          <p className="admin-shell__muted">No ranked battles for {modDate}.</p>
        ) : (
          <>
            <p className="admin-count">{entries.length} entries</p>
            <table className="admin-table admin-table--sticky">
              <thead>
                <tr>
                  <th>Player</th>
                  <th>Score</th>
                  <th>Turns</th>
                  <th>Result</th>
                  <th>Status</th>
                  <th>Verified</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {entries.map((entry) => (
                  <tr key={entry.userId}>
                    <td>
                      <Link className="encore-focus-ring" to={`/admin/users/${entry.userId}`}>
                        {entry.displayName || entry.userId}
                      </Link>
                    </td>
                    <td>{entry.score}</td>
                    <td>{entry.turns}</td>
                    <td>{entry.outcome}</td>
                    <td>{entry.hidden ? 'Hidden' : 'Shown'}</td>
                    <td title={entry.verify?.note ?? undefined}>
                      {entry.verify?.status ?? 'Not yet'}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="encore-focus-ring"
                        onClick={() => toggleHidden(entry)}
                      >
                        {entry.hidden ? 'Unhide' : 'Hide'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )
      ) : null}

      <h2 className="admin-summit__heading">Server verification</h2>
      <p className="admin-shell__muted">
        Ranked battles from closed days are re-simulated with the pinned engine (opt-in:{' '}
        <code>SUMMIT_SERVER_VERIFY</code> or <code>npm run summit:verify</code>). Mismatches are
        listed here for review; nothing is hidden automatically.
      </p>
      <div className="admin-toolbar">
        <button type="button" className="encore-focus-ring" onClick={loadIssues}>
          Load issues
        </button>
      </div>
      {issues ? (
        issues.length === 0 ? (
          <p className="admin-shell__muted">No mismatches.</p>
        ) : (
          <>
            <p className="admin-count">{issues.length} issues</p>
            <table className="admin-table admin-table--sticky">
              <thead>
                <tr>
                  <th>Day</th>
                  <th>Challenge</th>
                  <th>Player</th>
                  <th>Score</th>
                  <th>Verdict</th>
                  <th>Board</th>
                </tr>
              </thead>
              <tbody>
                {issues.map((issue) => (
                  <tr key={issue.playId}>
                    <td>{issue.date}</td>
                    <td>
                      {issue.gameId} ({issue.difficulty})
                    </td>
                    <td>
                      {issue.userId ? (
                        <Link className="encore-focus-ring" to={`/admin/users/${issue.userId}`}>
                          {issue.displayName || issue.userId}
                        </Link>
                      ) : (
                        'Guest'
                      )}
                    </td>
                    <td>{issue.score}</td>
                    <td title={issue.note ?? undefined}>
                      {issue.status}
                      {issue.note ? `: ${issue.note}` : ''}
                    </td>
                    <td>{issue.hidden ? 'Hidden' : 'Shown'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )
      ) : null}

      {editing ? (
        <div className="encore-sheet-backdrop" role="presentation">
          <div
            className="encore-sheet admin-glyph__sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="summit-override-title"
          >
            <h2 id="summit-override-title">Override Summit {editing.date}</h2>
            <p className="admin-shell__muted">
              Generated (#{editing.attempt}): {editing.team.join(', ')}
            </p>
            <fieldset className="admin-summit__source">
              <legend>Replacement</legend>
              <label className="admin-glyph__check">
                <input
                  type="radio"
                  name="summit-source"
                  checked={source === 'attempt'}
                  onChange={() => setSource('attempt')}
                />
                Another fair-day candidate
              </label>
              <label className="admin-glyph__check">
                <input
                  type="radio"
                  name="summit-source"
                  checked={source === 'encoded'}
                  onChange={() => setSource('encoded')}
                />
                Paste an encoded puzzle
              </label>
            </fieldset>
            {source === 'attempt' ? (
              <label className="admin-glyph__field">
                Candidate (0-31)
                <input
                  type="number"
                  min={0}
                  max={31}
                  value={attempt}
                  onChange={(e) => setAttempt(e.target.value)}
                />
              </label>
            ) : (
              <label className="admin-glyph__field">
                Encoded puzzle
                <textarea
                  value={encoded}
                  onChange={(e) => setEncoded(e.target.value)}
                  rows={3}
                  spellCheck={false}
                />
              </label>
            )}
            <label className="admin-glyph__field">
              Note
              <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} />
            </label>
            <p className="admin-shell__muted">
              The server rejects puzzles for another content version or that fail the fair-day
              checks.
            </p>
            <div className="encore-sheet__actions">
              <button
                type="button"
                className="encore-sheet__btn encore-focus-ring"
                disabled={busy}
                onClick={save}
              >
                Save override
              </button>
              {editing.override ? (
                <button
                  type="button"
                  className="encore-sheet__btn encore-focus-ring"
                  disabled={busy}
                  onClick={clear}
                >
                  Clear override
                </button>
              ) : null}
              <button
                type="button"
                className="encore-sheet__btn encore-focus-ring"
                onClick={() => setEditing(null)}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      ) : null}
      {sheet}
    </AdminPage>
  );
}
