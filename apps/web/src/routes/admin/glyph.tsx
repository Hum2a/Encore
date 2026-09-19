import { useEffect, useMemo, useState } from 'react';
import { GLYPH_GAME_IDS, GLYPH_PRESETS, presetForGameId } from '@encore/game-glyph';
import { adminApi } from '../../lib/admin-api.js';
import { AdminPage } from './shell.js';

type CalendarDay = {
  date: string;
  seed: string;
  answers: string[];
  encoded: string;
  override: {
    answers: string[];
    encoded: string;
    note: string | null;
    updatedAt: string;
    updatedBy: string | null;
  } | null;
};

export function AdminGlyph() {
  const [gameId, setGameId] = useState('glyph');
  const [difficulty, setDifficulty] = useState('easy');
  const [days, setDays] = useState<CalendarDay[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [editing, setEditing] = useState<CalendarDay | null>(null);
  const [draft, setDraft] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [forceValidity, setForceValidity] = useState(false);
  const [busy, setBusy] = useState(false);

  const preset = presetForGameId(gameId);
  const boardCount = preset?.boardCount ?? 1;

  function reload() {
    setErr(null);
    void adminApi
      .glyphCalendar(gameId, difficulty)
      .then((r) => setDays(r.days))
      .catch((e: Error) => setErr(e.message));
  }

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reload when game/difficulty change
  }, [gameId, difficulty]);

  const titles = useMemo(
    () => Object.fromEntries(Object.values(GLYPH_PRESETS).map((p) => [p.gameId, p.displayName])),
    [],
  );

  function openOverride(day: CalendarDay) {
    setEditing(day);
    setDraft([...(day.override?.answers ?? day.answers)]);
    setNote(day.override?.note ?? '');
    setForceValidity(false);
    setMsg(null);
    setErr(null);
  }

  return (
    <AdminPage title="Glyph dailies">
      {err && <p className="admin-page__error">{err}</p>}
      {msg && (
        <p className="admin-shell__muted" role="status">
          {msg}
        </p>
      )}
      <p className="admin-shell__muted">
        Seeded answers for the next three weeks. Overrides apply to new plays only - in-progress
        boards keep their saved puzzle.
      </p>
      <div className="admin-toolbar">
        {GLYPH_GAME_IDS.map((id) => (
          <button
            key={id}
            type="button"
            className={`encore-focus-ring${gameId === id ? ' admin-glyph__tab--active' : ''}`}
            onClick={() => setGameId(id)}
          >
            {titles[id] ?? id}
          </button>
        ))}
      </div>
      <div className="admin-toolbar">
        {(['easy', 'medium', 'hard'] as const).map((d) => (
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
      <table className="admin-table">
        <thead>
          <tr>
            <th>Date</th>
            <th>Answers</th>
            <th>Override</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {days.map((day) => {
            const shown = day.override?.answers ?? day.answers;
            return (
              <tr key={day.date}>
                <td>{day.date}</td>
                <td>
                  <code>{shown.join(' ')}</code>
                </td>
                <td>{day.override ? 'Yes' : ''}</td>
                <td>
                  <button type="button" className="encore-focus-ring" onClick={() => openOverride(day)}>
                    {day.override ? 'Edit' : 'Override'}
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {editing ? (
        <div className="encore-sheet-backdrop" role="presentation">
          <div className="encore-sheet admin-glyph__sheet" role="dialog" aria-labelledby="glyph-override-title">
            <h2 id="glyph-override-title">
              Override {titles[gameId]} {editing.date} ({difficulty})
            </h2>
            <p className="admin-shell__muted">
              Generated: <code>{editing.answers.join(' ')}</code>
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
              Note
              <input value={note} onChange={(e) => setNote(e.target.value)} />
            </label>
            <label className="admin-glyph__check">
              <input
                type="checkbox"
                checked={forceValidity}
                onChange={(e) => setForceValidity(e.target.checked)}
              />
              Allow a validity-only word (not on the answer list)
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
                      reload();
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
                    if (!window.confirm(`Clear override for ${editing.date}?`)) return;
                    setBusy(true);
                    void adminApi
                      .glyphClearOverride(gameId, editing.date, difficulty)
                      .then(() => {
                        setMsg(`Cleared ${editing.date}`);
                        setEditing(null);
                        reload();
                      })
                      .catch((e: Error) => setErr(e.message))
                      .finally(() => setBusy(false));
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
    </AdminPage>
  );
}
