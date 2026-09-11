import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { acceptMyQuote, cancelMyQuote, declineMyQuote, getMyQuote } from '../lib/api';
import { formatINR } from '../lib/format';
import { formatQuoteDate, formatQuoteValue, quoteRequestTypeLabel, quoteStatusClass, quoteStatusLabel } from '../lib/quote';

export default function QuoteDetail() {
  const { identifier } = useParams();
  const [quote, setQuote] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [acting, setActing] = useState(false);

  const load = async () => {
    setLoading(true); setError('');
    try {
      const payload = await getMyQuote(identifier);
      setQuote(payload.data);
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [identifier]);

  const run = async (action, confirmation) => {
    if (confirmation && !window.confirm(confirmation)) return;
    setActing(true); setActionError('');
    try {
      const payload = await action(identifier);
      setQuote(payload.data);
    } catch (err) { setActionError(err.message); }
    finally { setActing(false); }
  };

  if (loading) return <section className="section"><div className="shell"><div className="quote-detail-loading">Loading quotation…</div></div></section>;
  if (error || !quote) return <section className="section"><div className="shell"><div className="form-alert error">{error || 'Quotation not found.'}</div><Link to="/account?tab=quotes">Back to my quotations</Link></div></section>;

  const item = quote.items?.[0];
  const canAccept = quote.status === 'QUOTE_SENT';
  const canCancel = ['QUOTE_REQUESTED', 'UNDER_REVIEW'].includes(quote.status);
  const canDecline = quote.status === 'QUOTE_SENT';

  return <section className="quote-detail-page">
    <div className="shell quote-detail-head">
      <div><Link className="back-link" to="/account?tab=quotes">← My quotations</Link><div className="eyebrow">QUOTATION</div><h1>{quote.quoteNumber}</h1><div className="quote-meta-line"><span className={quoteStatusClass(quote.status)}>{quoteStatusLabel[quote.status] || quote.status}</span><span>{quoteRequestTypeLabel(quote.requestType)}</span><span>Requested {formatQuoteDate(quote.createdAt)}</span></div></div>
      {quote.commercial?.amount != null && <div className="quote-price-card"><span>Quoted amount</span><strong>{quote.commercial.currency === 'INR' ? formatINR(quote.commercial.amount) : `${quote.commercial.currency} ${quote.commercial.amount}`}</strong><small>Valid until {formatQuoteDate(quote.validUntil)}</small></div>}
    </div>

    <div className="shell quote-detail-grid">
      <main>
        <section className="quote-detail-card"><div className="panel-kicker">REQUIREMENT</div><h2>{item?.productSnapshot?.name || item?.categorySnapshot?.name || 'Custom requirement'}</h2><div className="quote-facts"><div><span>Category</span><strong>{item?.categorySnapshot?.name || '—'}</strong></div><div><span>Quantity</span><strong>{item?.quantity ?? '—'}</strong></div><div><span>Request type</span><strong>{quoteRequestTypeLabel(quote.requestType)}</strong></div></div>{item?.specifications?.length > 0 && <div className="quote-spec-table">{item.specifications.map((spec) => <div key={spec.definitionId || spec.key}><span>{spec.name}</span><strong>{formatQuoteValue(spec)}</strong></div>)}</div>}</section>

        <section className="quote-detail-card"><div className="panel-kicker">APPLICATION CONTEXT</div><div className="quote-context-grid"><div><span>Machine / model</span><p>{item?.machineDetails || 'Not provided'}</p></div><div><span>Application</span><p>{item?.application || 'Not provided'}</p></div><div className="full"><span>Additional requirements</span><p>{item?.additionalRequirements || 'None provided'}</p></div></div></section>

        {quote.commercial?.pricingNotes && <section className="quote-detail-card commercial-note"><div className="panel-kicker">SELCO COMMERCIAL NOTE</div><p>{quote.commercial.pricingNotes}</p></section>}
      </main>

      <aside>
        <section className="quote-detail-card"><div className="panel-kicker">STATUS HISTORY</div><div className="quote-timeline">{(quote.statusHistory || []).slice().reverse().map((entry, index) => <div key={`${entry.at}-${index}`}><i /><div><strong>{quoteStatusLabel[entry.to] || entry.to}</strong><span>{formatQuoteDate(entry.at)}</span>{entry.note && <p>{entry.note}</p>}</div></div>)}</div></section>

        {(canAccept || canDecline || canCancel) && <section className="quote-detail-card quote-actions-card"><div className="panel-kicker">YOUR ACTION</div>{actionError && <div className="form-alert error">{actionError}</div>}{canAccept && <><p>Accepting locks this commercial quotation. Later changes require a new quotation request.</p><button className="primary-action full" disabled={acting} onClick={() => run(acceptMyQuote, 'Accept this quotation? The accepted quote will be locked.')}>{acting ? 'Working…' : 'Accept quotation'}</button><button className="secondary-action full" disabled={acting} onClick={() => run(declineMyQuote, 'Decline this quotation?')}>Decline</button></>}{canCancel && <><p>You can cancel this request before Selco sends a commercial quotation.</p><button className="secondary-action full danger-action" disabled={acting} onClick={() => run(cancelMyQuote, 'Cancel this quotation request?')}>Cancel request</button></>}</section>}

        {quote.status === 'CUSTOMER_ACCEPTED' && <section className="quote-detail-card accepted-note"><strong>Quotation accepted and locked.</strong><p>Accepted custom quotations remain locked to preserve the agreed commercial terms. Selco will continue the order and payment process according to the accepted quotation.</p></section>}
      </aside>
    </div>
  </section>;
}
