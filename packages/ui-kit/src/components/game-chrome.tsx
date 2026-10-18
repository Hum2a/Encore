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

function trapSheetTab(root: HTMLElement, event: KeyboardEvent) {
  if (event.key !== 'Tab') return;
  const items = [
    ...root.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled])',
    ),
  ];
  if (items.length === 0) {
    event.preventDefault();
    return;
  }
  const first = items[0]!;
  const last = items[items.length - 1]!;
  const active = document.activeElement;
  if (event.shiftKey && (active === first || !root.contains(active))) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && (active === last || !root.contains(active))) {
    event.preventDefault();
    first.focus();
  }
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
    // Re-baseline when initialMs changes so resets (catalogue Next) are not
    // overwritten by a stale interval closure.
    const start = performance.now() - elapsedRef.current;
    const id = setInterval(() => {
      const next = Math.round(performance.now() - start);
      elapsedRef.current = next;
      setElapsed(next);
      onTickRef.current?.(next);
    }, 250);
    return () => clearInterval(id);
  }, [running, initialMs]);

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
          <dd>{bestTimeMs === null ? '-' : formatMs(bestTimeMs)}</dd>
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
    <label className="encore-difficulty">
      <span>Difficulty</span>
      <select
        className="encore-difficulty__select encore-focus-ring"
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

/** Educational remaining-word pool for a Glyph board (post-mortem). */
export interface VictoryCandidateSection {
  /** e.g. "Board 2"; omit for classic single-board. */
  label?: string;
  /** Already capped for display. */
  words: readonly string[];
  /** Full filtered count (may exceed `words.length`). */
  total: number;
}

export interface VictorySheetProps {
  open: boolean;
  elapsedMs: number;
  currentStreak: number;
  maxStreak: number;
  wins: number;
  bestTimeMs: number | null;
  summaryStats?: readonly { label: string; value: string | number }[];
  resultTitle?: string;
  outcome?: 'won' | 'lost';
  failureLabel?: string;
  guessesUsed?: number;
  maxGuesses?: number;
  answers?: readonly string[];
  /** Optional one-line post-mortem (e.g. Glyph multi-board killer). */
  narrative?: string;
  /**
   * Remaining dictionary words still consistent with marks (Glyph P01).
   * Shown after a loss, or after a practice win when the adapter supplies them.
   */
  candidateSections?: readonly VictoryCandidateSection[];
  guessHistogram?: readonly number[];
  /** Optional guesses-vs-par line (Glyph M02), shown with the histogram. */
  efficiencyCaption?: string;
  shareUrl?: string;
  showSaveProgress?: boolean;
  onSaveProgress?: (email: string) => Promise<void>;
  /** When set, skip the magic-link form and confirm progress is on this account. */
  signedInAs?: string | null;
  /** Streaks only update on daily; non-daily shows an explanatory note. */
  playMode?: 'daily' | 'practice' | 'archive';
  /** Global Today placement when opted in (daily only). */
  leaderboardRank?: number | null;
  /** CTA when signed in but not on the board. */
  leaderboardCtaHref?: string;
  leaderboardCtaLabel?: string;
  onClose: () => void;
  onPlayAgain?: () => void;
  onNext?: () => void;
  nextLabel?: string;
  nextDisabled?: boolean;
  onShare?: () => void;
}

