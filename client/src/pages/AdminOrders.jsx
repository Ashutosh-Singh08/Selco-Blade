import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  decideAdminOrder,
  getAdminOrder,
  getAdminOrders,
  resendAdminOrderNotification,
  resolveAdminOrderCancellation
} from '../lib/api';
import { formatINR } from '../lib/format';
import {
  formatOrderDate,
  manufacturingStatusLabel,
  orderPaymentLabel,
  orderStatusClass,
  orderStatusLabel,
  shippingStatusLabel
} from '../lib/order';

const paymentMethods = [
  ['UPI', 'UPI'],
  ['BANK_TRANSFER', 'Bank transfer / NEFT / RTGS'],
  ['CASH', 'Cash'],
  ['OTHER', 'Other']
];

function label(value) {
  return String(value || '—').replaceAll('_', ' ').toLowerCase().replace(/(^|\s)\S/g, (m) => m.toUpperCase());
}

export default function AdminOrders() {
  const { user } = useAuth();
  const [filters, setFilters] = useState({ q: '', status: 'ALL', paymentStatus: 'ALL', confirmation: 'ALL', paymentTerms: 'ALL', cancellation: 'ALL' });
  const [orders, setOrders] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [acting, setActing] = useState(false);
  const [decision, setDecision] = useState({ method: 'UPI', reference: '', paidAmount: '', dueDate: '', note: '' });

  const loadList = async (nextFilters = filters) => {
    setLoading(true);
    setError('');
    try {
      const payload = await getAdminOrders(nextFilters);
      setOrders(payload.data || []);
      if (selected) {
        const still = (payload.data || []).find((item) => item._id === selected._id);
        if (!still) setSelected(null);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadList(); }, []);

  const syncDecisionForm = (order) => {
    setDecision({
      method: order?.paymentTerms?.method && order.paymentTerms.method !== 'UNSPECIFIED' ? order.paymentTerms.method : 'UPI',
      reference: order?.paymentTerms?.reference || '',
      paidAmount: order?.totals?.grandTotal != null ? String(order.totals.grandTotal) : '',
      dueDate: order?.paymentTerms?.dueDate ? new Date(order.paymentTerms.dueDate).toISOString().slice(0, 10) : '',
      note: order?.sellerConfirmation?.note || ''
    });
  };

  const choose = async (order) => {
    setDetailLoading(true);
    setError('');
    setNotice('');
    try {
      const payload = await getAdminOrder(order.orderNumber);
      setSelected(payload.data);
      syncDecisionForm(payload.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setDetailLoading(false);
    }
  };

  const refreshSelected = async (orderNumber) => {
    const payload = await getAdminOrder(orderNumber);
    setSelected(payload.data);
    syncDecisionForm(payload.data);
    await loadList(filters);
  };

  const runDecision = async (action) => {
    if (!selected) return;
    setActing(true);
    setError('');
    setNotice('');
    try {
      const body = { action, note: decision.note };
      if (action === 'PAYMENT_RECEIVED') {
        body.method = decision.method;
        body.reference = decision.reference;
        body.paidAmount = decision.paidAmount === '' ? undefined : Number(decision.paidAmount);
      }
      if (action === 'PAY_LATER') body.dueDate = decision.dueDate || null;
      const payload = await decideAdminOrder(selected._id, body);
      setSelected(payload.data);
      syncDecisionForm(payload.data);
      const invoiceSuffix = payload.data?.invoice?.invoiceNumber ? ` Invoice ${payload.data.invoice.invoiceNumber} generated.` : '';
      setNotice(action === 'PAYMENT_RECEIVED'
        ? `Order confirmed and payment recorded.${invoiceSuffix}`
        : action === 'PAY_LATER'
          ? `Order confirmed on pay-later terms.${invoiceSuffix}`
          : 'Order rejected.');
      await loadList(filters);
    } catch (err) {
      setError(err.message);
    } finally {
      setActing(false);
    }
  };

  const runCancellation = async (resolution) => {
    if (!selected) return;
    setActing(true);
    setError('');
    setNotice('');
    try {
      const payload = await resolveAdminOrderCancellation(selected._id, resolution, decision.note);
      setSelected(payload.data);
      setNotice(resolution === 'APPROVE' ? 'Cancellation approved.' : 'Cancellation request rejected.');
      await loadList(filters);
    } catch (err) {
      setError(err.message);
    } finally {
      setActing(false);
    }
  };

  const resendNotification = async () => {
    if (!selected) return;
    setActing(true);
    setError('');
    setNotice('');
    try {
      await resendAdminOrderNotification(selected._id);
      await refreshSelected(selected.orderNumber);
      setNotice('Seller order notification sent again.');
    } catch (err) {
      setError(err.message);
    } finally {
      setActing(false);
    }
  };

  const submitFilters = (event) => { event.preventDefault(); loadList(filters); };
  const awaitingDecision = selected?.status === 'PENDING' && !['CONFIRMED','REJECTED'].includes(selected?.sellerConfirmation?.status);
  const outstandingPayLater = selected?.status === 'CONFIRMED' && selected?.paymentTerms?.mode === 'PAY_LATER' && selected?.paymentStatus !== 'PAID';
  const pendingCancellation = selected?.cancellation?.status === 'REQUESTED';

  const paymentSummary = useMemo(() => {
    if (!selected) return '';
    if (selected.paymentStatus === 'PAID') {
      const method = selected.paymentTerms?.method && selected.paymentTerms.method !== 'UNSPECIFIED' ? label(selected.paymentTerms.method) : 'Offline payment';
      return `${method}${selected.paymentTerms?.reference ? ` · ${selected.paymentTerms.reference}` : ''}`;
    }
    if (selected.paymentTerms?.mode === 'PAY_LATER') return selected.paymentTerms?.dueDate ? `Pay later · due ${formatOrderDate(selected.paymentTerms.dueDate)}` : 'Pay later · no due date recorded';
    return 'Waiting for Selco to confirm payment or pay-later terms.';
  }, [selected]);

  return <section className="admin-orders-page">
    <div className="shell admin-head">
      <div className="eyebrow">SELCO SALES OPERATIONS</div>
      <h1>Order Confirmation Desk</h1>
      <p>Every website order waits for a seller decision. Confirm payment, approve pay-later terms, or reject the order before production begins.</p>
    </div>

    <div className="shell admin-order-layout">
      <aside className="admin-order-list-panel">
        <form className="admin-order-filters" onSubmit={submitFilters}>
          <input placeholder="Order / customer / company" value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value })}/>
          <button className="ui-btn ui-btn-primary">Search</button>
          <select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
            <option value="ALL">All order statuses</option><option value="PENDING">Awaiting seller confirmation</option><option value="CONFIRMED">Confirmed</option><option value="CANCELLED">Cancelled</option><option value="COMPLETED">Completed</option>
          </select>
          <select value={filters.confirmation} onChange={(e) => setFilters({ ...filters, confirmation: e.target.value })}>
            <option value="ALL">All seller decisions</option><option value="PENDING">Awaiting decision</option><option value="CONFIRMED">Seller confirmed</option><option value="REJECTED">Seller rejected</option>
          </select>
          <select value={filters.paymentTerms} onChange={(e) => setFilters({ ...filters, paymentTerms: e.target.value })}>
            <option value="ALL">All payment terms</option><option value="UNDECIDED">Not decided</option><option value="PREPAID">Payment received</option><option value="PAY_LATER">Pay later</option>
          </select>
          <select value={filters.cancellation} onChange={(e) => setFilters({ ...filters, cancellation: e.target.value })}>
            <option value="ALL">All cancellation states</option><option value="REQUESTED">Cancellation requested</option><option value="APPROVED">Cancellation approved</option><option value="REJECTED">Cancellation rejected</option>
          </select>
        </form>

        {error && !selected && <div className="admin-list-state">{error}</div>}
        {loading ? <div className="admin-list-state">Loading orders…</div> : orders.length === 0 ? <div className="admin-list-state">No orders match these filters.</div> : <div className="admin-order-list">
          {orders.map((order) => <button key={order._id} className={selected?._id === order._id ? 'active' : ''} onClick={() => choose(order)}>
            <div><strong>{order.orderNumber}</strong><span className={orderStatusClass(order.status)}>{orderStatusLabel[order.status]}</span></div>
            <span>{order.customerSnapshot.companyName || order.customerSnapshot.name}</span>
            <small>{orderPaymentLabel(order)} · {formatINR(order.totals.grandTotal)}</small>
          </button>)}
        </div>}
      </aside>

      <main className="admin-order-detail">
        {detailLoading ? <div className="admin-empty-detail">Loading order…</div> : !selected ? <div className="admin-empty-detail">Select an order to review the customer, items and seller-confirmation state.</div> : <>
          {error && <div className="form-alert error">{error}</div>}
          {notice && <div className="form-alert success">{notice}</div>}

          <div className="admin-order-title">
            <div><div className="panel-kicker">ORDER</div><h2>{selected.orderNumber}</h2><p>Created {formatOrderDate(selected.createdAt)}</p></div>
            <div className="admin-current-price"><span>Total</span><strong>{formatINR(selected.totals.grandTotal)}</strong></div>
          </div>

          <section className="admin-detail-block">
            <div className="admin-state-grid">
              <div><span>Order</span><strong>{orderStatusLabel[selected.status]}</strong></div>
              <div><span>Payment</span><strong>{orderPaymentLabel(selected)}</strong></div>
              <div><span>Manufacturing</span><strong>{manufacturingStatusLabel[selected.manufacturingStatus]}</strong></div>
              <div><span>Shipping</span><strong>{shippingStatusLabel[selected.shippingStatus]}</strong></div>
            </div>
          </section>

          <section className="admin-detail-block">
            <div className="panel-kicker">CUSTOMER & CONTACT</div>
            <div className="admin-customer-grid">
              <div><span>Name</span><strong>{selected.customerSnapshot.name}</strong></div>
              <div><span>Phone</span><strong>{selected.customerSnapshot.phone || selected.shippingAddressSnapshot?.phone || '—'}</strong></div>
              <div><span>Email</span><strong>{selected.customerSnapshot.email}</strong></div>
              <div><span>Company</span><strong>{selected.customerSnapshot.companyName || '—'}</strong></div>
              <div><span>GSTIN</span><strong>{selected.customerSnapshot.gstin || '—'}</strong></div>
              <div><span>Ship to</span><strong>{[selected.shippingAddressSnapshot?.city, selected.shippingAddressSnapshot?.state].filter(Boolean).join(', ') || '—'}</strong></div>
            </div>
          </section>

          {(selected.status === 'CONFIRMED' && (selected.paymentStatus === 'PAID' || selected.paymentTerms?.mode === 'PAY_LATER')) && <section className="admin-detail-block">
            <div className="panel-kicker">INVOICE</div>
            {selected.invoice ? <>
              <div className="admin-state-grid compact-state-grid">
                <div><span>Invoice</span><strong>{selected.invoice.invoiceNumber}</strong></div>
                <div><span>Status</span><strong>{label(selected.invoice.status)}</strong></div>
                <div><span>Type</span><strong>{selected.invoice.documentType === 'TAX_INVOICE' ? 'Tax Invoice' : 'Proforma Invoice'}</strong></div>
                <div><span>Amount</span><strong>{formatINR(selected.invoice.totals?.grandTotal || selected.totals?.grandTotal || 0)}</strong></div>
              </div>
              <p className="admin-action-help">The finalized invoice was generated automatically from this order snapshot. Accounts/Super Admin can open it from the Billing & Invoice Desk.</p>
              {user?.role === 'SUPER_ADMIN' && <div className="admin-action-row"><Link className="ui-btn ui-btn-secondary" to="/admin/invoices">Open invoice desk</Link></div>}
            </> : <div className="form-alert error">This order is invoice-eligible, but no invoice record is currently attached. Check the server log for an automatic invoice-generation error.</div>}
          </section>}

          <section className="admin-detail-block">
            <div className="panel-kicker">ITEMS</div>
            {(selected.items || []).map((item) => <div className="admin-order-item" key={item._id}><div><strong>{item.productSnapshot.name}</strong><span>{item.quantity} × {formatINR(item.unitPrice)}</span></div><b>{formatINR(item.lineSubtotal)}</b></div>)}
          </section>

          <section className="admin-detail-block admin-actions-block">
            <div className="panel-kicker">SELLER CONFIRMATION</div>
            <h3>{selected.sellerConfirmation?.status === 'CONFIRMED' ? 'Order confirmed' : selected.sellerConfirmation?.status === 'REJECTED' ? 'Order rejected' : 'Decision required'}</h3>
            <p>{paymentSummary}</p>
            {selected.manualVerification?.required && <div className="manual-verification-warning"><strong>Large-order review flag</strong><p>{(selected.manualVerification.reasons || []).join(' · ') || 'This order crossed a configured quantity/value threshold.'}</p></div>}

            {(awaitingDecision || outstandingPayLater) && <>
              <label className="ui-field-full">Internal seller note<textarea className="admin-note-box" value={decision.note} onChange={(e) => setDecision({ ...decision, note: e.target.value })} placeholder="Customer contacted, agreed terms, special instruction…"/></label>

              {(awaitingDecision || outstandingPayLater) && <div className="ui-form-grid two manual-payment-fields">
                <label>Payment method<select value={decision.method} onChange={(e) => setDecision({ ...decision, method: e.target.value })}>{paymentMethods.map(([value, text]) => <option value={value} key={value}>{text}</option>)}</select></label>
                <label>Payment reference / UTR <span className="optional">optional</span><input value={decision.reference} onChange={(e) => setDecision({ ...decision, reference: e.target.value })} placeholder="UPI ref / UTR / receipt"/></label>
                <label>Amount received<input type="number" min="0" step="0.01" value={decision.paidAmount} onChange={(e) => setDecision({ ...decision, paidAmount: e.target.value })}/></label>
                {awaitingDecision && <label>Pay-later due date <span className="optional">optional</span><input type="date" value={decision.dueDate} onChange={(e) => setDecision({ ...decision, dueDate: e.target.value })}/></label>}
              </div>}

              <div className="admin-action-row seller-decision-actions">
                <button disabled={acting} className="ui-btn ui-btn-primary" onClick={() => runDecision('PAYMENT_RECEIVED')}>{outstandingPayLater ? 'Mark payment received' : 'Confirm — payment received'}</button>
                {awaitingDecision && <button disabled={acting} className="ui-btn ui-btn-secondary" onClick={() => runDecision('PAY_LATER')}>Confirm — pay later</button>}
                {awaitingDecision && <button disabled={acting} className="ui-btn ui-btn-secondary danger-action" onClick={() => runDecision('REJECT')}>Reject order</button>}
              </div>
              {awaitingDecision && <p className="admin-action-help">Payment fields are used only when you choose <strong>payment received</strong>. The due date is used only when you choose <strong>pay later</strong>.</p>}
            </>}

            {!awaitingDecision && !outstandingPayLater && <div className="admin-state-grid compact-state-grid">
              <div><span>Decision</span><strong>{label(selected.sellerConfirmation?.decision)}</strong></div>
              <div><span>Terms</span><strong>{label(selected.paymentTerms?.mode)}</strong></div>
              <div><span>Method</span><strong>{label(selected.paymentTerms?.method)}</strong></div>
              <div><span>Reference</span><strong>{selected.paymentTerms?.reference || '—'}</strong></div>
            </div>}
          </section>

          <section className="admin-detail-block">
            <div className="panel-kicker">SELLER EMAIL NOTIFICATION</div>
            <div className="admin-state-grid compact-state-grid">
              <div><span>Status</span><strong>{label(selected.sellerNotification?.status)}</strong></div>
              <div><span>Recipient</span><strong>{selected.sellerNotification?.recipients?.join(', ') || 'Not configured'}</strong></div>
              <div><span>Sent</span><strong>{selected.sellerNotification?.sentAt ? formatOrderDate(selected.sellerNotification.sentAt) : '—'}</strong></div>
              <div><span>Provider</span><strong>{selected.sellerNotification?.provider || '—'}</strong></div>
            </div>
            {selected.sellerNotification?.error && <div className="form-alert error">{selected.sellerNotification.error}</div>}
            <button type="button" className="ui-btn ui-btn-secondary" disabled={acting || !selected.sellerNotification?.recipients?.length} onClick={resendNotification}>Resend order email</button>
          </section>

          {selected.cancellation?.status !== 'NONE' && <section className="admin-detail-block admin-actions-block">
            <div className="panel-kicker">CANCELLATION</div>
            <h3>{label(selected.cancellation.status)}</h3>
            <p>{selected.cancellation.reason || 'No reason provided.'}</p>
            {pendingCancellation && <>
              <textarea className="admin-note-box" value={decision.note} onChange={(e) => setDecision({ ...decision, note: e.target.value })} placeholder="Cancellation resolution note…"/>
              <div className="admin-action-row"><button disabled={acting} className="ui-btn ui-btn-primary" onClick={() => runCancellation('APPROVE')}>Approve cancellation</button><button disabled={acting} className="ui-btn ui-btn-secondary" onClick={() => runCancellation('REJECT')}>Reject cancellation</button></div>
            </>}
            {selected.cancellation.refundRequired && <div className="manual-verification-warning"><strong>Offline refund follow-up required</strong><p>Payment was already recorded. Accounts should return the money using the agreed offline method and record the outcome in the order/audit notes.</p></div>}
          </section>}

          <section className="admin-detail-block">
            <div className="panel-kicker">TAX & SHIPPING SNAPSHOT</div>
            <div className="admin-state-grid"><div><span>Subtotal</span><strong>{formatINR(selected.totals.subtotal)}</strong></div><div><span>Shipping</span><strong>{selected.totals.shippingCharge === 0 ? 'Free' : formatINR(selected.totals.shippingCharge)}</strong></div><div><span>GST</span><strong>{formatINR(selected.totals.taxTotal)}</strong></div><div><span>Structure</span><strong>{selected.taxSnapshot.structure === 'CGST_SGST' ? 'CGST + SGST' : 'IGST'}</strong></div></div>
          </section>
        </>}
      </main>
    </div>
  </section>;
}
