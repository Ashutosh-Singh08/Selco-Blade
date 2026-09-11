import { useEffect, useMemo, useState } from 'react';
import { getOrderPaymentSummary, reconcileOrderPayment, startOrderPayment, verifyOrderPayment } from '../lib/api';
import { formatINR } from '../lib/format';
import { loadRazorpayCheckout } from '../lib/razorpay';

function attemptLabel(status) {
  return ({ CREATED: 'Checkout opened', PROCESSING: 'Processing', AUTHORIZED: 'Authorised', CAPTURED: 'Captured', FAILED: 'Failed' })[status] || status;
}

export default function PaymentPanel({ order, onOrderRefresh }) {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const identifier = order.orderNumber;
  const load = async () => {
    setLoading(true); setError('');
    try { const payload = await getOrderPaymentSummary(identifier); setSummary(payload.data); }
    catch (err) { setError(err.message); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [identifier]);

  const latestAttempt = summary?.attempts?.[0];
  const canPay = ['PENDING', 'FAILED'].includes(order.paymentStatus) && order.status !== 'CANCELLED';
  const isProcessing = order.paymentStatus === 'PROCESSING';
  const captured = summary?.payments?.filter((item) => !item.isDuplicateForOrder) || [];
  const reviewPayments = summary?.payments?.filter((item) => item.requiresReview) || [];
  const totalCaptured = useMemo(() => captured.reduce((sum, item) => sum + Number(item.amount || 0), 0), [captured]);

  const reconcile = async ({ quiet = false } = {}) => {
    setActing(true); if (!quiet) { setError(''); setMessage(''); }
    try {
      const payload = await reconcileOrderPayment(identifier);
      setSummary(payload.data);
      if (!quiet) setMessage('Payment status reconciled with Razorpay.');
      await onOrderRefresh?.();
    } catch (err) { if (!quiet) setError(err.message); }
    finally { setActing(false); }
  };

  const pay = async () => {
    setActing(true); setError(''); setMessage('');
    try {
      const Razorpay = await loadRazorpayCheckout();
      const requestKey = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`;
      const payload = await startOrderPayment(identifier, requestKey);
      const checkout = payload.data.checkout;
      setSummary((current) => current || { attempts: [], payments: [], refunds: [] });

      const instance = new Razorpay({
        key: checkout.keyId,
        amount: checkout.amount,
        currency: checkout.currency,
        name: checkout.name,
        description: checkout.description,
        order_id: checkout.orderId,
        prefill: checkout.prefill,
        handler: async (response) => {
          setActing(true); setError('');
          try {
            const verified = await verifyOrderPayment(identifier, response);
            setSummary(verified.data);
            setMessage(verified.data.order.paymentStatus === 'PAID' ? 'Payment confirmed by Selco server.' : 'Payment received. Capture confirmation is still processing.');
            await onOrderRefresh?.();
          } catch (err) { setError(err.message); }
          finally { setActing(false); }
        },
        modal: {
          ondismiss: () => {
            setMessage('Payment window closed. No order state is trusted from the browser; you can reconcile or retry.');
            reconcile({ quiet: true });
          }
        },
        theme: { color: '#0b5fa0' }
      });

      instance.on('payment.failed', (response) => {
        const description = response?.error?.description || 'The payment attempt failed.';
        setError(description);
        setTimeout(() => reconcile({ quiet: true }), 800);
      });
      instance.open();
    } catch (err) { setError(err.message); }
    finally { setActing(false); }
  };

  if (loading) return <section className="order-detail-card payment-live-card"><div className="panel-kicker">PAYMENT</div><p>Loading payment state…</p></section>;

  return <section className="order-detail-card payment-live-card">
    <div className="panel-kicker">RAZORPAY PAYMENT</div>
    {error && <div className="form-alert error">{error}</div>}
    {message && <div className="form-alert success">{message}</div>}

    <div className="payment-status-line"><div><span>Current state</span><strong>{order.paymentStatus.replaceAll('_', ' ')}</strong></div><div><span>Order total</span><strong>{formatINR(order.totals.grandTotal)}</strong></div></div>

    {canPay ? <>
      <p>Payment is completed in Razorpay Checkout, but Selco marks the order paid only after server-side signature/API verification or a valid webhook.</p>
      <button className="primary-action full payment-pay-button" disabled={acting} onClick={pay}>{acting ? 'Please wait…' : order.paymentStatus === 'FAILED' ? 'Retry payment' : 'Pay securely with Razorpay'}</button>
      {(summary?.attempts?.length > 0) && <button className="secondary-action full" disabled={acting} onClick={() => reconcile()}>{acting ? 'Checking…' : 'Check payment status'}</button>}
    </> : isProcessing ? <>
      <div className="payment-confirmed muted"><strong>Payment is processing</strong><span>Do not start another charge while capture confirmation is pending.</span></div>
      <button className="secondary-action full" disabled={acting} onClick={() => reconcile()}>{acting ? 'Checking…' : 'Check payment status'}</button>
    </> : <>
      {order.paymentStatus === 'PAID' && <div className="payment-confirmed"><strong>Payment confirmed</strong><span>{totalCaptured ? `${formatINR(totalCaptured)} captured` : 'Captured by Razorpay'}</span></div>}
      {order.paymentStatus === 'REFUNDED' && <div className="payment-confirmed muted"><strong>Payment refunded</strong><span>Refund state is tracked separately below.</span></div>}
      {order.paymentStatus === 'PARTIALLY_REFUNDED' && <div className="payment-confirmed muted"><strong>Partially refunded</strong><span>See refund history below.</span></div>}
    </>}

    {latestAttempt && <div className="latest-payment-attempt"><span>Latest attempt</span><strong>{attemptLabel(latestAttempt.status)}</strong>{latestAttempt.errorDescription && <small>{latestAttempt.errorDescription}</small>}</div>}

    {reviewPayments.length > 0 && <div className="payment-review-alert"><strong>Accounts review required</strong><p>{reviewPayments.map((item) => item.reviewReason).filter(Boolean).join(' ')}</p></div>}

    {(summary?.refunds?.length || 0) > 0 && <div className="customer-refund-list"><span>Refunds</span>{summary.refunds.map((refund) => <div key={refund._id}><strong>{formatINR(refund.amount)}</strong><b>{refund.status}</b></div>)}</div>}
  </section>;
}
