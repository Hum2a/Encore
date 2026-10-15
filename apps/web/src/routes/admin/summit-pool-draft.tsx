import { useState } from 'react';
import type { SummitPoolDraftSummary } from '@encore/shared';
import { adminApi } from '../../lib/admin-api.js';
import './summit-pool-draft.css';

export function SummitPoolDraft() {
  const [text, setText] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [drafts, setDrafts] = useState<SummitPoolDraftSummary[] | null>(null);
  async function loadSource(id: string) {
    setError(null);
    setBusy(true);
    try {
      const { draft } = await adminApi.summitPoolDraft(id);
      setText(draft.source);
      setNote(draft.note);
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
        `Exported ${draft.count} sets for ${draft.ruleset}. This is a draft, pending legality and balance validation.`,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The pool draft could not be exported.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className="admin-summit-draft">
      <summary className="encore-focus-ring">Add Pokémon to a rotation draft</summary>
      <p>
        Paste a complete pool in Showdown export format. Start with a header such as{' '}
        <code># id: gen3-expanded | ruleset: gen3 | version: 2 | name: Expanded rotation</code>. Use
        a new version when changing a published pool.
      </p>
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
          }}
        />
      </label>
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
      <button
        type="button"
        className="encore-focus-ring"
        disabled={busy || !text.trim()}
        onClick={() => void saveSharedDraft()}
      >
        Save shared draft
      </button>
      <button
        className="encore-focus-ring"
        type="button"
        disabled={busy || !text.trim()}
        onClick={() => void exportDraft()}
      >
        Check format and export draft
      </button>
      {message ? <p role="status">{message}</p> : null}
      {error ? <p role="alert">{error}</p> : null}
      <p>
        Exporting does not publish a rotation. The content release process checks species, moves,
        artwork, mechanics and balance before scheduling it. Saved sources are kept unchanged; save
        your edits as a new draft.
      </p>
      <button
        type="button"
        className="encore-focus-ring"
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
