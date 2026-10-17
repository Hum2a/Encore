import { useRef, useState, type FormEvent } from 'react';
import { useLocation } from 'react-router-dom';
import type { TicketContext as Context } from '@encore/shared';
import { apiUrl, ensureSession } from '../lib/session.js';
import { fetchAuthMeta } from '../lib/auth.js';
import { TurnstileField } from './turnstile-field.js';
import './feedback-button.css';

export function FeedbackButton({
  gameId,
  puzzle,
}: {
  gameId?: string | undefined;
  puzzle?: Context['puzzle'];
}) {
  const location = useLocation();
  const dialog = useRef<HTMLDialogElement>(null);
  const context = useRef<Context | null>(null);
  const [kind, setKind] = useState<'bug' | 'feature'>('bug');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [ticket, setTicket] = useState('');
  const [siteKey, setSiteKey] = useState<string | null>(null);
  const [token, setToken] = useState<string | undefined>();
  const [ready, setReady] = useState(false);
  const [verificationAttempt, setVerificationAttempt] = useState(0);

  function open() {
    context.current = {
      path: location.pathname.slice(0, 500),
      gameId,
      puzzle,
      language: navigator.language,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
      screenWidth: screen.width,
      screenHeight: screen.height,
      pixelRatio: window.devicePixelRatio,
      touchPoints: navigator.maxTouchPoints,
      online: navigator.onLine,
      colorScheme: matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light',
      reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
    };
    setTicket('');
    setError('');
    setReady(false);
    setToken(undefined);
    dialog.current?.showModal();
    void fetchAuthMeta()
      .then((meta) => {
        setSiteKey(meta.turnstileSiteKey);
        setReady(true);
      })
      .catch(() => setError('Could not load verification. Close this form and try again.'));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await ensureSession();
      const response = await fetch(`${apiUrl}/v1/contact/tickets`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind, body, context: context.current, turnstileToken: token }),
      });
      const result = (await response.json()) as { error?: string; ticketNumber?: string };
      if (!response.ok) throw new Error(result.error ?? 'Could not send your feedback.');
      setTicket(result.ticketNumber ?? 'Received');
      setBody('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send your feedback.');
      setToken(undefined);
      setVerificationAttempt((attempt) => attempt + 1);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" className="feedback-button encore-focus-ring" onClick={open}>
        Feedback
      </button>
      <dialog
        ref={dialog}
        className="feedback-dialog"
        aria-labelledby="feedback-title"
        onCancel={(event) => {
          if (busy) event.preventDefault();
        }}
      >
        <div className="feedback-heading">
          <h2 id="feedback-title">Help improve Encore</h2>
          <button
            type="button"
            className="encore-focus-ring"
            disabled={busy}
            onClick={() => dialog.current?.close()}
            aria-label="Close feedback"
          >
            Close
          </button>
        </div>
        {ticket ? (
          <p role="status">Thanks, your feedback is in. Your ticket is {ticket}.</p>
        ) : (
          <form onSubmit={(event) => void submit(event)}>
            <fieldset disabled={busy}>
              <legend>Type</legend>
              <label>
                <input
                  type="radio"
                  name="ticket-kind"
                  checked={kind === 'bug'}
                  onChange={() => setKind('bug')}
                />{' '}
                Bug report
              </label>
              <label>
                <input
                  type="radio"
                  name="ticket-kind"
                  checked={kind === 'feature'}
                  onChange={() => setKind('feature')}
                />{' '}
                Feature request
              </label>
            </fieldset>
            <label htmlFor="feedback-body">What would you like us to know?</label>
            <textarea
              className="encore-focus-ring"
              id="feedback-body"
              required
              maxLength={5000}
              rows={6}
              value={body}
              onChange={(event) => setBody(event.target.value)}
              disabled={busy}
            />
            <p className="feedback-notice">
              Your account or guest session, current page and game, and browser and device details
              are included to help us investigate. Please leave out passwords and payment details.
            </p>
            {ready && (
              <TurnstileField key={verificationAttempt} siteKey={siteKey} onToken={setToken} />
            )}
            {error && <p role="alert">{error}</p>}
            <button
              type="submit"
              className="feedback-button encore-focus-ring"
              disabled={busy || !ready || !body.trim() || Boolean(siteKey && !token)}
            >
              {busy ? 'Sending...' : 'Send feedback'}
            </button>
          </form>
        )}
      </dialog>
    </>
  );
}
