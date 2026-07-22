import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';

export interface TimerProps {
  running: boolean;
  initialMs?: number;
  onTick?: (elapsedMs: number) => void;
}

function formatMs(ms: number): string {
  const total = Math.floor(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function Timer({ running, initialMs = 0, onTick }: TimerProps) {
  const elapsedRef = useRef(initialMs);
  const onTickRef = useRef(onTick);
  onTickRef.current = onTick;
  const [elapsed, setElapsed] = useState(initialMs);

  useEffect(() => {
    elapsedRef.current = initialMs;
    setElapsed(initialMs);
  }, [initialMs]);

  useEffect(() => {
    if (!running) return;
    const start = performance.now() - elapsedRef.current;
    const id = setInterval(() => {
      const next = Math.round(performance.now() - start);
      elapsedRef.current = next;
      setElapsed(next);
      onTickRef.current?.(next);
    }, 250);
    return () => clearInterval(id);
  }, [running]);

  return (
    <div className="tabular-nums text-lg font-semibold" aria-live="polite" aria-label="Timer">
      {formatMs(elapsed)}
    </div>
  );
}

export function StreakBadge({ count }: { count: number }) {
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full bg-[var(--encore-accent)]/10 px-3 py-1 text-sm font-medium"
      aria-label={`Current streak ${count} days`}
    >
      🔥 {count}
    </span>
  );
}

export interface StatPanelProps {
  plays: number;
  wins: number;
  bestTimeMs: number | null;
}

export function StatPanel({ plays, wins, bestTimeMs }: StatPanelProps) {
  return (
    <section aria-label="Statistics" className="text-sm space-y-2">
      <h2 className="font-semibold text-base">Stats</h2>
      <dl className="grid grid-cols-2 gap-2">
        <div>
          <dt className="text-[var(--encore-muted)]">Plays</dt>
          <dd>{plays}</dd>
        </div>
        <div>
          <dt className="text-[var(--encore-muted)]">Wins</dt>
          <dd>{wins}</dd>
        </div>
        <div className="col-span-2">
          <dt className="text-[var(--encore-muted)]">Best time</dt>
          <dd>{bestTimeMs === null ? '—' : formatMs(bestTimeMs)}</dd>
        </div>
      </dl>
    </section>
  );
}

export function HintButton({ onClick, disabled }: { onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      className="encore-focus-ring rounded-[var(--encore-radius)] border border-[var(--encore-border)] px-4 py-2 min-h-[44px] min-w-[44px]"
      onClick={onClick}
      disabled={disabled}
      aria-label="Hint"
    >
      Hint
    </button>
  );
}

export function UndoResetButtons({
  onUndo,
  onReset,
  canUndo,
}: {
  onUndo: () => void;
  onReset: () => void;
  canUndo: boolean;
}) {
  return (
    <div className="flex gap-2">
      <button
        type="button"
        className="encore-focus-ring rounded-[var(--encore-radius)] border border-[var(--encore-border)] px-4 py-2 min-h-[44px]"
        onClick={onUndo}
        disabled={!canUndo}
        aria-label="Undo"
      >
        Undo
      </button>
      <button
        type="button"
        className="encore-focus-ring rounded-[var(--encore-radius)] border border-[var(--encore-border)] px-4 py-2 min-h-[44px]"
        onClick={onReset}
        aria-label="Reset"
      >
        Reset
      </button>
    </div>
  );
}

export function DifficultyPicker({
  value,
  options,
  onChange,
}: {
  value: string;
  options: readonly string[];
  onChange: (value: string) => void;
}) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="text-[var(--encore-muted)]">Difficulty</span>
      <select
        className="encore-focus-ring rounded-[var(--encore-radius)] border border-[var(--encore-border)] px-2 py-2 min-h-[44px] bg-[var(--encore-surface)]"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label="Difficulty"
      >
        {options.map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
      </select>
    </label>
  );
}

export interface VictorySheetProps {
  open: boolean;
  elapsedMs: number;
  currentStreak: number;
  maxStreak: number;
  wins: number;
  bestTimeMs: number | null;
  shareUrl?: string;
  showSaveProgress?: boolean;
  onSaveProgress?: (email: string) => Promise<void>;
  onClose: () => void;
  onPlayAgain?: () => void;
  onShare?: () => void;
}

