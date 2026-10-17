import { useState } from 'react';
import type { SummitPoolDraftGapReport, SummitPoolDraftSummary } from '@encore/shared';
import { adminApi } from '../../lib/admin-api.js';
import { sourceDiffSummary } from './admin-day.js';
import './summit-pool-draft.css';

const STARTER_HEADER =
  '# id: gen3-expanded | ruleset: gen3 | version: 2 | name: Expanded rotation\n';

export function SummitPoolDraft() {
  const [text, setText] = useState(STARTER_HEADER);
  const [setPaste, setSetPaste] = useState('');
  const [setTags, setSetTags] = useState('');
  const [setWeight, setSetWeight] = useState('');
  const [setId, setSetId] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [drafts, setDrafts] = useState<SummitPoolDraftSummary[] | null>(null);
  const [gaps, setGaps] = useState<SummitPoolDraftGapReport | null>(null);
  const [savedSource, setSavedSource] = useState<string | null>(null);

  async function loadSource(id: string) {
    setError(null);
    setBusy(true);
    try {
      const { draft } = await adminApi.summitPoolDraft(id);
      setText(draft.source);
      setSavedSource(draft.source);
      setNote(draft.note);
      setGaps(null);
      setMessage('Loaded saved source. Edits will become a new draft.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load the source.');
    } finally {
      setBusy(false);
    }
  }

  async function loadDrafts() {
    setError(null);
    setBusy(true);
    try {
      setDrafts((await adminApi.summitPoolDrafts()).drafts);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load shared drafts.');
    } finally {
      setBusy(false);
    }
  }

  async function saveSharedDraft() {
    setError(null);
    setMessage(null);
    setBusy(true);
    try {
      const { draft } = await adminApi.saveSummitPoolDraft(text, note);
      setSavedSource(text);
      setDrafts((current) => [draft, ...(current ?? [])]);
      setMessage('Draft saved for all staff. Load shared drafts to see the full list.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save the draft.');
    } finally {
      setBusy(false);
    }
  }

  async function submit(id: string) {
    setError(null);
    setBusy(true);
    try {
      const { draft } = await adminApi.submitSummitPoolDraft(id);
      setDrafts((current) => current?.map((item) => (item.id === id ? draft : item)) ?? [draft]);
      setMessage(
        'Submitted for content review. Publication follows legality, artwork, mechanics and balance checks.',
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not submit the draft.');
    } finally {
      setBusy(false);
    }
  }

  async function exportDraft() {
    setError(null);
    setMessage(null);
    setBusy(true);
    try {
      const { inspectPoolDraft } = await import('@encore/game-summit/pool-draft');
      const draft = inspectPoolDraft(text);
      const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `${draft.id}-v${draft.version}.txt`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage(
        `Exported ${draft.count} sets for ${draft.ruleset}. Drop into content/pools/${draft.id}.txt after review.`,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The pool draft could not be exported.');
    } finally {
      setBusy(false);
    }
  }

  async function copyForContent() {
    setError(null);
    setMessage(null);
    setBusy(true);
    try {
      const { inspectPoolDraft } = await import('@encore/game-summit/pool-draft');
      const draft = inspectPoolDraft(text);
      await navigator.clipboard.writeText(text);
      setMessage(
        `Copied ${draft.id} v${draft.version} (${draft.count} sets) for content/pools/${draft.id}.txt.`,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not copy the draft.');
    } finally {
      setBusy(false);
    }
  }

  async function runGapReport() {
    setError(null);
    setMessage(null);
    setBusy(true);
    try {
      const { gaps: report } = await adminApi.summitPoolDraftGaps(text);
      setGaps(report);
      if (report.errors.length) {
        setError(report.errors.join(' '));
      } else {
        setMessage(
          `Gap report: +${report.addedSetIds.length} / -${report.removedSetIds.length} sets vs frozen` +
            (report.frozenVersion != null ? ` v${report.frozenVersion}` : ' (new pool)') +
            '.',
        );
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not build gap report.');
    } finally {
      setBusy(false);
    }
  }

  async function appendOneSet() {
    setError(null);
    setMessage(null);
    setBusy(true);
    try {
      const { appendSetToPoolDraft } = await import('@encore/game-summit/pool-draft');
      const weightRaw = setWeight.trim();
      const weight = weightRaw ? Number(weightRaw) : undefined;
      if (weightRaw && (!Number.isFinite(weight) || (weight ?? 0) <= 0)) {
        throw new Error('Weight must be a positive number.');
      }
      const tags = setTags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      const next = appendSetToPoolDraft(text, setPaste, {
        ...(setId.trim() ? { id: setId.trim() } : {}),
        ...(tags.length ? { tags } : {}),
        ...(weight !== undefined ? { weight } : {}),
      });
      setText(next);
      setSetPaste('');
      setGaps(null);
      setMessage('Set appended to the draft.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not append the set.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="admin-summit-draft">
      <summary className="encore-focus-ring">Add Pokémon to a rotation draft</summary>
      <p>
        Paste a complete pool or append one set at a time. Header example:{' '}
        <code># id: gen3-expanded | ruleset: gen3 | version: 2 | name: Expanded rotation</code>. Use
        a version above the latest frozen pool. Run the gap report before export; publication still
        needs <code>summit:assets</code> and <code>summit:content</code>.
      </p>

      <section className="admin-summit-draft__section">
        <h3>Append one set</h3>
        <label>
          Showdown set
          <textarea
            className="encore-focus-ring"
            rows={8}
            value={setPaste}
            placeholder={'Gyarados @ Leftovers\nAbility: Intimidate\n…'}
            onChange={(event) => {
              setSetPaste(event.target.value);
              setMessage(null);
              setError(null);
            }}
          />
        </label>
        <div className="admin-toolbar">
          <label className="admin-field">
            <span className="admin-field__label">Set id</span>
            <input
              value={setId}
              onChange={(e) => setSetId(e.target.value)}
              placeholder="optional"
              aria-label="Optional set id"
            />
          </label>
          <label className="admin-field">
            <span className="admin-field__label">Tags</span>
            <input
              value={setTags}
              onChange={(e) => setSetTags(e.target.value)}
              placeholder="physical, setup"
              aria-label="Optional tags"
            />
          </label>
          <label className="admin-field admin-field__narrow">
            <span className="admin-field__label">Weight</span>
            <input
              value={setWeight}
              onChange={(e) => setSetWeight(e.target.value)}
              placeholder="1"
              aria-label="Optional weight"
            />
          </label>
          <button
            type="button"
            className="admin-btn encore-focus-ring"
            disabled={busy || !setPaste.trim()}
            onClick={() => void appendOneSet()}
          >
            Append set
          </button>
        </div>
      </section>

      <label>
        Pool draft
        <textarea
          className="encore-focus-ring"
          rows={14}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setMessage(null);
            setError(null);
            setGaps(null);
          }}
        />
      </label>
      {savedSource != null ? (
        <p className="admin-shell__muted" role="status">
          Compared with the loaded source: {sourceDiffSummary(savedSource, text)}
        </p>
      ) : null}
      <label>
        Notes for staff
        <textarea
          className="encore-focus-ring"
          rows={2}
          maxLength={1000}
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      </label>

      <div className="admin-toolbar">
        <button
          type="button"
          className="admin-btn encore-focus-ring"
          disabled={busy || !text.trim()}
          onClick={() => void runGapReport()}
        >
          Gap report
        </button>
        <button
          type="button"
          className="admin-btn encore-focus-ring"
          disabled={busy || !text.trim()}
          onClick={() => void exportDraft()}
        >
          Export .txt
        </button>
        <button
          type="button"
          className="admin-btn encore-focus-ring"
          disabled={busy || !text.trim()}
          onClick={() => void copyForContent()}
        >
          Copy for content/pools
        </button>
        <button
          type="button"
          className="admin-btn admin-btn--primary encore-focus-ring"
          disabled={busy || !text.trim()}
          onClick={() => void saveSharedDraft()}
        >
          Save shared draft
        </button>
      </div>

      {message ? <p role="status">{message}</p> : null}
      {error ? <p role="alert">{error}</p> : null}

      {gaps ? (
        <div className="admin-summit-draft__gaps">
          <h3>
            Gaps for {gaps.poolId} v{gaps.draftVersion}
          </h3>
          <ul className="admin-kpi-list">
            <li>Added sets: {gaps.addedSetIds.length ? gaps.addedSetIds.join(', ') : 'none'}</li>
            <li>
              Removed sets: {gaps.removedSetIds.length ? gaps.removedSetIds.join(', ') : 'none'}
            </li>
            <li>
              Missing species text:{' '}
              {gaps.missingText.species.length ? gaps.missingText.species.join(', ') : 'none'}
            </li>
            <li>
              Missing ability text:{' '}
              {gaps.missingText.abilities.length ? gaps.missingText.abilities.join(', ') : 'none'}
            </li>
            <li>
              Missing item text:{' '}
              {gaps.missingText.items.length ? gaps.missingText.items.join(', ') : 'none'}
            </li>
            <li>
              Missing move text:{' '}
              {gaps.missingText.moves.length ? gaps.missingText.moves.join(', ') : 'none'}
            </li>
            <li>
              Missing sprites:{' '}
              {gaps.missingSprites.length ? gaps.missingSprites.join(', ') : 'none'}
            </li>
            <li>
              Coverage missing:{' '}
              {gaps.coverageMissing.length ? gaps.coverageMissing.join(', ') : 'none'}
            </li>
            <li>
              Coverage pending:{' '}
              {gaps.coveragePending.length ? gaps.coveragePending.join(', ') : 'none'}
            </li>
          </ul>
        </div>
      ) : null}

      <p>
        Exporting does not publish a rotation. Drop the file into{' '}
        <code>packages/game-summit/content/pools/</code>, then follow the README checklist (assets,
        content, challenge cut-over, daily-index, balance).
      </p>
      <button
        type="button"
        className="admin-btn encore-focus-ring"
        disabled={busy}
        onClick={() => void loadDrafts()}
      >
        Load shared drafts
      </button>
      {drafts ? (
        <ul>
          {drafts.map((draft) => (
            <li key={draft.id}>
              <strong>
                {draft.poolId} v{draft.poolVersion}
              </strong>{' '}
              - {draft.ruleset}, {draft.setCount} sets.{' '}
              {draft.status === 'review' ? 'Awaiting content review' : 'Draft'}
              {draft.note ? <p>{draft.note}</p> : null}
              <button
                type="button"
                className="encore-focus-ring"
                disabled={busy}
                onClick={() => void loadSource(draft.id)}
              >
                Load source
              </button>
              {draft.status === 'draft' ? (
                <button
                  type="button"
                  className="encore-focus-ring"
                  disabled={busy}
                  onClick={() => void submit(draft.id)}
                >
                  Submit for content review
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </details>
  );
}
