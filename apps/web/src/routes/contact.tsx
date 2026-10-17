import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { BrandHomeLink } from '../components/brand-home-link.js';
import { CONTACT_KINDS, type ContactKind } from '@encore/shared';
import { TurnstileField } from '../components/turnstile-field.js';
import { fetchAuthMeta } from '../lib/auth.js';
import { apiUrl } from '../lib/session.js';
import { ShellChrome } from './shell-chrome.js';
import './shell-day.css';

export function ContactPage() {
  const [kind, setKind] = useState<ContactKind>('enquiry');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [turnstileToken, setTurnstileToken] = useState<string | undefined>();
  const [status, setStatus] = useState<'idle' | 'busy' | 'sent' | 'error'>('idle');
  const [ticketNumber, setTicketNumber] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [siteKey, setSiteKey] = useState<string | null>(null);

  useEffect(() => {
    void fetchAuthMeta().then((m) => setSiteKey(m.turnstileSiteKey));
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setStatus('busy');
    setError(null);
    try {
      const res = await fetch(`${apiUrl}/v1/contact`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind,
          name: name.trim() || undefined,
          email: email.trim(),
          subject: subject.trim(),
          body: body.trim(),
          turnstileToken,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        error?: string;
        ticketNumber?: string;
      };
      if (!res.ok) throw new Error(json.error || `Request failed (${res.status})`);
      setTicketNumber(json.ticketNumber ?? null);
      setStatus('sent');
    } catch (err) {
      setStatus('error');
      setError(err instanceof Error ? err.message : 'Submit failed');
    }
  }

  return (
    <div className="auth-page">
      <BrandHomeLink back className="auth-page__back encore-focus-ring encore-enter--soft" />
      <h1 className="auth-page__title encore-enter--brand">Contact us</h1>
      <p className="auth-page__lead encore-enter encore-enter-delay-1">
        Send an enquiry or report a bug. You’ll get a confirmation email with a ticket number.
      </p>
      <ShellChrome />

      {status === 'sent' ? (
        <div className="shell-day-success encore-enter encore-enter-delay-1" role="status">
          <p>Thanks - your message is in.</p>
          {ticketNumber && (
            <p>
              Ticket number: <strong className="admin-mono">{ticketNumber}</strong>
            </p>
          )}
          <p>We’ve emailed a confirmation to {email.trim()}.</p>
          <p>
            <Link to="/" className="encore-focus-ring">
              Back home
            </Link>
          </p>
        </div>
      ) : (
        <form
          className="auth-page__form encore-enter encore-enter-delay-2"
          onSubmit={(e) => void onSubmit(e)}
        >
          <fieldset className="contact-kind" disabled={status === 'busy'}>
            <legend>Type</legend>
            {CONTACT_KINDS.map((k) => (
              <label key={k} className="contact-kind__option">
                <input
                  type="radio"
                  name="contact-kind"
                  value={k}
                  checked={kind === k}
                  onChange={() => setKind(k)}
                />
                {k === 'enquiry' ? 'Enquiry' : k === 'feature' ? 'Feature request' : 'Bug report'}
              </label>
            ))}
          </fieldset>

          <label htmlFor="contact-name">Name (optional)</label>
          <input
            id="contact-name"
            type="text"
            maxLength={100}
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={status === 'busy'}
            autoComplete="name"
          />

          <label htmlFor="contact-email">Email</label>
          <input
            id="contact-email"
            type="email"
            required
            maxLength={254}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={status === 'busy'}
            autoComplete="email"
          />

          <label htmlFor="contact-subject">Subject</label>
          <input
            id="contact-subject"
            type="text"
            required
            maxLength={200}
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            disabled={status === 'busy'}
          />

          <label htmlFor="contact-body">Message</label>
          <textarea
            id="contact-body"
            required
            maxLength={5000}
            rows={8}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            disabled={status === 'busy'}
          />

          <TurnstileField siteKey={siteKey} onToken={setTurnstileToken} />

          {error && (
            <p className="auth-page__error" role="alert">
              {error}
            </p>
          )}

          <button type="submit" className="encore-focus-ring" disabled={status === 'busy'}>
            {status === 'busy' ? 'Sending…' : 'Send message'}
          </button>
        </form>
      )}

      <p className="auth-page__footer encore-enter encore-enter-delay-3">
        <Link to="/privacy">Privacy</Link> · <Link to="/terms">Terms</Link>
      </p>
    </div>
  );
}
