import { SummitPoolDraft } from './summit-pool-draft.js';
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import {
  adminApi,
  type SummitBattleEntry,
  type SummitVerifyIssue,
  type SummitCalendarDay,
} from '../../lib/admin-api.js';
import { latestChallenge, summitChallengeIds } from '@encore/game-summit/challenges';
import { utcTodayIso } from '../../lib/play-state-db.js';
import { useAdminConfirm } from './admin-confirm.js';
import { AdminPage } from './shell.js';
import { BAND, effectiveDay, formatWinRate, winRateOutOfBand } from './summit-helpers.js';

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
  const [focus, setFocus] = useState<'all' | 'watch' | 'override' | 'ahead'>('all');
  const [openDate, setOpenDate] = useState<string | null>(null);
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

  const today = utcTodayIso();
  const watchCount = days.filter((day) =>
    winRateOutOfBand(day.override ? null : day.winRate),
  ).length;
  const overrideCount = days.filter((day) => day.override).length;
  const shown = useMemo(() => {
    return days.filter((day) => {
      if (focus === 'watch') return winRateOutOfBand(day.override ? null : day.winRate);
      if (focus === 'override') return Boolean(day.override);
      if (focus === 'ahead') return day.date >= today;
      return true;
    });
  }, [days, focus, today]);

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
      <div className="admin-tile-grid">
        <div className="admin-tile">
          <span className="admin-tile__label">Days</span>
          <strong className="admin-tile__value">{days.length}</strong>
        </div>
        <div className="admin-tile">
          <span className="admin-tile__label">Outside the band</span>
          <strong className="admin-tile__value">{watchCount}</strong>
        </div>
        <div className="admin-tile">
          <span className="admin-tile__label">Overrides</span>
          <strong className="admin-tile__value">{overrideCount}</strong>
        </div>
      </div>
      <div className="admin-summit__filters" role="group" aria-label="Which days to show">
        {(
          [
            ['all', 'All days'],
            ['watch', 'Needs a look'],
            ['override', 'Overrides'],
            ['ahead', 'Still ahead'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            className="admin-btn encore-focus-ring"
            aria-pressed={focus === id}
            onClick={() => setFocus(id)}
          >
            {label}
          </button>
        ))}
      </div>
      <ul className="admin-summit__days">
        {shown.map((day) => {
          const info = effectiveDay(day);
          const rate = day.override ? null : day.winRate;
          const open = openDate === day.date;
          const source = day.override
            ? `Override${day.override.note ? `: ${day.override.note}` : ''}`
            : day.pinned
              ? `Index #${day.attempt}`
              : `Generated #${day.attempt}`;
          return (
            <li
              key={day.date}
              className={`admin-summit__day${winRateOutOfBand(rate) ? ' admin-summit__day--flag' : ''}${
                day.date === today ? ' admin-summit__day--today' : ''
              }`}
            >
              <button
                type="button"
                className="admin-summit__day-toggle encore-focus-ring"
                aria-expanded={open}
                onClick={() => setOpenDate(open ? null : day.date)}
              >
                <span className="admin-summit__day-date">{day.date}</span>
                <span>
                  <strong>{info.lead}</strong> lead vs {info.trainer}
                </span>
                <span className={winRateOutOfBand(rate) ? 'admin-summit__flag' : undefined}>
                  {day.override ? 'override' : formatWinRate(rate)}
                </span>
                <span className="admin-shell__muted">{source}</span>
              </button>
              {open ? (
                <div className="admin-summit__day-body">
                  <p>
                    {info.balanceScore}/100
                    {info.failedChecks.length ? ` (${info.failedChecks.join(', ')})` : ''}
                    {' · '}
                    {info.challengeId}@{info.contentVersion}
                  </p>
                  <ul className="admin-summit__team" aria-label="Team">
                    {info.team.map((name) => (
                      <li key={name}>{name}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
              <div className="admin-feed__actions admin-summit__day-actions">
                <Link className="admin-btn encore-focus-ring" to={`/${gameId}/d/${day.date}`}>
                  Open
                </Link>
                {day.editable ? (
                  <button
                    type="button"
                    className="admin-btn encore-focus-ring"
                    onClick={() => openEditor(day)}
                  >
                    {day.override ? 'Edit' : 'Override'}
                  </button>
                ) : null}
                <button
                  type="button"
                  className="admin-btn encore-focus-ring"
                  onClick={() => {
                    setModDate(day.date);
                    void loadEntries(day.date);
                  }}
                >
                  Load board
                </button>
                <button
                  type="button"
                  className="admin-btn encore-focus-ring"
                  disabled={day.date >= today}
                  onClick={() => verifyDay(day.date)}
                >
                  Verify
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      {shown.length === 0 ? <p className="admin-empty">No days in this view.</p> : null}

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
            <ul className="admin-feed">
              {entries.map((entry) => (
                <li key={entry.userId}>
                  <div className="admin-feed__item">
                    <div className="admin-feed__main">
                      <p className="admin-feed__title">
                        <Link className="encore-focus-ring" to={`/admin/users/${entry.userId}`}>
                          {entry.displayName || entry.userId}
                        </Link>
                      </p>
                      <p className="admin-feed__meta">
                        <span>{entry.score} pts</span>
                        <span className="admin-feed__meta-sep" aria-hidden>
                          ·
                        </span>
                        <span>{entry.turns} turns</span>
                        <span className="admin-feed__meta-sep" aria-hidden>
                          ·
                        </span>
                        <span>{entry.outcome}</span>
                        <span className="admin-feed__meta-sep" aria-hidden>
                          ·
                        </span>
                        <span>{entry.hidden ? 'Hidden' : 'Shown'}</span>
                        <span className="admin-feed__meta-sep" aria-hidden>
                          ·
                        </span>
                        <span title={entry.verify?.note ?? undefined}>
                          {entry.verify?.status ?? 'Not yet'}
                        </span>
                      </p>
                    </div>
                    <div className="admin-feed__actions">
                      <button
                        type="button"
                        className="admin-btn encore-focus-ring"
                        onClick={() => toggleHidden(entry)}
                      >
                        {entry.hidden ? 'Unhide' : 'Hide'}
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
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
            <ul className="admin-feed">
              {issues.map((issue) => (
                <li key={issue.playId}>
                  <div className="admin-feed__item">
                    <div className="admin-feed__main">
                      <p className="admin-feed__title">
                        {issue.userId ? (
                          <Link className="encore-focus-ring" to={`/admin/users/${issue.userId}`}>
                            {issue.displayName || issue.userId}
                          </Link>
                        ) : (
                          'Guest'
                        )}
                      </p>
                      <p className="admin-feed__meta">
                        <span>{issue.date}</span>
                        <span className="admin-feed__meta-sep" aria-hidden>
                          ·
                        </span>
                        <span>
                          {issue.gameId} ({issue.difficulty})
                        </span>
                        <span className="admin-feed__meta-sep" aria-hidden>
                          ·
                        </span>
                        <span>{issue.score} pts</span>
                        <span className="admin-feed__meta-sep" aria-hidden>
                          ·
                        </span>
                        <span title={issue.note ?? undefined}>
                          {issue.status}
                          {issue.note ? `: ${issue.note}` : ''}
                        </span>
                        <span className="admin-feed__meta-sep" aria-hidden>
                          ·
                        </span>
                        <span>{issue.hidden ? 'Hidden' : 'Shown'}</span>
                      </p>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )
      ) : null}

      {editing
        ? createPortal(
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
            </div>,
            document.body,
          )
        : null}
      {sheet}
    </AdminPage>
  );
}
