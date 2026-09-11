import { useEffect, useMemo, useState } from 'react';
import {
  createAdminShipment,
  getAdminShipment,
  getAdminShipments,
  getAdminShippingOrder,
  getAdminShippingOrders,
  transitionAdminShipment,
  updateAdminShipment
} from '../lib/api';
import { formatINR } from '../lib/format';
import { formatOrderDate } from '../lib/order';
import { shipmentNextStatuses, shipmentStatusClass, shipmentStatusLabel } from '../lib/shipping';
import Reveal from '../components/Reveal';

const emptyDetails = { courier: '', trackingNumber: '', shippingCost: '', publicNote: '', internalNote: '' };

export default function AdminShipping() {
  const [mode, setMode] = useState('READY');
  const [orders, setOrders] = useState([]);
  const [shipments, setShipments] = useState([]);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [selectedShipment, setSelectedShipment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState('');
  const [acting, setActing] = useState(false);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('ALL');
  const [quantities, setQuantities] = useState({});
  const [details, setDetails] = useState(emptyDetails);
  const [transitionNote, setTransitionNote] = useState('');

  const loadReady = async () => {
    setLoading(true); setError('');
    try {
      const payload = await getAdminShippingOrders({ q, ready: 'true' });
      setOrders(payload.data || []);
      if (payload.data?.length && !selectedOrder) chooseOrder(payload.data[0]);
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  };

  const loadShipments = async () => {
    setLoading(true); setError('');
    try {
      const payload = await getAdminShipments({ q, status });
      setShipments(payload.data || []);
      if (payload.data?.length && !selectedShipment) chooseShipment(payload.data[0]);
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  };

  useEffect(() => { mode === 'READY' ? loadReady() : loadShipments(); }, [mode]);

  const chooseOrder = async (order) => {
    setDetailLoading(true); setError(''); setSelectedShipment(null);
    try {
      const payload = await getAdminShippingOrder(order.orderNumber || order._id);
      setSelectedOrder(payload.data);
      const initial = {};
      for (const row of payload.data.fulfillment?.items || []) initial[row.orderItemId] = row.availableQuantity > 0 ? String(row.availableQuantity) : '';
      setQuantities(initial);
      setDetails(emptyDetails);
    } catch (err) { setError(err.message); }
    finally { setDetailLoading(false); }
  };

  const chooseShipment = async (shipment) => {
    setDetailLoading(true); setError(''); setSelectedOrder(null);
    try {
      const payload = await getAdminShipment(shipment.shipmentNumber || shipment._id);
      setSelectedShipment(payload.data);
      setDetails({
        courier: payload.data.courier || '', trackingNumber: payload.data.trackingNumber || '',
        shippingCost: payload.data.shippingCost ?? '', publicNote: payload.data.publicNote || '', internalNote: payload.data.internalNote || ''
      });
    } catch (err) { setError(err.message); }
    finally { setDetailLoading(false); }
  };

  const selectedQuantity = useMemo(() => Object.values(quantities).reduce((sum, value) => sum + (Number(value) || 0), 0), [quantities]);

  const createShipment = async (event) => {
    event.preventDefault(); setActing(true); setError('');
    try {
      const items = (selectedOrder.fulfillment?.items || []).map((row) => ({ orderItemId: row.orderItemId, quantity: Number(quantities[row.orderItemId] || 0) })).filter((item) => item.quantity > 0);
      const payload = await createAdminShipment(selectedOrder.orderNumber, { ...details, shippingCost: Number(details.shippingCost || 0), items });
      setMode('SHIPMENTS');
      setSelectedShipment(payload.data);
      setDetails({ courier: payload.data.courier || '', trackingNumber: payload.data.trackingNumber || '', shippingCost: payload.data.shippingCost ?? '', publicNote: payload.data.publicNote || '', internalNote: payload.data.internalNote || '' });
      setSelectedOrder(null);
      await loadShipments();
    } catch (err) { setError(err.message); }
    finally { setActing(false); }
  };

  const saveDetails = async () => {
    setActing(true); setError('');
    try {
      const payload = await updateAdminShipment(selectedShipment._id, { ...details, shippingCost: Number(details.shippingCost || 0) });
      setSelectedShipment(payload.data);
      await loadShipments();
    } catch (err) { setError(err.message); }
    finally { setActing(false); }
  };

  const moveShipment = async (next) => {
    setActing(true); setError('');
    try {
      const payload = await transitionAdminShipment(selectedShipment._id, next, transitionNote);
      setSelectedShipment(payload.data); setTransitionNote(''); await loadShipments();
    } catch (err) { setError(err.message); }
    finally { setActing(false); }
  };

  const search = (event) => { event.preventDefault(); mode === 'READY' ? loadReady() : loadShipments(); };
  const nextStatuses = selectedShipment ? (shipmentNextStatuses[selectedShipment.status] || []) : [];

  return <section className="admin-shipping-page">
    <div className="shell admin-head"><div className="eyebrow">SELCO LOGISTICS</div><h1>Shipping Desk</h1><p>Create partial shipments from quality-passed quantities, dispatch them with courier tracking and follow delivery status through completion.</p></div>
    <div className="shell shipping-mode-tabs"><button className={mode === 'READY' ? 'active' : ''} onClick={() => { setMode('READY'); setSelectedOrder(null); }}>Ready quantities</button><button className={mode === 'SHIPMENTS' ? 'active' : ''} onClick={() => { setMode('SHIPMENTS'); setSelectedShipment(null); }}>Shipments</button></div>
    <div className="shell admin-shipping-layout">
      <aside className="admin-order-list-panel">
        <form className="admin-order-filters" onSubmit={search}><input placeholder={mode === 'READY' ? 'Order / customer' : 'Shipment / tracking / courier'} value={q} onChange={(e) => setQ(e.target.value)}/>{mode === 'SHIPMENTS' && <select value={status} onChange={(e) => setStatus(e.target.value)}><option value="ALL">All statuses</option>{Object.entries(shipmentStatusLabel).map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select>}<button className="ui-btn ui-btn-primary">Search</button></form>
        {loading ? <div className="admin-list-state">Loading shipping work…</div> : mode === 'READY' ? (orders.length === 0 ? <div className="admin-list-state">No quality-passed unallocated quantities are ready to ship.</div> : <div className="admin-order-list">{orders.map((order) => <button key={order._id} className={selectedOrder?._id === order._id ? 'active' : ''} onClick={() => chooseOrder(order)}><div><strong>{order.orderNumber}</strong><span>{order.shippingStatus.replaceAll('_',' ')}</span></div><span>{order.customerSnapshot?.companyName || order.customerSnapshot?.name}</span><small>{order.fulfillment?.totals?.availableQuantity || 0} unit(s) available · {formatOrderDate(order.createdAt)}</small></button>)}</div>) : (shipments.length === 0 ? <div className="admin-list-state">No shipments yet.</div> : <div className="admin-order-list">{shipments.map((shipment) => <button key={shipment._id} className={selectedShipment?._id === shipment._id ? 'active' : ''} onClick={() => chooseShipment(shipment)}><div><strong>{shipment.shipmentNumber}</strong><span>{shipmentStatusLabel[shipment.status]}</span></div><span>{shipment.order?.orderNumber || 'Order'}</span><small>{shipment.courier || 'Courier pending'}{shipment.trackingNumber ? ` · ${shipment.trackingNumber}` : ''}</small></button>)}</div>)}
      </aside>

      <main className="admin-shipping-detail">
        {error && <div className="form-alert error">{error}</div>}
        {detailLoading ? <div className="admin-empty-detail">Loading shipping details…</div> : mode === 'READY' ? (!selectedOrder ? <div className="admin-empty-detail">Select an order with available quality-passed quantity.</div> : <Reveal><form onSubmit={createShipment}>
          <div className="admin-order-title"><div><div className="panel-kicker">CREATE SHIPMENT</div><h2>{selectedOrder.orderNumber}</h2><p>{selectedOrder.customerSnapshot?.companyName || selectedOrder.customerSnapshot?.name}</p></div><div className="shipping-availability-badge"><span>Available now</span><strong>{selectedOrder.fulfillment?.totals?.availableQuantity || 0} units</strong></div></div>
          <section className="admin-detail-block"><div className="panel-kicker">FULFILMENT AVAILABILITY</div><div className="shipping-item-allocation">{(selectedOrder.fulfillment?.items || []).map((row) => <div key={row.orderItemId}><div><strong>{row.productSnapshot.name}</strong><span>Ordered {row.orderedQuantity} · QC passed {row.qualityPassedQuantity} · Already allocated {row.allocatedQuantity}</span></div><label>Ship now<input type="number" min="0" max={row.availableQuantity} step="1" value={quantities[row.orderItemId] || ''} onChange={(e) => setQuantities({ ...quantities, [row.orderItemId]: e.target.value })}/><small>Max {row.availableQuantity}</small></label></div>)}</div><div className="shipping-selection-total"><span>Selected for this shipment</span><strong>{selectedQuantity} units</strong></div></section>
          <section className="admin-detail-block"><div className="panel-kicker">SHIP TO</div><div className="shipping-address-preview"><strong>{selectedOrder.shippingAddressSnapshot?.recipientName}</strong>{selectedOrder.shippingAddressSnapshot?.companyName && <span>{selectedOrder.shippingAddressSnapshot.companyName}</span>}<p>{selectedOrder.shippingAddressSnapshot?.line1}{selectedOrder.shippingAddressSnapshot?.line2 ? `, ${selectedOrder.shippingAddressSnapshot.line2}` : ''}<br/>{selectedOrder.shippingAddressSnapshot?.city}, {selectedOrder.shippingAddressSnapshot?.state} {selectedOrder.shippingAddressSnapshot?.postalCode}<br/>{selectedOrder.shippingAddressSnapshot?.country} · {selectedOrder.shippingAddressSnapshot?.phone}</p></div></section>
          <section className="admin-detail-block"><div className="panel-kicker">COURIER & TRACKING</div><div className="form-grid two"><label>Courier<input value={details.courier} onChange={(e) => setDetails({ ...details, courier: e.target.value })} placeholder="e.g. Delhivery / Blue Dart"/></label><label>Tracking number<input value={details.trackingNumber} onChange={(e) => setDetails({ ...details, trackingNumber: e.target.value })} placeholder="Can be added before dispatch"/></label></div><div className="form-grid two"><label>Actual shipping cost<input type="number" min="0" step="0.01" value={details.shippingCost} onChange={(e) => setDetails({ ...details, shippingCost: e.target.value })}/></label><label>Customer-visible note<input value={details.publicNote} onChange={(e) => setDetails({ ...details, publicNote: e.target.value })} placeholder="Optional dispatch context"/></label></div><label>Internal shipping note<textarea className="admin-note-box" value={details.internalNote} onChange={(e) => setDetails({ ...details, internalNote: e.target.value })}/></label></section>
          <button className="primary-action" disabled={acting || selectedQuantity <= 0}>{acting ? 'Creating…' : `Create shipment · ${selectedQuantity} units`}</button>
        </form></Reveal>) : (!selectedShipment ? <div className="admin-empty-detail">Select a shipment to update tracking.</div> : <Reveal>
          <div className="admin-order-title"><div><div className="panel-kicker">SHIPMENT</div><h2>{selectedShipment.shipmentNumber}</h2><p>{selectedShipment.order?.orderNumber}</p></div><span className={shipmentStatusClass(selectedShipment.status)}>{shipmentStatusLabel[selectedShipment.status]}</span></div>
          <section className="admin-detail-block"><div className="panel-kicker">SHIPMENT ITEMS</div><div className="shipment-item-list">{(selectedShipment.items || []).map((item) => <div key={item._id}><strong>{item.productSnapshot.name}</strong><span>{item.quantity} unit{item.quantity === 1 ? '' : 's'}</span></div>)}</div></section>
          <section className="admin-detail-block"><div className="panel-kicker">COURIER DETAILS</div><div className="form-grid two"><label>Courier<input value={details.courier} onChange={(e) => setDetails({ ...details, courier: e.target.value })}/></label><label>Tracking number<input value={details.trackingNumber} onChange={(e) => setDetails({ ...details, trackingNumber: e.target.value })}/></label></div><div className="form-grid two"><label>Actual shipping cost<input type="number" min="0" step="0.01" value={details.shippingCost} onChange={(e) => setDetails({ ...details, shippingCost: e.target.value })}/></label><label>Customer-visible note<input value={details.publicNote} onChange={(e) => setDetails({ ...details, publicNote: e.target.value })}/></label></div><label>Internal note<textarea className="admin-note-box" value={details.internalNote} onChange={(e) => setDetails({ ...details, internalNote: e.target.value })}/></label><button className="secondary-action" disabled={acting} onClick={saveDetails}>Save shipment details</button></section>
          {nextStatuses.length > 0 && <section className="admin-detail-block"><div className="panel-kicker">STATUS UPDATE</div><textarea className="admin-note-box" value={transitionNote} onChange={(e) => setTransitionNote(e.target.value)} placeholder="Optional customer-visible status note…"/><div className="shipment-status-actions">{nextStatuses.map((next) => <button key={next} className={next === 'DELIVERED' ? 'primary-action' : 'secondary-action'} disabled={acting} onClick={() => moveShipment(next)}>{next === 'SHIPPED' ? 'Dispatch shipment' : `Mark ${shipmentStatusLabel[next]}`}</button>)}</div></section>}
          <section className="admin-detail-block"><div className="panel-kicker">TRACKING HISTORY</div><div className="quote-timeline">{(selectedShipment.history || []).slice().reverse().map((entry,index) => <div key={`${entry.at}-${index}`}><i/><div><strong>{shipmentStatusLabel[entry.to] || entry.to}</strong><span>{formatOrderDate(entry.at)}</span>{entry.note && <p>{entry.note}</p>}</div></div>)}</div></section>
          <section className="admin-detail-block shipment-meta-grid"><div><span>Dispatch</span><strong>{formatOrderDate(selectedShipment.dispatchDate)}</strong></div><div><span>Delivery</span><strong>{formatOrderDate(selectedShipment.deliveryDate)}</strong></div><div><span>Shipping cost</span><strong>{formatINR(selectedShipment.shippingCost || 0)}</strong></div></section>
        </Reveal>)}
      </main>
    </div>
  </section>;
}
