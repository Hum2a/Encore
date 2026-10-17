import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CONTACT_KINDS, CONTACT_STATUSES, type ContactKind } from '@encore/shared';
import { adminApi } from '../../lib/admin-api.js';
import { formatWhen, initialFrom, statusBadgeClass } from './admin-ui.js';
import { AdminPage } from './shell.js';

const CONTACT_READ_KEY = 'encore.admin.contact.read';

function readContactIds(): string[] {
  try {
    const raw = localStorage.getItem(CONTACT_READ_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

function rememberContactRead(id: string) {
  const next = readContactIds();
  if (next.includes(id)) return;
  localStorage.setItem(CONTACT_READ_KEY, JSON.stringify([...next, id].slice(-400)));
}

export function AdminContact() {
  const [params, setParams] = useSearchParams();
  const kind = (params.get('kind') as ContactKind | null) ?? 'bug';
  const detailId = params.get('id');
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [statusFilter, setStatusFilter] = useState('');
  const [q, setQ] = useState('');
  const [detail, setDetail] = useState<Record<string, unknown> | null>(null);
  const [enquiryEmails, setEnquiryEmails] = useState<string[]>([]);
  const [bugEmails, setBugEmails] = useState<string[]>([]);
  const [enquiryDraft, setEnquiryDraft] = useState('');
  const [bugDraft, setBugDraft] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [readIds, setReadIds] = useState<string[]>(() => readContactIds());

  function loadList(nextKind = kind) {
    setErr(null);
    const qs = new URLSearchParams({ limit: '50', offset: String(offset), kind: nextKind });
    if (statusFilter) qs.set('status', statusFilter);
    if (q.trim()) qs.set('q', q.trim());
    void adminApi
      .contactList(qs.toString())
      .then((r) => {
        setRows(r.submissions);
        setTotal(r.total);
      })
      .catch((e: Error) => setErr(e.message));
  }

  function loadNotify() {
    void adminApi
      .contactNotifyEmails()
      .then((r) => {
        setEnquiryEmails(r.enquiry);
        setBugEmails(r.bug);
      })
      .catch((e: Error) => setErr(e.message));
  }

  useEffect(() => {
    loadList(kind);
    loadNotify();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, offset]);

  useEffect(() => {
    if (!detailId) {
      setDetail(null);
      return;
    }
    rememberContactRead(detailId);
    setReadIds(readContactIds());
    void adminApi
      .contactGet(detailId)
      .then((r) => setDetail(r.submission))
      .catch((e: Error) => setErr(e.message));
  }, [detailId]);

  function setKindTab(next: ContactKind) {
    setOffset(0);
    const nextParams = new URLSearchParams(params);
    nextParams.set('kind', next);
    nextParams.delete('id');
    setParams(nextParams);
  }

  async function saveNotify() {
    setMsg(null);
    setErr(null);
    try {
      const r = await adminApi.contactSetNotifyEmails({
        enquiry: enquiryEmails,
        bug: bugEmails,
      });
      setEnquiryEmails(r.enquiry);
      setBugEmails(r.bug);
      setMsg('Notify emails saved');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Save failed');
    }
  }

  function addEmail(which: ContactKind) {
    const raw = (which === 'enquiry' ? enquiryDraft : bugDraft).trim().toLowerCase();
    if (!raw || !raw.includes('@')) return;
    if (which === 'enquiry') {
      if (!enquiryEmails.includes(raw)) setEnquiryEmails([...enquiryEmails, raw]);
      setEnquiryDraft('');
    } else {
      if (!bugEmails.includes(raw)) setBugEmails([...bugEmails, raw]);
      setBugDraft('');
    }
  }

  function openDetail(id: string) {
    const next = new URLSearchParams(params);
    next.set('id', id);
    setParams(next);
  }

  return (
    <AdminPage title="Feedback and contact">
      <p className="admin-shell__muted">
        Bug reports, feature requests and enquiries. Feedback includes reporter and diagnostic
        details. Notifications below apply to the full contact form; quick feedback appears directly
        in this inbox.
      </p>

      <section className="admin-panel">
        <div className="admin-panel__header">
          <h2 className="admin-panel__title">Notify emails</h2>
          <p className="admin-panel__lede">Who receives new enquiry and bug-report alerts.</p>
        </div>
        <div className="admin-contact-notify">
          {CONTACT_KINDS.filter((k) => k !== 'feature').map((k) => {
            const list = k === 'enquiry' ? enquiryEmails : bugEmails;
            const draft = k === 'enquiry' ? enquiryDraft : bugDraft;
            const setDraft = k === 'enquiry' ? setEnquiryDraft : setBugDraft;
            const setList = k === 'enquiry' ? setEnquiryEmails : setBugEmails;
            return (
              <div key={k} className="admin-contact-notify__col">
                <h3>{k === 'enquiry' ? 'Enquiry To' : 'Bug report To'}</h3>
                {list.length === 0 ? (
                  <p className="admin-shell__muted">No recipients yet.</p>
                ) : (
                  <ul className="admin-kpi-list">
                    {list.map((email) => (
                      <li key={email}>
                        {email}{' '}
                        <button
                          type="button"
                          className="admin-btn encore-focus-ring"
                          onClick={() => setList(list.filter((e) => e !== email))}
                        >
                          Remove
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="admin-toolbar">
                  <input
                    type="email"
                    placeholder="add@email"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    aria-label={`Add ${k} notify email`}
                  />
                  <button
                    type="button"
                    className="admin-btn encore-focus-ring"
                    onClick={() => addEmail(k)}
                  >
                    Add
                  </button>
                </div>
              </div>
            );
          })}
        </div>
        <div className="admin-toolbar">
          <button
            type="button"
            className="admin-btn admin-btn--primary encore-focus-ring"
            onClick={() => void saveNotify()}
          >
            Save notify emails
          </button>
        </div>
      </section>

      <div className="admin-section-head">
        <h2>Inbox</h2>
        <p className="admin-count admin-count--inline">{total} submissions</p>
      </div>

      <div className="admin-product-tabs" role="tablist" aria-label="Contact kind">
        {CONTACT_KINDS.map((k) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={kind === k}
            className={`admin-chip${kind === k ? ' admin-chip--active' : ''}`}
            onClick={() => setKindTab(k)}
          >
            {k === 'enquiry' ? 'Enquiries' : k === 'feature' ? 'Feature requests' : 'Bug reports'}
          </button>
        ))}
      </div>

      <form
        className="admin-toolbar"
        onSubmit={(e) => {
          e.preventDefault();
          if (offset) setOffset(0);
          else loadList();
        }}
      >
        <input
          type="search"
          placeholder="Search ticket, email, subject"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="Search submissions"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Status filter"
        >
          <option value="">All statuses</option>
          {CONTACT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <button type="submit" className="admin-btn encore-focus-ring">
          Filter
        </button>
      </form>

      {err && <p className="admin-page__error">{err}</p>}
      {msg && (
        <p className="admin-shell__muted" role="status">
          {msg}
        </p>
      )}

      {detail ? (
        <section className="admin-panel admin-contact-detail">
          <p>
            <button
              type="button"
              className="admin-back encore-focus-ring"
              onClick={() => {
                const next = new URLSearchParams(params);
                next.delete('id');
                setParams(next);
              }}
            >
              ← Back to list
            </button>
          </p>
          <div className="admin-feed__badges admin-contact-detail__badges">
            <span className="admin-badge admin-mono">{String(detail.ticket_number)}</span>
            <span className={statusBadgeClass(String(detail.status))}>{String(detail.status)}</span>
          </div>
          <dl className="admin-dl">
            <dt>From</dt>
            <dd>
              {detail.name ? `${String(detail.name)} · ` : ''}
              {String(detail.email || 'Guest')}
            </dd>
            <dt>Subject</dt>
            <dd>{String(detail.subject)}</dd>
            <dt>Notify / confirm</dt>
            <dd>
              {String(detail.notify_status)} / {String(detail.confirm_status)}
            </dd>
            <dt>Created</dt>
            <dd>{formatWhen(detail.created_at)}</dd>
          </dl>
          <pre className="admin-pre">{String(detail.body)}</pre>
          <h3>Reporter and diagnostics</h3>
          <dl className="admin-dl">
            <dt>Account</dt>
            <dd>
              {detail.user_id ? (
                <a href={`/admin/users/${String(detail.user_id)}`}>{String(detail.user_id)}</a>
              ) : (
                'Guest'
              )}
            </dd>
            <dt>Session</dt>
            <dd>{String(detail.session_id ?? 'Unavailable')}</dd>
            <dt>Browser / device</dt>
            <dd>{String(detail.user_agent ?? 'Unavailable')}</dd>
            <dt>IP hash</dt>
            <dd>{String(detail.ip_hash ?? 'Unavailable')}</dd>
          </dl>
          {detail.diagnostics != null && (
            <pre className="admin-pre">{JSON.stringify(detail.diagnostics, null, 2)}</pre>
          )}
          <div className="admin-toolbar">
            {CONTACT_STATUSES.map((s) => (
              <button
                key={s}
                type="button"
                className="admin-btn encore-focus-ring"
                disabled={String(detail.status) === s}
                onClick={() => {
                  void adminApi
                    .contactSetStatus(String(detail.id), s)
                    .then((r) => {
                      setDetail(r.submission);
                      setMsg(`Status → ${s}`);
                      loadList();
                    })
                    .catch((e: Error) => setErr(e.message));
                }}
              >
                Mark {s}
              </button>
            ))}
          </div>
        </section>
      ) : rows.length === 0 ? (
        <p className="admin-empty">No submissions in this inbox.</p>
      ) : (
        <ul className="admin-feed">
          {rows.map((r) => {
            const id = String(r.id);
            const ticket = String(r.ticket_number);
            const status = String(r.status);
            const email = String(r.email);
            const subject = String(r.subject);

            return (
              <li key={id}>
                <button
                  type="button"
                  className={`admin-feed__item admin-feed__item--clickable encore-focus-ring${
                    readIds.includes(id) ? ' admin-day-read' : ' admin-day-unread'
                  }`}
                  onClick={() => openDetail(id)}
                >
                  <div className="admin-feed__avatar" aria-hidden>
                    {initialFrom(email)}
                  </div>
                  <div className="admin-feed__main">
                    <p className="admin-feed__title">{subject}</p>
                    <p className="admin-feed__meta">
                      <span className="admin-mono">{ticket}</span>
                      <span className="admin-feed__meta-sep" aria-hidden>
                        ·
                      </span>
                      <span>{email}</span>
                      <span className="admin-feed__meta-sep" aria-hidden>
                        ·
                      </span>
                      <span>{formatWhen(r.created_at, 16)}</span>
                    </p>
                  </div>
                  <div className="admin-feed__side">
                    <div className="admin-feed__badges">
                      <span className={statusBadgeClass(status)}>{status}</span>
                    </div>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {!detail && total > 50 && (
        <nav className="admin-toolbar" aria-label="Ticket pages">
          <button
            type="button"
            className="admin-btn encore-focus-ring"
            disabled={offset === 0}
            onClick={() => setOffset(Math.max(0, offset - 50))}
          >
            Previous
          </button>
          <span>
            {offset + 1}-{Math.min(offset + 50, total)} of {total}
          </span>
          <button
            type="button"
            className="admin-btn encore-focus-ring"
            disabled={offset + 50 >= total}
            onClick={() => setOffset(offset + 50)}
          >
            Next
          </button>
        </nav>
      )}
    </AdminPage>
  );
}
