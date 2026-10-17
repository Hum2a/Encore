import { useEffect, useMemo, useState, type ComponentType } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { dailySeed } from '@encore/engine-core';
import { isGlyphGameId, presetForGameId } from '@encore/game-glyph';
import { adminApi } from '../../lib/admin-api.js';
import { summarizeDailyPuzzle } from '../../lib/daily-preview.js';
import { addUtcDays, utcTodayIso } from '../../lib/play-state-db.js';
import {
  listPlayerGamesByFamily,
  loadGameBoard,
  loadGameModule,
  type GameBoardProps,
} from '../../games/registry.js';
import { useAdminConfirm } from './admin-confirm.js';
import { AdminPage } from './shell.js';

type GlyphOverride = {
  answers: string[];
  encoded: string;
  note: string | null;
  updatedAt: string;
  updatedBy: string | null;
};

type CalendarDay = {
  date: string;
  seed: string;
  summary: string;
  encoded: string;
  answers?: string[];
  puzzle?: unknown;
  playState?: unknown;
  override: GlyphOverride | null;
};

const DIFFS = ['easy', 'medium', 'hard'] as const;

function dailyCatalogGames() {
  const liveOrBeta = (status: string) => status === 'live' || status === 'beta';
  return [
    ...listPlayerGamesByFamily('grid-logic').filter((g) => liveOrBeta(g.status)),
    ...listPlayerGamesByFamily('letter-guess').filter((g) => liveOrBeta(g.status)),
  ];
}

