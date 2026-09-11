import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getAddresses, previewOrderCheckout, createOrder } from '../lib/api';
import { useCart } from '../context/CartContext';
import { formatINR } from '../lib/format';

function addressLine(address) {
  return `${address.line1}${address.line2 ? `, ${address.line2}` : ''}, ${address.city}, ${address.state} ${address.postalCode}`;
}

export default function Checkout() {
  const navigate = useNavigate();
  const { items, loading: cartLoading, clearCart } = useCart();
  const [addresses, setAddresses] = useState([]);
  const [loadingAddresses, setLoadingAddresses] = useState(true);
  const [shippingId, setShippingId] = useState('');
  const [billingId, setBillingId] = useState('');
  const [sameBilling, setSameBilling] = useState(true);
  const [preview, setPreview] = useState(null);
  const [previewError, setPreviewError] = useState('');
  const [previewLoading, setPreviewLoading] = useState(false);
  const [placing, setPlacing] = useState(false);
  const tokenRef = useRef(globalThis.crypto?.randomUUID?.() || `checkout-${Date.now()}-${Math.random().toString(16).slice(2)}`);

  useEffect(() => {
    getAddresses()
      .then((payload) => {
        const list = payload.data || [];
        setAddresses(list);
        const shipping = list.find((item) => item.isDefaultShipping) || list[0];
        const billing = list.find((item) => item.isDefaultBilling) || shipping;
        setShippingId(shipping?._id || '');
        setBillingId(billing?._id || '');
      })
      .catch((error) => setPreviewError(error.message))
      .finally(() => setLoadingAddresses(false));
  }, []);

  const selectedBillingId = sameBilling ? shippingId : billingId;

  useEffect(() => {
    if (cartLoading || loadingAddresses || !items.length || !shippingId || !selectedBillingId) return;
    let cancelled = false;
    setPreviewLoading(true);
    setPreviewError('');
    previewOrderCheckout({ shippingAddressId: shippingId, billingAddressId: selectedBillingId })
      .then((payload) => { if (!cancelled) setPreview(payload.data); })
      .catch((error) => { if (!cancelled) { setPreview(null); setPreviewError(error.message); } })
      .finally(() => { if (!cancelled) setPreviewLoading(false); });
    return () => { cancelled = true; };
  }, [cartLoading, loadingAddresses, items.length, shippingId, selectedBillingId]);

  const shippingAddress = useMemo(() => addresses.find((item) => item._id === shippingId), [addresses, shippingId]);
  const billingAddress = useMemo(() => addresses.find((item) => item._id === selectedBillingId), [addresses, selectedBillingId]);

  const placeOrder = async () => {
    if (!preview || placing) return;
    setPlacing(true);
    setPreviewError('');
    try {
      const payload = await createOrder({
        checkoutToken: tokenRef.current,
        shippingAddressId: shippingId,
        billingAddressId: selectedBillingId
      });
      await clearCart();
      navigate(`/orders/${payload.data.orderNumber}`, { replace: true });
    } catch (error) {
      setPreviewError(error.message);
    } finally {
      setPlacing(false);
    }
  };

  if (cartLoading || loadingAddresses) return <section className="checkout-page"><div className="shell"><div className="checkout-state"><div className="account-loader"/><h1>Preparing checkout…</h1></div></div></section>;

  if (!items.length) return <section className="checkout-page"><div className="shell"><div className="checkout-state"><div className="eyebrow">CHECKOUT</div><h1>Your cart is empty.</h1><p>Add a standard Selco product before creating an order.</p><Link className="primary-action" to="/products">Browse products</Link></div></div></section>;

  if (!addresses.length) return <section className="checkout-page"><div className="shell"><div className="checkout-state"><div className="eyebrow">CHECKOUT</div><h1>Add a delivery address first.</h1><p>Checkout snapshots your billing and shipping details so historical orders stay correct even if you edit the address later.</p><Link className="primary-action" to="/account?tab=addresses">Add address</Link></div></div></section>;

  return <section className="checkout-page">
    <div className="shell checkout-head"><div><div className="eyebrow">ORDER CHECKOUT</div><h1>Review and place your order.</h1><p>Prices, MOQ, shipping and GST are recalculated by the backend before the order is created.</p></div><Link to="/cart" className="back-link">← Back to cart</Link></div>

    <div className="shell checkout-layout">
      <main className="checkout-main">
        {previewError && <div className="form-alert error checkout-error"><strong>Checkout cannot continue.</strong><span>{previewError}</span>{previewError.toLowerCase().includes('cart changed') && <Link to="/cart">Review cart changes</Link>}</div>}

        <section className="checkout-panel"><div className="checkout-panel-title"><span>01</span><div><div className="panel-kicker">DELIVERY</div><h2>Shipping address</h2></div></div><div className="checkout-address-grid">{addresses.map((address) => <label key={address._id} className={`checkout-address ${shippingId === address._id ? 'selected' : ''}`}><input type="radio" name="shipping" value={address._id} checked={shippingId === address._id} onChange={() => setShippingId(address._id)} /><strong>{address.label || 'Address'}</strong><span>{address.recipientName}{address.companyName ? ` · ${address.companyName}` : ''}</span><p>{addressLine(address)}<br/>{address.country} · {address.phone}</p></label>)}</div><Link className="text-link" to="/account?tab=addresses">Manage saved addresses</Link></section>

        <section className="checkout-panel"><div className="checkout-panel-title"><span>02</span><div><div className="panel-kicker">BILLING</div><h2>Billing address</h2></div></div><label className="checkout-same-address"><input type="checkbox" checked={sameBilling} onChange={(event) => setSameBilling(event.target.checked)} /> Use shipping address for billing</label>{!sameBilling && <div className="checkout-address-grid compact">{addresses.map((address) => <label key={address._id} className={`checkout-address ${billingId === address._id ? 'selected' : ''}`}><input type="radio" name="billing" value={address._id} checked={billingId === address._id} onChange={() => setBillingId(address._id)} /><strong>{address.label || 'Address'}</strong><span>{address.recipientName}</span><p>{addressLine(address)}</p></label>)}</div>}</section>

        <section className="checkout-panel"><div className="checkout-panel-title"><span>03</span><div><div className="panel-kicker">ITEMS</div><h2>Order specification snapshot</h2></div></div><div className="checkout-items">{items.map((item) => <div key={item.productId}><div><strong>{item.name}</strong><span>{item.category} · MOQ {item.moq}</span></div><span>{item.quantity} × {formatINR(item.unitPrice)}</span><strong>{formatINR(item.quantity * item.unitPrice)}</strong></div>)}</div></section>

        <section className="checkout-panel payment-placeholder"><div className="checkout-panel-title"><span>04</span><div><div className="panel-kicker">ORDER CONFIRMATION</div><h2>Payment is arranged with Selco</h2></div></div><p>No online payment is collected on the website. After you place the order, Selco will review the details, contact you, and confirm either payment received or approved pay-later terms before production starts.</p></section>
      </main>

      <aside className="checkout-summary-card">
        <div className="panel-kicker">FINAL REVIEW</div>
        {previewLoading && <div className="checkout-summary-loading">Recalculating…</div>}
        {preview && <>
          <div className="checkout-summary-address"><span>Ship to</span><strong>{shippingAddress?.recipientName}</strong><p>{shippingAddress?.city}, {shippingAddress?.state}</p></div>
          {!sameBilling && <div className="checkout-summary-address"><span>Bill to</span><strong>{billingAddress?.recipientName}</strong><p>{billingAddress?.city}, {billingAddress?.state}</p></div>}
          <div className="summary-row"><span>Subtotal</span><strong>{formatINR(preview.totals.subtotal)}</strong></div>
          {preview.totals.discount > 0 && <div className="summary-row"><span>Discount</span><strong>−{formatINR(preview.totals.discount)}</strong></div>}
          <div className="summary-row"><span>Shipping</span><strong>{preview.totals.shippingCharge === 0 ? 'Free' : formatINR(preview.totals.shippingCharge)}</strong></div>
          {preview.tax.structure === 'CGST_SGST' ? <><div className="summary-row"><span>CGST ({preview.totals.gstRate / 2}%)</span><strong>{formatINR(preview.totals.cgst)}</strong></div><div className="summary-row"><span>SGST ({preview.totals.gstRate / 2}%)</span><strong>{formatINR(preview.totals.sgst)}</strong></div></> : <div className="summary-row"><span>IGST ({preview.totals.gstRate}%)</span><strong>{formatINR(preview.totals.igst)}</strong></div>}
          <div className="summary-total"><span>Order total</span><strong>{formatINR(preview.totals.grandTotal)}</strong></div>
          <div className="checkout-tax-note">{preview.tax.structure === 'CGST_SGST' ? 'Intra-state: CGST + SGST' : 'Inter-state: IGST'} · Place of supply: {preview.tax.placeOfSupplyState}</div>
          {preview.manualVerification.required && <div className="manual-verification-warning"><strong>Additional Selco review required</strong><p>This order crosses a configured large-order threshold. Selco will review it as part of the normal seller-confirmation process before production.</p></div>}
          <button className="primary-action full checkout-place-order" disabled={placing || previewLoading || Boolean(previewError)} onClick={placeOrder}>{placing ? 'Placing order…' : 'Place order'}</button>
          <p className="checkout-legal-note">Placing the order does not charge you. Payment remains pending until Selco contacts you and confirms the order.</p>
        </>}
      </aside>
    </div>
  </section>;
}
