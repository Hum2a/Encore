import type { CompiledSet, FrozenPool } from '@encore/game-summit';
import {
  exportSandboxPaste,
  importSandboxPaste,
  loadRulesetLegality,
  MAX_SANDBOX_PASTE_LENGTH,
} from '@encore/game-summit/sandbox-paste';
import { useEffect, useId, useRef, useState } from 'react';

export default function SandboxPaste({
  pool,
  selected,
  onImport,
}: {
  pool: FrozenPool;
  selected: readonly CompiledSet[];
  onImport: (sets: CompiledSet[]) => void;
}) {
  const { ruleset } = pool;
  const headingId = useId();
  const inputId = useId();
  const helpId = useId();
  const errorsId = useId();
  const [text, setText] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const request = useRef(0);
  useEffect(
    () => () => {
      request.current++;
    },
    [],
  );

  async function read() {
    const current = ++request.current;
    setLoading(true);
    setErrors([]);
    setStatus('');
    try {
      const result = importSandboxPaste(text, await loadRulesetLegality(ruleset), pool);
      if (request.current !== current) return;
      if (!result.ok) {
        setErrors(result.problems);
        return;
      }
      onImport(result.sets);
      setStatus(
        'Imported ' + String(result.sets.length) + (result.sets.length === 1 ? ' set.' : ' sets.'),
      );
    } catch {
      if (request.current === current) setErrors(['Could not load the legality data. Try again.']);
    } finally {
      if (request.current === current) setLoading(false);
    }
  }

  function showCurrent() {
    setText(exportSandboxPaste(selected, ruleset));
    setErrors([]);
    setStatus('Your current team is in the Showdown paste field.');
    input.current?.focus();
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setStatus('Copied the Showdown paste.');
    } catch {
      input.current?.focus();
      input.current?.select();
      setStatus('The paste is selected. Use your device’s Copy command.');
    }
  }

  return (
    <section className="summit-sandbox__paste" aria-labelledby={headingId}>
      <h2 className="summit-section-title" id={headingId}>
        Showdown team
      </h2>
      <p id={helpId}>
        Paste one to six sets for Gen {ruleset.slice(3)}, or export your current picks. Importing
        replaces your current team.
      </p>
      <label htmlFor={inputId}>Showdown paste</label>
      <textarea
        className="encore-focus-ring"
        ref={input}
        id={inputId}
        aria-describedby={errors.length ? helpId + ' ' + errorsId : helpId}
        aria-invalid={errors.length ? true : undefined}
        rows={8}
        spellCheck={false}
        autoCapitalize="off"
        autoComplete="off"
        maxLength={MAX_SANDBOX_PASTE_LENGTH}
        disabled={loading}
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setErrors([]);
          setStatus('');
        }}
      />
      <div className="summit-sandbox__actions">
        <button
          type="button"
          className="summit-button encore-focus-ring"
          disabled={loading || !text.trim()}
          onClick={() => void read()}
        >
          {loading ? 'Checking sets…' : 'Import team'}
        </button>
        <button
          type="button"
          className="summit-button summit-button--quiet encore-focus-ring"
          disabled={loading || !selected.length}
          onClick={showCurrent}
        >
          Export team
        </button>
        <button
          type="button"
          className="summit-button summit-button--quiet encore-focus-ring"
          disabled={loading || !text.trim()}
          onClick={() => void copy()}
        >
          Copy paste
        </button>
      </div>
      {errors.length ? (
        <ul id={errorsId} role="alert">
          {errors.map((error, index) => (
            <li key={index}>{error}</li>
          ))}
        </ul>
      ) : null}
      {loading || status ? (
        <p role="status">{loading ? 'Loading ruleset legality.' : status}</p>
      ) : null}
    </section>
  );
}