export function AdminDailies() {
  const catalog = useMemo(() => dailyCatalogGames(), []);
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get('game');
  const gameId = catalog.some((g) => g.id === requested)
    ? requested!
    : (catalog[0]?.id ?? 'stitch');
  const [difficulty, setDifficulty] = useState('easy');
  const [days, setDays] = useState<CalendarDay[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [openDate, setOpenDate] = useState<string | null>(null);
  const [Board, setBoard] = useState<ComponentType<GameBoardProps> | null>(null);
  const [editing, setEditing] = useState<CalendarDay | null>(null);
  const [draft, setDraft] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [forceValidity, setForceValidity] = useState(false);
  const { ask, sheet } = useAdminConfirm();

  const isGlyph = isGlyphGameId(gameId);
  const boardCount = presetForGameId(gameId)?.boardCount ?? 1;
  const titles = useMemo(
    () => Object.fromEntries(catalog.map((g) => [g.id, g.displayName])),
    [catalog],
  );

  function setGame(id: string) {
    setSearchParams({ game: id }, { replace: true });
    setOpenDate(null);
    setEditing(null);
  }

  async function loadDays() {
    setErr(null);
    setBusy(true);
    const today = utcTodayIso();
    const from = addUtcDays(today, -7);
    const to = addUtcDays(today, 21);
    try {
      if (isGlyph) {
        const r = await adminApi.glyphCalendar(gameId, difficulty, from, to);
        setDays(
          r.days.map((day) => {
            const answers = day.override?.answers ?? day.answers;
            return {
              date: day.date,
              seed: day.seed,
              summary: answers.join(' '),
              encoded: day.override?.encoded ?? day.encoded,
              answers: day.answers,
              override: day.override,
            };
          }),
        );
        return;
      }
      const mod = await loadGameModule(gameId);
      const rows: CalendarDay[] = [];
      let cursor = from;
      while (cursor <= to) {
        const seed = dailySeed(gameId, cursor, difficulty);
        const { puzzle } = mod.generate({
          seed,
          difficulty: difficulty as 'easy' | 'medium' | 'hard',
          date: cursor,
        });
        rows.push({
          date: cursor,
          seed,
          summary: summarizeDailyPuzzle(gameId, puzzle),
          encoded: mod.encode(puzzle),
          puzzle,
          playState: mod.init(puzzle),
          override: null,
        });
        cursor = addUtcDays(cursor, 1);
      }
      setDays(rows);
    } catch (e) {
      setDays([]);
      setErr(e instanceof Error ? e.message : 'Failed to load calendar');
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    void loadDays();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reload when game/difficulty change
  }, [gameId, difficulty, isGlyph]);

  useEffect(() => {
    let cancelled = false;
    void loadGameBoard(gameId)
      .then((Comp) => {
        if (!cancelled) setBoard(() => Comp);
      })
      .catch(() => {
        if (!cancelled) setBoard(null);
      });
    return () => {
      cancelled = true;
    };
  }, [gameId]);

  function openOverride(day: CalendarDay) {
    setEditing(day);
    setDraft([...(day.override?.answers ?? day.answers ?? [])]);
    setNote(day.override?.note ?? '');
    setForceValidity(false);
    setMsg(null);
    setErr(null);
  }

  const previewDay = days.find((d) => d.date === openDate);

  return (
    <AdminPage title="Dailies">
      {err && <p className="admin-page__error">{err}</p>}
      {msg && (
        <p className="admin-shell__muted" role="status">
          {msg}
        </p>
      )}
      <p className="admin-shell__muted">
        UTC calendar days. Same <code>dailySeed</code> every player gets. Glyph overrides apply to
        new plays only.
      </p>
      <div className="admin-toolbar">
        {catalog.map((g) => (
          <button
            key={g.id}
            type="button"
            className={`encore-focus-ring${gameId === g.id ? ' admin-glyph__tab--active' : ''}`}
            onClick={() => setGame(g.id)}
          >
            {g.displayName}
          </button>
        ))}
      </div>
      <div className="admin-toolbar">
        {DIFFS.map((d) => (
          <button
            key={d}
            type="button"
            className={`encore-focus-ring${difficulty === d ? ' admin-glyph__tab--active' : ''}`}
            onClick={() => setDifficulty(d)}
          >
            {d}
          </button>
        ))}
      </div>
      {busy ? <p className="admin-shell__muted">Loading calendar…</p> : null}
      <p className="admin-count">{days.length} days</p>
      <table className="admin-table admin-table--sticky">
        <thead>
          <tr>
            <th>Date</th>
            <th>Puzzle</th>
            {isGlyph ? <th>Override</th> : null}
            {isGlyph ? <th>Theme note</th> : null}
            <th></th>
          </tr>
        </thead>
        <tbody>
          {days.map((day) => (
            <tr key={day.date}>
              <td>{day.date}</td>
              <td>
                <code className="admin-dailies__summary">{day.summary}</code>
              </td>
              {isGlyph ? <td>{day.override ? 'Yes' : ''}</td> : null}
              {isGlyph ? (
                <td>
                  {day.override?.note ? (
                    <span className="admin-dailies__theme-note" title={day.override.note}>
                      {day.override.note}
                    </span>
                  ) : (
                    ''
                  )}
                </td>
              ) : null}
              <td>
                <Link
                  className="encore-focus-ring"
                  to={`/${gameId}/d/${day.date}?difficulty=${encodeURIComponent(difficulty)}`}
                >
                  Open
                </Link>
                {day.puzzle && Board ? (
                  <button
                    type="button"
                    className="encore-focus-ring"
                    onClick={() => setOpenDate(openDate === day.date ? null : day.date)}
                  >
                    {openDate === day.date ? 'Hide' : 'View'}
                  </button>
                ) : null}
                {isGlyph ? (
                  <button
                    type="button"
                    className="encore-focus-ring"
                    onClick={() => openOverride(day)}
                  >
                    {day.override ? 'Edit' : 'Override'}
                  </button>
                ) : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {previewDay?.puzzle && previewDay.playState && Board ? (
        <div className="admin-dailies__preview">
          <p className="admin-shell__muted">
            {titles[gameId]} {previewDay.date} ({difficulty}) - <code>{previewDay.seed}</code>
          </p>
          <Board
            puzzle={previewDay.puzzle}
            playState={previewDay.playState}
            onMove={() => false}
            onUndo={() => undefined}
            solved
            compact
          />
        </div>
      ) : null}

      {editing ? (
        <div className="encore-sheet-backdrop" role="presentation">
          <div
            className="encore-sheet admin-glyph__sheet"
            role="dialog"
            aria-labelledby="glyph-override-title"
          >
            <h2 id="glyph-override-title">
              Override {titles[gameId] ?? gameId} {editing.date} ({difficulty})
            </h2>
            <p className="admin-shell__muted">
              Generated: <code>{(editing.answers ?? []).join(' ')}</code>
            </p>
            {Array.from({ length: boardCount }, (_, i) => (
              <label key={i} className="admin-glyph__field">
                Board {i + 1}
                <input
                  value={draft[i] ?? ''}
                  onChange={(e) => {
                    const next = [...draft];
                    next[i] = e.target.value.toUpperCase();
                    setDraft(next);
                  }}
                  maxLength={5}
                  autoCapitalize="characters"
                  spellCheck={false}
                />
              </label>
            ))}
            <label className="admin-glyph__field">
              Theme note (player eyebrow)
              <span className="admin-day__note-count">{note.length}/120</span>
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={120}
                placeholder="e.g. Shared letter day"
                aria-describedby="glyph-theme-note-count"
              />
            </label>
            <p id="glyph-theme-note-count" className="admin-shell__muted">
              {note.length} of 120 characters.
            </p>
            <p className="admin-shell__muted">
              Shown as a light eyebrow above the Glyph board when this override is live. Leave blank
              for a normal daily.
            </p>
            <label className="admin-glyph__check">
              <input
                type="checkbox"
                checked={forceValidity}
                onChange={(e) => setForceValidity(e.target.checked)}
              />
              Allow a blocked word (not used as a normal secret)
            </label>
            <div className="encore-sheet__actions">
              <button
                type="button"
                className="encore-sheet__btn encore-focus-ring"
                disabled={busy}
                onClick={() => {
                  setBusy(true);
                  setErr(null);
                  void adminApi
                    .glyphOverride({
                      gameId,
                      date: editing.date,
                      difficulty,
                      answers: draft,
                      note: note.trim() || null,
                      allowValidityOnly: forceValidity,
                    })
                    .then(() => {
                      setMsg(`Overrode ${editing.date}`);
                      setEditing(null);
                      void loadDays();
                    })
                    .catch((e: Error) => setErr(e.message))
                    .finally(() => setBusy(false));
                }}
              >
                Save override
              </button>
              {editing.override ? (
                <button
                  type="button"
                  className="encore-sheet__btn encore-focus-ring"
                  disabled={busy}
                  onClick={() => {
                    void ask({
                      title: 'Clear override',
                      body: `Clear override for ${editing.date}?`,
                      confirmLabel: 'Clear override',
                      danger: true,
                    }).then((ok) => {
                      if (!ok) return;
                      setBusy(true);
                      void adminApi
                        .glyphClearOverride(gameId, editing.date, difficulty)
                        .then(() => {
                          setMsg(`Cleared ${editing.date}`);
                          setEditing(null);
                          void loadDays();
                        })
                        .catch((e: Error) => setErr(e.message))
                        .finally(() => setBusy(false));
                    });
                  }}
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