export function VictorySheet({
  open,
  elapsedMs,
  currentStreak,
  maxStreak,
  wins,
  bestTimeMs,
  summaryStats,
  resultTitle,
  outcome = 'won',
  failureLabel = 'Out of rows',
  guessesUsed,
  maxGuesses,
  answers,
  narrative,
  candidateSections,
  guessHistogram,
  efficiencyCaption,
  shareUrl,
  showSaveProgress = false,
  onSaveProgress,
  signedInAs = null,
  playMode = 'daily',
  leaderboardRank = null,
  leaderboardCtaHref,
  leaderboardCtaLabel = 'Join leaderboard',
  onClose,
  onPlayAgain,
  onNext,
  nextLabel = 'Next',
  nextDisabled = false,
  onShare,
}: VictorySheetProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const restoreRef = useRef<HTMLElement | null>(null);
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
    restoreRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    (onNext ? nextRef.current : closeRef.current)?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (sheetRef.current) trapSheetTab(sheetRef.current, e);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      restoreRef.current?.focus();
    };
  }, [open, onClose, onNext]);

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
      ref={sheetRef}
      className="encore-sheet-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={outcome === 'lost' ? 'Puzzle failed' : 'Puzzle solved'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="encore-sheet encore-sheet--victory">
        <header className="encore-sheet__header">
          <p className="encore-sheet__eyebrow">{outcome === 'lost' ? failureLabel : 'Solved'}</p>
          <h2 className="encore-sheet__title">
            {resultTitle ?? (outcome === 'lost' ? 'Next time' : 'Nice work')}
          </h2>
          <p className="encore-sheet__lede">
            {guessesUsed != null && maxGuesses != null
              ? `${outcome === 'lost' ? 'X' : guessesUsed}/${maxGuesses} · ${formatMs(elapsedMs)}`
              : `Time ${formatMs(elapsedMs)}`}
          </p>
          {outcome === 'lost' && answers && answers.length > 0 ? (
            <p className="encore-sheet__lede">
              Answer{answers.length > 1 ? 's' : ''}: {answers.join(', ')}
            </p>
          ) : null}
          {narrative ? <p className="encore-sheet__lede">{narrative}</p> : null}
        </header>

        {candidateSections && candidateSections.length > 0 ? (
          <details className="encore-sheet__candidates">
            <summary className="encore-sheet__candidates-summary encore-focus-ring">
              {(() => {
                const total = candidateSections.reduce((n, s) => n + s.total, 0);
                const multi = candidateSections.length > 1;
                return multi
                  ? `Still possible - ${total} across ${candidateSections.length} boards`
                  : `Still possible - ${candidateSections[0]!.total}`;
              })()}
            </summary>
            <div className="encore-sheet__candidates-body">
              {candidateSections.map((section, i) => {
                const more = section.total - section.words.length;
                return (
                  <div key={section.label ?? i} className="encore-sheet__candidates-board">
                    {section.label ? (
                      <p className="encore-sheet__candidates-label">{section.label}</p>
                    ) : null}
                    <p className="encore-sheet__candidates-words">
                      {section.words.length > 0 ? section.words.join(', ') : 'None'}
                      {more > 0 ? ` (+${more} more)` : ''}
                    </p>
                  </div>
                );
              })}
            </div>
          </details>
        ) : null}

        {summaryStats ? (
          <dl className="encore-sheet__stats">
            {summaryStats.map((stat) => (
              <div key={stat.label} className="encore-sheet__stat">
                <dt className="encore-sheet__stat-label">{stat.label}</dt>
                <dd className="encore-sheet__stat-value">{stat.value}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <dl className="encore-sheet__stats">
            <div className="encore-sheet__stat">
              <dt className="encore-sheet__stat-label">Daily streak</dt>
              <dd className="encore-sheet__stat-value">{currentStreak}</dd>
            </div>
            <div className="encore-sheet__stat">
              <dt className="encore-sheet__stat-label">Best daily</dt>
              <dd className="encore-sheet__stat-value">{maxStreak}</dd>
            </div>
            <div className="encore-sheet__stat">
              <dt className="encore-sheet__stat-label">Wins</dt>
              <dd className="encore-sheet__stat-value">{wins}</dd>
            </div>
            <div className="encore-sheet__stat">
              <dt className="encore-sheet__stat-label">Best time</dt>
              <dd className="encore-sheet__stat-value">
                {bestTimeMs === null ? '-' : formatMs(bestTimeMs)}
              </dd>
            </div>
          </dl>
        )}

        {efficiencyCaption || (guessHistogram && guessHistogram.length > 0) ? (
          <div className="encore-sheet__guess-block">
            {efficiencyCaption ? (
              <p className="encore-sheet__efficiency" role="status">
                {efficiencyCaption}
              </p>
            ) : null}
            {guessHistogram && guessHistogram.length > 0 ? (
              <ol className="encore-sheet__guess-dist" aria-label="Guess distribution">
                {guessHistogram.map((count, i) => {
                  const max = Math.max(1, ...guessHistogram);
                  return (
                    <li key={i} className="encore-sheet__guess-dist-row">
                      <span>{i + 1}</span>
                      <span
                        className="encore-sheet__guess-dist-bar"
                        style={{ width: `${Math.max(12, (count / max) * 100)}%` }}
                      >
                        {count}
                      </span>
                    </li>
                  );
                })}
              </ol>
            ) : null}
          </div>
        ) : null}

        {playMode !== 'daily' ? (
          <p className="encore-sheet__lede" role="note">
            Only Today&apos;s puzzle counts toward your streak.
          </p>
        ) : null}

        {leaderboardRank != null ? (
          <p className="encore-sheet__lede" role="status">
            {playMode === 'daily'
              ? `You placed #${leaderboardRank} today`
              : `You placed #${leaderboardRank} on this puzzle`}
          </p>
        ) : null}

        {playMode === 'daily' && leaderboardCtaHref ? (
          <p className="encore-sheet__lede">
            <a className="encore-sheet__link" href={leaderboardCtaHref}>
              {leaderboardCtaLabel}
            </a>
          </p>
        ) : null}

        {showSaveProgress && signedInAs ? (
          <div className="encore-sheet__form" role="status">
            <p className="encore-sheet__form-label">Progress saved</p>
            <p className="encore-sheet__lede">
              Signed in as <strong>{signedInAs}</strong> - your streaks and wins sync to this
              account.
            </p>
          </div>
        ) : null}

        {showSaveProgress && !signedInAs && onSaveProgress && (
          <form className="encore-sheet__form" onSubmit={(e) => void submitSave(e)}>
            <label htmlFor="victory-email">Save progress with email</label>
            {saveState === 'sent' ? (
              <p className="encore-sheet__lede" role="status">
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
                  className="encore-sheet__input encore-focus-ring"
                  disabled={saveState === 'sending'}
                />
                {saveError && (
                  <p className="encore-sheet__error" role="alert">
                    {saveError}
                  </p>
                )}
                <button
                  type="submit"
                  className="encore-sheet__btn encore-sheet__btn--block encore-focus-ring"
                  disabled={saveState === 'sending'}
                >
                  {saveState === 'sending' ? 'Sending…' : 'Email me a link'}
                </button>
              </>
            )}
          </form>
        )}

        <div className="encore-sheet__actions">
          {(shareUrl || onShare) && (
            <button
              type="button"
              className="encore-sheet__btn encore-focus-ring"
              onClick={() => onShare?.()}
            >
              Share
            </button>
          )}
          {onPlayAgain && (
            <button
              type="button"
              className="encore-sheet__btn encore-focus-ring"
              onClick={onPlayAgain}
            >
              Play again
            </button>
          )}
          <button
            ref={closeRef}
            type="button"
            className={`encore-sheet__btn encore-focus-ring${onNext ? '' : ' encore-sheet__btn--primary'}`}
            onClick={onClose}
          >
            Close
          </button>
          {onNext && (
            <button
              ref={nextRef}
              type="button"
              className="encore-sheet__btn encore-sheet__btn--primary encore-focus-ring"
              onClick={onNext}
              disabled={nextDisabled}
            >
              {nextLabel}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function ShareSheet({
  open,
  url,
  onClose,
  text,
}: {
  open: boolean;
  url: string;
  onClose: () => void;
  /** Optional result card text (time / streak / grid) copied with the link. */
  text?: string;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [copied, setCopied] = useState(false);
  const payload = text ? `${text}\n${url}` : url;

  const copyUrl = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(payload);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }, [payload]);

  useEffect(() => {
    if (!open) return;
    setCopied(false);
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (dialogRef.current) trapSheetTab(dialogRef.current, e);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      previous?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="encore-sheet-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Share"
      ref={dialogRef}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="encore-sheet">
        <header className="encore-sheet__header">
          <h2 className="encore-sheet__title">Share</h2>
          <p className="encore-sheet__lede">
            {text ? 'Copy your result and a link to this puzzle.' : 'Copy a link to this puzzle.'}
          </p>
        </header>
        {text ? (
          <pre className="encore-sheet__pre" aria-label="Share text">
            {text}
          </pre>
        ) : null}
        <input
          className="encore-sheet__input encore-focus-ring"
          readOnly
          value={url}
          aria-label="Share link"
          onFocus={(e) => e.currentTarget.select()}
        />
        <div className="encore-sheet__actions">
          <button
            type="button"
            className="encore-sheet__btn encore-focus-ring"
            onClick={() => void copyUrl()}
          >
            {copied ? 'Copied!' : text ? 'Copy result' : 'Copy link'}
          </button>
          <button
            ref={closeRef}
            type="button"
            className="encore-sheet__btn encore-sheet__btn--primary encore-focus-ring"
            onClick={onClose}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
