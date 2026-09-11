import { useEffect, useMemo, useState } from 'react';
import {
  declineAdminQuote,
  getAdminQuotes,
  reviewAdminQuote,
  sendAdminQuote,
} from '../lib/api';
import { formatINR } from '../lib/format';
import { formatQuoteDate, formatQuoteValue, quoteRequestTypeLabel, quoteStatusClass, quoteStatusLabel } from '../lib/quote';

const tomorrowPlus = (days = 7) => {
  const date = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
};

export default function AdminQuotes() {
  const [quotes, setQuotes] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('ALL');
  const [requestType, setRequestType] = useState('ALL');
  const [q, setQ] = useState('');
  const [actionError, setActionError] = useState('');
  const [working, setWorking] = useState(false);
  const [sendForm, setSendForm] = useState({ amount: '', currency: 'INR', validUntil: tomorrowPlus(7), pricingNotes: '', adminNotes: '' });

  const load = async () => {
    setLoading(true); setError('');
    try {
      const payload = await getAdminQuotes({ status, requestType, q });
      setQuotes(payload.data || []);
      setSelectedId((current) => current && payload.data?.some((item) => item._id === current) ? current : payload.data?.[0]?._id || '');
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [status, requestType]);

  const selected = useMemo(() => quotes.find((quote) => quote._id === selectedId) || null, [quotes, selectedId]);

  useEffect(() => {
    if (!selected) return;
    setSendForm({
      amount: selected.commercial?.amount ?? '',
      currency: selected.commercial?.currency || 'INR',
      validUntil: selected.validUntil ? new Date(new Date(selected.validUntil).getTime() - new Date(selected.validUntil).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : tomorrowPlus(7),
      pricingNotes: selected.commercial?.pricingNotes || '',
      adminNotes: selected.adminNotes || ''
    });
  }, [selectedId]);

  const replaceQuote = (updated) => setQuotes((items) => items.map((item) => item._id === updated._id ? updated : item));
  const run = async (fn) => {
    setWorking(true); setActionError('');
    try { const payload = await fn(); replaceQuote(payload.data); }
    catch (err) { setActionError(err.message); }
    finally { setWorking(false); }
  };

  const item = selected?.items?.[0];

  return <section className="admin-quotes-page">
    <div className="shell admin-head"><div><span className="eyebrow">SALES / QUOTE DESK</span><h1>Quotation management</h1><p>Review custom requirements and bulk-price requests, then send a time-limited commercial quote.</p></div></div>
    <div className="shell admin-quote-layout">
      <aside className="admin-quote-list-panel">
        <div className="admin-filter-grid"><input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && load()} placeholder="Search quote, customer, company" /><button onClick={load}>Search</button><select value={status} onChange={(e) => setStatus(e.target.value)}><option value="ALL">All statuses</option>{Object.entries(quoteStatusLabel).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select><select value={requestType} onChange={(e) => setRequestType(e.target.value)}><option value="ALL">All request types</option><option value="CUSTOM_CONFIGURATION">Custom configuration</option><option value="BULK_PRICE">Bulk pricing</option></select></div>
        {error && <div className="form-alert error">{error}</div>}
        {loading ? <p className="admin-list-state">Loading quote desk…</p> : quotes.length === 0 ? <p className="admin-list-state">No quotations match these filters.</p> : <div className="admin-quote-list">{quotes.map((quote) => <button key={quote._id} className={selectedId === quote._id ? 'active' : ''} onClick={() => setSelectedId(quote._id)}><div><strong>{quote.quoteNumber}</strong><span>{quote.contactSnapshot?.companyName || quote.contactSnapshot?.name}</span></div><div><span className={quoteStatusClass(quote.status)}>{quoteStatusLabel[quote.status]}</span><small>{formatQuoteDate(quote.createdAt)}</small></div></button>)}</div>}
      </aside>

      <main className="admin-quote-detail">
        {!selected ? <div className="admin-empty-detail">Select a quotation to review it.</div> : <>
          <div className="admin-quote-title"><div><span className={quoteStatusClass(selected.status)}>{quoteStatusLabel[selected.status]}</span><h2>{selected.quoteNumber}</h2><p>{quoteRequestTypeLabel(selected.requestType)} · {formatQuoteDate(selected.createdAt)}</p></div>{selected.commercial?.amount != null && <div className="admin-current-price"><span>Current quote</span><strong>{selected.commercial.currency === 'INR' ? formatINR(selected.commercial.amount) : `${selected.commercial.currency} ${selected.commercial.amount}`}</strong></div>}</div>
          {actionError && <div className="form-alert error">{actionError}</div>}

          <section className="admin-detail-block"><div className="panel-kicker">CUSTOMER</div><div className="admin-customer-grid"><div><span>Name</span><strong>{selected.contactSnapshot?.name}</strong></div><div><span>Email</span><strong>{selected.contactSnapshot?.email}</strong></div><div><span>Phone</span><strong>{selected.contactSnapshot?.phone}</strong></div><div><span>Company</span><strong>{selected.contactSnapshot?.companyName || '—'}</strong></div></div></section>

          <section className="admin-detail-block"><div className="panel-kicker">REQUIREMENT</div><h3>{item?.productSnapshot?.name || item?.categorySnapshot?.name}</h3><div className="admin-customer-grid"><div><span>Category</span><strong>{item?.categorySnapshot?.name}</strong></div><div><span>Quantity</span><strong>{item?.quantity}</strong></div><div><span>Machine</span><strong>{item?.machineDetails || '—'}</strong></div><div><span>Application</span><strong>{item?.application || '—'}</strong></div></div>{item?.specifications?.length > 0 && <div className="quote-spec-table admin-spec-table">{item.specifications.map((spec) => <div key={spec.definitionId || spec.key}><span>{spec.name}</span><strong>{formatQuoteValue(spec)}</strong></div>)}</div>}{item?.additionalRequirements && <div className="admin-requirement-note"><span>Additional requirements</span><p>{item.additionalRequirements}</p></div>}</section>

          {!['CUSTOMER_ACCEPTED', 'DECLINED', 'EXPIRED', 'CANCELLED'].includes(selected.status) && <section className="admin-detail-block admin-actions-block"><div className="panel-kicker">SALES ACTIONS</div>{selected.status === 'QUOTE_REQUESTED' && <button className="primary-action" disabled={working} onClick={() => run(() => reviewAdminQuote(selected._id))}>Mark under review</button>}{['UNDER_REVIEW', 'QUOTE_SENT'].includes(selected.status) && <form className="admin-send-form" onSubmit={(e) => { e.preventDefault(); run(() => sendAdminQuote(selected._id, { ...sendForm, validUntil: new Date(sendForm.validUntil).toISOString() })); }}><div className="form-grid two"><label>Quoted amount<input required type="number" min="0.01" step="0.01" value={sendForm.amount} onChange={(e) => setSendForm((f) => ({ ...f, amount: e.target.value }))} /></label><label>Currency<select value={sendForm.currency} onChange={(e) => setSendForm((f) => ({ ...f, currency: e.target.value }))}><option value="INR">INR</option><option value="USD">USD</option><option value="EUR">EUR</option></select></label></div><label>Valid until<input required type="datetime-local" value={sendForm.validUntil} onChange={(e) => setSendForm((f) => ({ ...f, validUntil: e.target.value }))} /></label><label>Customer-facing pricing note<textarea rows="3" value={sendForm.pricingNotes} onChange={(e) => setSendForm((f) => ({ ...f, pricingNotes: e.target.value }))} placeholder="Commercial terms or clarification visible to customer" /></label><label>Internal sales note<textarea rows="3" value={sendForm.adminNotes} onChange={(e) => setSendForm((f) => ({ ...f, adminNotes: e.target.value }))} placeholder="Visible only to Selco staff" /></label><button className="primary-action" disabled={working}>{working ? 'Saving…' : selected.status === 'QUOTE_SENT' ? 'Update & resend quote' : 'Send quotation'}</button><button type="button" className="secondary-action danger-action" disabled={working} onClick={() => { const reason = window.prompt('Reason for declining this request?') || ''; if (reason) run(() => declineAdminQuote(selected._id, reason)); }}>Decline request</button></form>}</section>}

          {['CUSTOMER_ACCEPTED', 'DECLINED', 'EXPIRED', 'CANCELLED'].includes(selected.status) && <section className="admin-detail-block locked-admin-note"><strong>This quote is locked.</strong><p>Accepted, expired, cancelled and declined quotation records remain historical snapshots and cannot be silently rewritten.</p></section>}

          <section className="admin-detail-block"><div className="panel-kicker">STATUS HISTORY</div><div className="quote-timeline">{(selected.statusHistory || []).slice().reverse().map((entry, index) => <div key={`${entry.at}-${index}`}><i /><div><strong>{quoteStatusLabel[entry.to] || entry.to}</strong><span>{formatQuoteDate(entry.at)} · {entry.byRole}</span>{entry.note && <p>{entry.note}</p>}</div></div>)}</div></section>
        </>}
      </main>
    </div>
  </section>;
}
