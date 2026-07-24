import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CONTACT_KINDS, CONTACT_STATUSES, type ContactKind } from '@encore/shared';
import { adminApi } from '../../lib/admin-api.js';
import { AdminPage } from './shell.js';

export function AdminContact() {
  const [params, setParams] = useSearchParams();
  const kind = (params.get('kind') as ContactKind | null) ?? 'enquiry';
  const detailId = params.get('id');
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [total, setTotal] = useState(0);
  const [statusFilter, setStatusFilter] = useState('');
  const [q, setQ] = useState('');
  const [detail, setDetail] = useState<Record<string, unknown> | null>(null);
  const [enquiryEmails, setEnquiryEmails] = useState<string[]>([]);
  const [bugEmails, setBugEmails] = useState<string[]>([]);
  const [enquiryDraft, setEnquiryDraft] = useState('');
  const [bugDraft, setBugDraft] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  function loadList(nextKind = kind) {
    setErr(null);
    const qs = new URLSearchParams({ limit: '50', offset: '0', kind: nextKind });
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
  }, [kind]);

  useEffect(() => {
    if (!detailId) {
      setDetail(null);
      return;
    }
    void adminApi
      .contactGet(detailId)
      .then((r) => setDetail(r.submission))
      .catch((e: Error) => setErr(e.message));
  }, [detailId]);

  function setKindTab(next: ContactKind) {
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

  return (
    <AdminPage title="Contact">
      <p className="admin-shell__muted">
        Enquiries and bug reports from /contact. From addresses are fixed (
        enquiry@encore.casa / bugreport@encore.casa). Configure who gets notified below.
      </p>

      <h2>Notify emails</h2>
      <div className="admin-contact-notify">
        {CONTACT_KINDS.map((k) => {
          const list = k === 'enquiry' ? enquiryEmails : bugEmails;
          const draft = k === 'enquiry' ? enquiryDraft : bugDraft;
          const setDraft = k === 'enquiry' ? setEnquiryDraft : setBugDraft;
          const setList = k === 'enquiry' ? setEnquiryEmails : setBugEmails;
          return (
            <div key={k} className="admin-contact-notify__col">
              <h3>{k === 'enquiry' ? 'Enquiry To' : 'Bug report To'}</h3>
              <ul className="admin-kpi-list">
                {list.map((email) => (
                  <li key={email}>
                    {email}{' '}
                    <button
                      type="button"
                      className="encore-focus-ring"
                      onClick={() => setList(list.filter((e) => e !== email))}
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
              <div className="admin-toolbar">
                <input
                  type="email"
                  placeholder="add@email"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  aria-label={`Add ${k} notify email`}
                />
                <button type="button" className="encore-focus-ring" onClick={() => addEmail(k)}>
                  Add
                </button>
              </div>
            </div>
          );
        })}
      </div>
      <div className="admin-toolbar">
        <button type="button" className="encore-focus-ring" onClick={() => void saveNotify()}>
          Save notify emails
        </button>
      </div>

      <h2>Inbox</h2>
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
            {k === 'enquiry' ? 'Enquiries' : 'Bug reports'}
          </button>
        ))}
      </div>

      <form
        className="admin-toolbar"
        onSubmit={(e) => {
          e.preventDefault();
          loadList();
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
        <button type="submit" className="encore-focus-ring">
          Filter
        </button>
      </form>

      {err && <p className="admin-page__error">{err}</p>}
      {msg && (
        <p className="admin-shell__muted" role="status">
          {msg}
        </p>
      )}
      <p className="admin-shell__muted">{total} submissions</p>

      {detail ? (
        <section className="admin-contact-detail">
          <p>
            <button
              type="button"
              className="encore-focus-ring"
              onClick={() => {
                const next = new URLSearchParams(params);
                next.delete('id');
                setParams(next);
              }}
            >
              ← Back to list
            </button>
          </p>
          <dl className="admin-dl">
            <dt>Ticket</dt>
            <dd className="admin-mono">{String(detail.ticket_number)}</dd>
            <dt>Status</dt>
            <dd>{String(detail.status)}</dd>
            <dt>From</dt>
            <dd>
              {detail.name ? `${String(detail.name)} · ` : ''}
              {String(detail.email)}
            </dd>
            <dt>Subject</dt>
            <dd>{String(detail.subject)}</dd>
            <dt>Notify / confirm</dt>
            <dd>
              {String(detail.notify_status)} / {String(detail.confirm_status)}
            </dd>
            <dt>Created</dt>
            <dd>{String(detail.created_at).slice(0, 19)}</dd>
          </dl>
          <pre className="admin-pre">{String(detail.body)}</pre>
          <div className="admin-toolbar">
            {CONTACT_STATUSES.map((s) => (
              <button
                key={s}
                type="button"
                className="encore-focus-ring"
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
      ) : (
        <table className="admin-table">
          <thead>
            <tr>
              <th>Ticket</th>
              <th>Status</th>
              <th>Email</th>
              <th>Subject</th>
              <th>When</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={String(r.id)}>
                <td>
                  <Link
                    to={`/admin/contact?kind=${kind}&id=${String(r.id)}`}
                    onClick={(e) => {
                      e.preventDefault();
                      const next = new URLSearchParams(params);
                      next.set('id', String(r.id));
                      setParams(next);
                    }}
                  >
                    {String(r.ticket_number)}
                  </Link>
                </td>
                <td>{String(r.status)}</td>
                <td>{String(r.email)}</td>
                <td>{String(r.subject)}</td>
                <td>{String(r.created_at).slice(0, 16)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </AdminPage>
  );
}
