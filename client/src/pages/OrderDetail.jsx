import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { cancelMyOrder, downloadMyInvoicePdf, getMyInvoiceForOrder, getMyOrder, saveBlob } from '../lib/api';
import { formatINR } from '../lib/format';
import { formatOrderDate, formatOrderSpec, manufacturingStatusLabel, orderStatusClass, orderStatusLabel, orderPaymentLabel, shippingStatusLabel } from '../lib/order';
import Reveal from '../components/Reveal';
import { manufacturingJobStatusLabel, resolvedManufacturingFlow } from '../lib/manufacturing';
import { customerShippingLabel, shipmentStatusClass, shipmentStatusLabel } from '../lib/shipping';

function AddressBlock({ title, address }) {
  return <div className="order-address-block"><span>{title}</span><strong>{address.recipientName}</strong>{address.companyName && <b>{address.companyName}</b>}<p>{address.line1}{address.line2 ? `, ${address.line2}` : ''}<br/>{address.city}, {address.state} {address.postalCode}<br/>{address.country}<br/>{address.phone}</p></div>;
}

export default function OrderDetail() {
  const { identifier } = useParams();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [acting, setActing] = useState(false);
  const [invoice, setInvoice] = useState(null);
  const [invoiceBusy, setInvoiceBusy] = useState(false);

  const load = async () => {
    setLoading(true); setError('');
    try { const payload = await getMyOrder(identifier); setOrder(payload.data); }
    catch (err) { setError(err.message); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, [identifier]);
  useEffect(() => {
    if (!order || !(order.paymentStatus === 'PAID' || (order.status === 'CONFIRMED' && order.paymentTerms?.mode === 'PAY_LATER'))) { setInvoice(null); return; }
    getMyInvoiceForOrder(order.orderNumber).then((p) => setInvoice(p.data || null)).catch(() => setInvoice(null));
  }, [order?._id, order?.paymentStatus, order?.status, order?.paymentTerms?.mode]);

  const cancel = async () => {
    const reason = window.prompt('Why do you want to cancel this order?');
    if (reason === null) return;
    setActing(true); setError('');
    try { const payload = await cancelMyOrder(identifier, reason); setOrder(payload.data); }
    catch (err) { setError(err.message); }
    finally { setActing(false); }
  };

  if (loading) return <section className="order-detail-page"><div className="shell"><div className="checkout-state"><div className="account-loader"/><h1>Loading order…</h1></div></div></section>;
  if (error && !order) return <section className="order-detail-page"><div className="shell"><div className="form-alert error">{error}</div><Link to="/account?tab=orders">Back to my orders</Link></div></section>;

  const canRequestCancel = order.status !== 'CANCELLED' && order.paymentStatus !== 'PROCESSING' && !['SHIPPED','IN_TRANSIT','OUT_FOR_DELIVERY','DELIVERED','RETURNED'].includes(order.shippingStatus) && order.cancellation?.status !== 'REQUESTED';

  return <section className="order-detail-page">
    <div className="shell order-detail-head"><div><Link className="back-link" to="/account?tab=orders">← My orders</Link><div className="eyebrow">ORDER</div><h1>{order.orderNumber}</h1><div className="order-head-meta"><span className={orderStatusClass(order.status)}>{orderStatusLabel[order.status] || order.status}</span><span>{orderPaymentLabel(order)}</span><span>Created {formatOrderDate(order.createdAt)}</span></div></div><div className="order-total-card"><span>Order total</span><strong>{formatINR(order.totals.grandTotal)}</strong><small>{order.totals.currency}</small></div></div>

    <div className="shell order-detail-grid">
      <main>
        {error && <div className="form-alert error">{error}</div>}
        <section className="order-detail-card order-state-strip"><div><span>Order</span><strong>{orderStatusLabel[order.status]}</strong></div><div><span>Payment</span><strong>{orderPaymentLabel(order)}</strong></div><div><span>Manufacturing</span><strong>{manufacturingStatusLabel[order.manufacturingStatus]}</strong></div><div><span>Shipping</span><strong>{shippingStatusLabel[order.shippingStatus]}</strong></div></section>

        <section className="order-detail-card seller-confirmation-card"><div className="panel-kicker">SELCO CONFIRMATION</div>{order.status === 'PENDING' ? <><h2>Order received — confirmation pending</h2><p>Your order has been recorded. Selco will contact you to confirm the order and arrange payment or approved pay-later terms. Production will not start until Selco confirms it.</p></> : order.status === 'CONFIRMED' ? <><h2>{order.paymentTerms?.mode === 'PAY_LATER' && order.paymentStatus !== 'PAID' ? 'Order confirmed on pay-later terms' : 'Order confirmed'}</h2><p>{order.paymentStatus === 'PAID' ? `Payment received${order.paymentTerms?.method && order.paymentTerms.method !== 'UNSPECIFIED' ? ` via ${String(order.paymentTerms.method).replaceAll('_',' ').toLowerCase()}` : ''}.` : 'Payment is due later as agreed with Selco.'}{order.paymentTerms?.dueDate ? ` Due date: ${formatOrderDate(order.paymentTerms.dueDate)}.` : ''}</p></> : order.status === 'CANCELLED' && order.sellerConfirmation?.status === 'REJECTED' ? <><h2>Order not accepted</h2><p>Selco reviewed this order and did not accept it. Contact Selco if you need clarification or want to place a revised order.</p></> : null}{order.manualVerification?.required && <div className="manual-verification-warning"><strong>Large-order review flag</strong><p>This order crossed a configured quantity/value threshold and was included in Selco's seller review.</p></div>}</section>


        {(order.manufacturingJobs || []).length > 0 && <Reveal><section className="order-detail-card customer-production-card"><div className="panel-kicker">MANUFACTURING PROGRESS</div><h2>Production status</h2><p className="production-customer-intro">Each order item is tracked separately through Selco production. Internal factory notes stay private; customers see the meaningful manufacturing milestones.</p><div className="customer-production-list">{order.manufacturingJobs.map((job) => { const workflow = resolvedManufacturingFlow(job.workflowSnapshot); const stageIndex = workflow.indexOf(job.status); const pct = Math.min(Math.round((Number(job.qualityPassedQuantity || 0) / Number(job.orderedQuantity || 1)) * 100), 100); return <article key={job._id}><div className="customer-production-head"><div><span>{job.jobNumber}</span><strong>{job.productSnapshot?.name}</strong></div><b>{manufacturingJobStatusLabel[job.status] || job.status}</b></div><div className="customer-production-meter"><i style={{ width: `${pct}%` }}/></div><div className="customer-production-qty"><span>{job.qualityPassedQuantity} of {job.orderedQuantity} units quality-passed</span><strong>{pct}%</strong></div><div className="customer-production-flow">{workflow.map((stage, index) => <div key={stage} className={`${index < stageIndex || job.status === 'READY' ? 'complete' : ''} ${stage === job.status ? 'current' : ''}`}><i/><span>{manufacturingJobStatusLabel[stage]}</span></div>)}</div></article>; })}</div></section></Reveal>}


        {(order.shipments || []).length > 0 && <Reveal><section className="order-detail-card customer-shipping-card"><div className="panel-kicker">SHIPPING & TRACKING</div><div className="customer-shipping-title"><div><h2>{customerShippingLabel(order) || shippingStatusLabel[order.shippingStatus]}</h2><p>Large orders may arrive in more than one shipment. Each parcel is tracked separately.</p></div><div><span>Delivered</span><strong>{order.fulfillment?.totals?.deliveredQuantity || 0} / {order.fulfillment?.totals?.orderedQuantity || 0} units</strong></div></div><div className="customer-shipment-list">{order.shipments.map((shipment) => <article key={shipment._id}><div className="customer-shipment-head"><div><span>{shipment.shipmentNumber}</span><strong>{shipment.courier || 'Courier to be assigned'}</strong></div><span className={shipmentStatusClass(shipment.status)}>{shipmentStatusLabel[shipment.status] || shipment.status}</span></div>{shipment.trackingNumber && <div className="tracking-number"><span>Tracking number</span><strong>{shipment.trackingNumber}</strong></div>}<div className="shipment-item-list customer">{(shipment.items || []).map((item) => <div key={item._id}><strong>{item.productSnapshot?.name}</strong><span>{item.quantity} unit{item.quantity === 1 ? '' : 's'}</span></div>)}</div>{shipment.publicNote && <p className="shipment-public-note">{shipment.publicNote}</p>}<div className="customer-shipment-timeline">{(shipment.history || []).map((entry,index) => <div key={`${entry.at}-${index}`} className={index === shipment.history.length - 1 ? 'current' : ''}><i/><div><strong>{shipmentStatusLabel[entry.to] || String(entry.to).replaceAll('_',' ')}</strong><span>{formatOrderDate(entry.at)}</span>{entry.note && <small>{entry.note}</small>}</div></div>)}</div>{shipment.dispatchDate && <div className="shipment-date-row"><span>Dispatched {formatOrderDate(shipment.dispatchDate)}</span>{shipment.deliveryDate && <span>Delivered {formatOrderDate(shipment.deliveryDate)}</span>}</div>}</article>)}</div></section></Reveal>}

        <section className="order-detail-card"><div className="panel-kicker">ORDER ITEMS</div><h2>Historical product snapshot</h2><div className="order-item-list">{(order.items || []).map((item) => <article key={item._id}><div className="order-item-top"><div><span>{item.productSnapshot.categoryName}</span><h3>{item.productSnapshot.name}</h3></div><div><span>{item.quantity} × {formatINR(item.unitPrice)}</span><strong>{formatINR(item.lineSubtotal)}</strong></div></div>{item.specifications?.length > 0 && <div className="quote-spec-table">{item.specifications.map((spec) => <div key={spec.definitionId || spec.key}><span>{spec.name}</span><strong>{formatOrderSpec(spec)}</strong></div>)}</div>}</article>)}</div></section>

        <section className="order-detail-card"><div className="panel-kicker">ADDRESSES AT ORDER TIME</div><div className="order-address-grid"><AddressBlock title="Shipping" address={order.shippingAddressSnapshot}/><AddressBlock title="Billing" address={order.billingAddressSnapshot}/></div></section>
      </main>

      <aside>
        <section className="order-detail-card order-price-breakdown"><div className="panel-kicker">PRICING SNAPSHOT</div><div className="summary-row"><span>Subtotal</span><strong>{formatINR(order.totals.subtotal)}</strong></div><div className="summary-row"><span>Shipping</span><strong>{order.totals.shippingCharge === 0 ? 'Free' : formatINR(order.totals.shippingCharge)}</strong></div>{order.taxSnapshot.structure === 'CGST_SGST' ? <><div className="summary-row"><span>CGST</span><strong>{formatINR(order.totals.cgst)}</strong></div><div className="summary-row"><span>SGST</span><strong>{formatINR(order.totals.sgst)}</strong></div></> : <div className="summary-row"><span>IGST</span><strong>{formatINR(order.totals.igst)}</strong></div>}<div className="summary-total"><span>Total</span><strong>{formatINR(order.totals.grandTotal)}</strong></div><p>{order.taxSnapshot.structure === 'CGST_SGST' ? 'CGST + SGST' : 'IGST'} at {order.totals.gstRate}% · Place of supply: {order.taxSnapshot.placeOfSupplyState}</p></section>


        {invoice && <section className="order-detail-card customer-invoice-card"><div className="panel-kicker">INVOICE</div><h2>{invoice.invoiceNumber}</h2><p>Your finalized tax invoice is generated from the historical order snapshot.</p><div className="customer-invoice-actions"><span>{invoice.documentType === 'TAX_INVOICE' ? 'Tax Invoice' : 'Proforma Invoice'} · {formatOrderDate(invoice.invoiceDate)}</span><button className="ui-btn ui-btn-primary" disabled={invoiceBusy} onClick={async () => { setInvoiceBusy(true); try { const blob = await downloadMyInvoicePdf(invoice.invoiceNumber || invoice._id); await saveBlob(blob, `${invoice.invoiceNumber}.pdf`); } finally { setInvoiceBusy(false); } }}>{invoiceBusy ? 'Preparing…' : 'Download invoice'}</button></div></section>}

        {order.cancellation?.status !== 'NONE' && <section className="order-detail-card cancellation-card"><div className="panel-kicker">CANCELLATION</div><strong>{order.cancellation.status.replaceAll('_',' ')}</strong><p>{order.cancellation.reason || 'Cancellation workflow active.'}</p>{order.cancellation.refundRequired && <small>Selco has marked this cancellation as requiring payment/refund follow-up.</small>}</section>}

        {canRequestCancel && <section className="order-detail-card"><div className="panel-kicker">ORDER ACTION</div><p>Before Selco confirms the order, cancellation is immediate. After confirmation, cancellation may require Selco review, especially once production has started.</p><button className="secondary-action full danger-action" disabled={acting} onClick={cancel}>{acting ? 'Working…' : 'Cancel order'}</button></section>}

        <section className="order-detail-card"><div className="panel-kicker">HISTORY</div><div className="quote-timeline">{(order.statusHistory || []).slice().reverse().map((entry, index) => <div key={`${entry.at}-${index}`}><i/><div><strong>{entry.kind}: {entry.to.replaceAll('_',' ')}</strong><span>{formatOrderDate(entry.at)}</span>{entry.note && <p>{entry.note}</p>}</div></div>)}</div></section>
      </aside>
    </div>
  </section>;
}