export function VictorySheet({
  open,
  elapsedMs,
  currentStreak,
  maxStreak,
  wins,
  bestTimeMs,
  shareUrl,
  showSaveProgress = false,
  onSaveProgress,
  onClose,
  onPlayAgain,
  onShare,
}: VictorySheetProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const [email, setEmail] = useState('');
  const [saveState, setSaveState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setSaveState('idle');
      setSaveError(null);
      setEmail('');
      return;
    }
    closeRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const submitSave = useCallback(
    async (e: FormEvent) => {
      e.preventDefault();
      if (!onSaveProgress || !email.trim()) return;
      setSaveState('sending');
      setSaveError(null);
      try {
        await onSaveProgress(email.trim());
        setSaveState('sent');
      } catch (err) {
        setSaveState('error');
        setSaveError(err instanceof Error ? err.message : 'Could not send link');
      }
    },
    [email, onSaveProgress],
  );

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Puzzle solved"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-[var(--encore-radius)] bg-[var(--encore-surface)] p-5 space-y-4 shadow-lg">
        <div className="space-y-1">
          <p className="text-sm font-semibold uppercase tracking-wide text-[var(--encore-accent)]">
            Solved
          </p>
          <h2 className="font-semibold text-2xl">Nice work</h2>
          <p className="text-[var(--encore-muted)] text-sm">Time {formatMs(elapsedMs)}</p>
        </div>

        <dl className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <dt className="text-[var(--encore-muted)]">Streak</dt>
            <dd className="text-lg font-semibold tabular-nums">{currentStreak}</dd>
          </div>
          <div>
            <dt className="text-[var(--encore-muted)]">Best streak</dt>
            <dd className="text-lg font-semibold tabular-nums">{maxStreak}</dd>
          </div>
          <div>
            <dt className="text-[var(--encore-muted)]">Wins</dt>
            <dd className="text-lg font-semibold tabular-nums">{wins}</dd>
          </div>
          <div>
            <dt className="text-[var(--encore-muted)]">Best time</dt>
            <dd className="text-lg font-semibold tabular-nums">
              {bestTimeMs === null ? '—' : formatMs(bestTimeMs)}
            </dd>
          </div>
        </dl>

        {showSaveProgress && onSaveProgress && (
          <form
            className="space-y-2 border-t border-[var(--encore-border)] pt-3"
            onSubmit={(e) => void submitSave(e)}
          >
            <label className="block text-sm font-medium" htmlFor="victory-email">
              Save progress with email
            </label>
            {saveState === 'sent' ? (
              <p className="text-sm text-[var(--encore-muted)]" role="status">
                Check your inbox for a sign-in link.
              </p>
            ) : (
              <>
                <input
                  id="victory-email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded border border-[var(--encore-border)] px-3 py-2 text-sm"
                  disabled={saveState === 'sending'}
                />
                {saveError && (
                  <p className="text-sm text-[var(--encore-danger)]" role="alert">
                    {saveError}
                  </p>
                )}
                <button
                  type="submit"
                  className="encore-focus-ring w-full rounded-[var(--encore-radius)] border border-[var(--encore-border)] px-4 py-2 min-h-[44px] text-sm font-semibold"
                  disabled={saveState === 'sending'}
                >
                  {saveState === 'sending' ? 'Sending…' : 'Email me a link'}
                </button>
              </>
            )}
          </form>
        )}

        <div className="flex flex-wrap justify-end gap-2">
          {(shareUrl || onShare) && (
            <button
              type="button"
              className="encore-focus-ring rounded-[var(--encore-radius)] border border-[var(--encore-border)] px-4 py-2 min-h-[44px]"
              onClick={() => onShare?.()}
            >
              Share
            </button>
          )}
          {onPlayAgain && (
            <button
              type="button"
              className="encore-focus-ring rounded-[var(--encore-radius)] border border-[var(--encore-border)] px-4 py-2 min-h-[44px]"
              onClick={onPlayAgain}
            >
              Play again
            </button>
          )}
          <button
            ref={closeRef}
            type="button"
            className="encore-focus-ring rounded-[var(--encore-radius)] bg-[var(--encore-accent)] text-white px-4 py-2 min-h-[44px]"
            onClick={onClose}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

export function ShareSheet({
  open,
  url,
  onClose,
}: {
  open: boolean;
  url: string;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [copied, setCopied] = useState(false);

  const copyUrl = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }, [url]);

  useEffect(() => {
    if (!open) return;
    setCopied(false);
    closeRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Share"
      ref={dialogRef}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-[var(--encore-radius)] bg-[var(--encore-surface)] p-4 space-y-3">
        <h2 className="font-semibold text-lg">Share</h2>
        <input
          className="w-full rounded border border-[var(--encore-border)] px-3 py-2 text-sm"
          readOnly
          value={url}
          aria-label="Share link"
          onFocus={(e) => e.currentTarget.select()}
        />
        <div className="flex justify-end gap-2">
          <button
            type="button"
            className="encore-focus-ring rounded-[var(--encore-radius)] border border-[var(--encore-border)] px-4 py-2 min-h-[44px]"
            onClick={() => void copyUrl()}
          >
            {copied ? 'Copied!' : 'Copy link'}
          </button>
          <button
            ref={closeRef}
            type="button"
            className="encore-focus-ring rounded-[var(--encore-radius)] bg-[var(--encore-accent)] text-white px-4 py-2 min-h-[44px]"
            onClick={onClose}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
