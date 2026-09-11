import { useEffect, useState } from 'react';
import { createAdminOrderRefund, getAdminPaymentOrder, getAdminPayments, reconcileAdminOrderPayment, reconcileAdminRefund, retryAdminRefund } from '../lib/api';
import { formatINR } from '../lib/format';
import { formatOrderDate, paymentStatusLabel } from '../lib/order';

export default function AdminPayments() {
  const [filters, setFilters] = useState({ q: '', paymentStatus: 'ALL' });
  const [orders, setOrders] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(false);
  const [error, setError] = useState('');
  const [refund, setRefund] = useState({ paymentId: '', amount: '', reason: '' });

  const loadList = async (next = filters) => {
    setLoading(true); setError('');
    try { const payload = await getAdminPayments(next); setOrders(payload.data || []); }
    catch (err) { setError(err.message); }
    finally { setLoading(false); }
  };
  useEffect(() => { loadList(); }, []);

  const choose = async (order) => {
    setActing(true); setError('');
    try {
      const payload = await getAdminPaymentOrder(order.orderNumber);
      setSelected(payload.data);
      const primary = payload.data.payments?.find((item) => !item.isDuplicateForOrder && item.status !== 'REFUNDED') || payload.data.payments?.[0];
      setRefund({ paymentId: primary?._id || '', amount: '', reason: '' });
    } catch (err) { setError(err.message); }
    finally { setActing(false); }
  };

  const refreshSelected = async () => {
    if (!selected) return;
    const payload = await getAdminPaymentOrder(selected.order.orderNumber);
    setSelected(payload.data);
    await loadList(filters);
  };

  const reconcile = async () => {
    setActing(true); setError('');
    try { const payload = await reconcileAdminOrderPayment(selected.order.orderNumber); setSelected(payload.data); await loadList(filters); }
    catch (err) { setError(err.message); }
    finally { setActing(false); }
  };

  const issueRefund = async (event) => {
    event.preventDefault(); setActing(true); setError('');
    try {
      const body = { paymentId: refund.paymentId, reason: refund.reason, ...(refund.amount ? { amount: Number(refund.amount) } : {}) };
      const payload = await createAdminOrderRefund(selected.order.orderNumber, body);
      setSelected(payload.data); setRefund((value) => ({ ...value, amount: '', reason: '' })); await loadList(filters);
    } catch (err) { setError(err.message); }
    finally { setActing(false); }
  };

  const handleRefundAction = async (item, mode) => {
    setActing(true); setError('');
    try { const payload = mode === 'retry' ? await retryAdminRefund(item._id) : await reconcileAdminRefund(item._id); setSelected(payload.data); await loadList(filters); }
    catch (err) { setError(err.message); }
    finally { setActing(false); }
  };

  const submitFilters = (event) => { event.preventDefault(); loadList(filters); };
  const refundablePayments = selected?.payments?.filter((item) => ['CAPTURED', 'PARTIALLY_REFUNDED'].includes(item.status)) || [];

  return <section className="admin-payments-page">
    <div className="shell admin-head"><div className="eyebrow">SELCO ACCOUNTS</div><h1>Payment Desk</h1><p>Captured payments, attempts, duplicate-charge review, refunds and server-side Razorpay reconciliation.</p></div>
    <div className="shell admin-payment-layout">
      <aside className="admin-order-list-panel">
        <form className="admin-order-filters" onSubmit={submitFilters}><input placeholder="Order / customer / company" value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value })}/><button className="ui-btn ui-btn-primary">Search</button><select value={filters.paymentStatus} onChange={(e) => setFilters({ ...filters, paymentStatus: e.target.value })}><option value="ALL">All payment states</option><option value="PENDING">Pending</option><option value="PROCESSING">Processing</option><option value="PAID">Paid</option><option value="FAILED">Failed</option><option value="PARTIALLY_REFUNDED">Partially refunded</option><option value="REFUNDED">Refunded</option></select></form>
        {loading ? <div className="admin-list-state">Loading payment orders…</div> : orders.length === 0 ? <div className="admin-list-state">No orders found.</div> : <div className="admin-order-list">{orders.map((order) => <button key={order._id} className={selected?.order?._id === order._id ? 'active' : ''} onClick={() => choose(order)}><div><strong>{order.orderNumber}</strong><span>{paymentStatusLabel[order.paymentStatus] || order.paymentStatus}</span></div><span>{order.customerSnapshot.companyName || order.customerSnapshot.name}</span><small>{formatINR(order.totals.grandTotal)} · {order.paymentActivity.attemptCount} attempt(s){order.paymentActivity.reviewCount ? ` · ${order.paymentActivity.reviewCount} review` : ''}</small></button>)}</div>}
      </aside>

      <main className="admin-payment-detail">
        {!selected ? <div className="admin-empty-detail">Select an order to inspect its Razorpay ledger.</div> : <>
          {error && <div className="form-alert error">{error}</div>}
          <div className="admin-order-title"><div><div className="panel-kicker">PAYMENT ORDER</div><h2>{selected.order.orderNumber}</h2><p>{selected.order.customerSnapshot.email} · {formatOrderDate(selected.order.createdAt)}</p></div><div className="admin-current-price"><span>Order total</span><strong>{formatINR(selected.order.totals.grandTotal)}</strong></div></div>

          <section className="admin-detail-block"><div className="admin-state-grid"><div><span>Payment</span><strong>{paymentStatusLabel[selected.order.paymentStatus] || selected.order.paymentStatus}</strong></div><div><span>Attempts</span><strong>{selected.attempts.length}</strong></div><div><span>Captured records</span><strong>{selected.payments.length}</strong></div><div><span>Refunds</span><strong>{selected.refunds.length}</strong></div></div><button className="secondary-action" disabled={acting} onClick={reconcile}>{acting ? 'Reconciling…' : 'Reconcile with Razorpay'}</button></section>

          <section className="admin-detail-block"><div className="panel-kicker">PAYMENT ATTEMPTS</div>{selected.attempts.length === 0 ? <p>No attempts yet.</p> : <div className="payment-ledger-list">{selected.attempts.map((item) => <div key={item._id}><div><strong>Attempt {item.attemptNumber}</strong><span>{item.razorpayOrderId}</span>{item.razorpayPaymentId && <small>{item.razorpayPaymentId}</small>}</div><div><b>{item.status}</b><span>{formatINR(item.amount)}</span></div>{item.errorDescription && <p>{item.errorDescription}</p>}</div>)}</div>}</section>

          <section className="admin-detail-block"><div className="panel-kicker">CAPTURED PAYMENTS</div>{selected.payments.length === 0 ? <p>No captured payment records.</p> : <div className="payment-ledger-list">{selected.payments.map((item) => <div key={item._id} className={item.requiresReview ? 'review' : ''}><div><strong>{item.razorpayPaymentId}</strong><span>{item.method || 'Payment method unavailable'}</span>{item.reviewReason && <small>{item.reviewReason}</small>}</div><div><b>{item.status}</b><span>{formatINR(item.amount)}{item.amountRefunded ? ` · ${formatINR(item.amountRefunded)} refunded` : ''}</span></div></div>)}</div>}</section>

          <section className="admin-detail-block"><div className="panel-kicker">REFUNDS</div>{selected.refunds.length === 0 ? <p>No refund records.</p> : <div className="refund-ledger-list">{selected.refunds.map((item) => <div key={item._id}><div><strong>{formatINR(item.amount)}</strong><span>{item.reason}</span><small>{item.razorpayRefundId || 'Provider id pending'}</small></div><div><b>{item.status}</b>{item.status !== 'COMPLETED' && item.razorpayRefundId && <button onClick={() => handleRefundAction(item, 'reconcile')} disabled={acting}>Reconcile</button>}{item.providerReceipt && ['FAILED','PROCESSING'].includes(item.status) && <button onClick={() => handleRefundAction(item, 'retry')} disabled={acting}>Retry same idempotency key</button>}</div></div>)}</div>}</section>

          {refundablePayments.length > 0 && <section className="admin-detail-block refund-action-block"><div className="panel-kicker">ISSUE REFUND</div><p>Refunds are sent back to the original Razorpay payment source. Leave amount blank for the remaining refundable balance.</p><form className="refund-form" onSubmit={issueRefund}><label>Payment<select required value={refund.paymentId} onChange={(e) => setRefund({ ...refund, paymentId: e.target.value })}>{refundablePayments.map((item) => <option key={item._id} value={item._id}>{item.razorpayPaymentId} · {formatINR(item.amount - item.amountRefunded)} remaining{item.isDuplicateForOrder ? ' · duplicate/review' : ''}</option>)}</select></label><label>Refund amount (INR) <span className="optional">blank = remaining balance</span><input type="number" min="0.01" step="0.01" value={refund.amount} onChange={(e) => setRefund({ ...refund, amount: e.target.value })}/></label><label>Reason<textarea required minLength="3" value={refund.reason} onChange={(e) => setRefund({ ...refund, reason: e.target.value })}/></label><button className="primary-action" disabled={acting}>{acting ? 'Submitting…' : 'Issue Razorpay refund'}</button></form></section>}
        </>}
      </main>
    </div>
  </section>;
}
