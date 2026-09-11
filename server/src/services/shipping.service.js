import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { Shipment } from '../models/Shipment.js';
import { Order } from '../models/Order.js';
import { OrderItem } from '../models/OrderItem.js';
import { ManufacturingJob } from '../models/ManufacturingJob.js';
import { ApiError } from '../utils/ApiError.js';
import { aggregateOrderShippingStatus, availableToShip, canTransitionShipment, shipmentAllocationCounts } from '../utils/shippingRules.js';

function shipmentNumber(orderNumber) {
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `SEL-SHP-${String(orderNumber).replace(/^SEL-O-/, '')}-${suffix}`.slice(0, 52);
}

function addHistory(shipment, from, to, staff = null, note = '') {
  shipment.history.push({
    from,
    to,
    note: String(note || '').trim(),
    byUser: staff?._id || null,
    byRole: staff?.role || 'SYSTEM',
    at: new Date()
  });
}

function orderEligible(order) {
  if (!order) throw new ApiError(404, 'Order not found.');
  if (order.status === 'CANCELLED') throw new ApiError(409, 'Cancelled orders cannot be shipped.');
  if (order.paymentStatus !== 'PAID') throw new ApiError(409, 'Shipping is locked until payment is confirmed.');
  if (order.manualVerification?.required && order.manualVerification?.status !== 'APPROVED') throw new ApiError(409, 'This order still requires manual verification approval.');
  if (!['CONFIRMED', 'COMPLETED'].includes(order.status)) throw new ApiError(409, 'Only confirmed orders can enter shipping.');
  if (order.cancellation?.status === 'REQUESTED') throw new ApiError(409, 'Shipping is blocked while cancellation is under review.');
}

async function allocationsForOrder(orderId) {
  const shipments = await Shipment.find({ order: orderId });
  const allocated = new Map();
  const delivered = new Map();
  for (const shipment of shipments) {
    for (const item of shipment.items || []) {
      const key = String(item.orderItem);
      if (shipmentAllocationCounts(shipment.status)) allocated.set(key, (allocated.get(key) || 0) + Number(item.quantity || 0));
      if (shipment.status === 'DELIVERED') delivered.set(key, (delivered.get(key) || 0) + Number(item.quantity || 0));
    }
  }
  return { shipments, allocated, delivered };
}

export async function fulfillmentForOrder(orderId) {
  const [items, jobs, allocationData] = await Promise.all([
    OrderItem.find({ order: orderId }).sort({ createdAt: 1 }),
    ManufacturingJob.find({ order: orderId }),
    allocationsForOrder(orderId)
  ]);
  const jobsByItem = new Map(jobs.map((job) => [String(job.orderItem), job]));
  const rows = items.map((item) => {
    const key = String(item._id);
    const job = jobsByItem.get(key);
    const qualityPassed = Number(job?.qualityPassedQuantity || 0);
    const allocatedQuantity = Number(allocationData.allocated.get(key) || 0);
    const deliveredQuantity = Number(allocationData.delivered.get(key) || 0);
    return {
      orderItemId: item._id,
      manufacturingJobId: job?._id || null,
      productId: item.product,
      productSnapshot: item.productSnapshot,
      orderedQuantity: Number(item.quantity || 0),
      qualityPassedQuantity: qualityPassed,
      allocatedQuantity,
      availableQuantity: availableToShip(qualityPassed, allocatedQuantity),
      deliveredQuantity
    };
  });
  return {
    items: rows,
    totals: {
      orderedQuantity: rows.reduce((sum, row) => sum + row.orderedQuantity, 0),
      qualityPassedQuantity: rows.reduce((sum, row) => sum + row.qualityPassedQuantity, 0),
      allocatedQuantity: rows.reduce((sum, row) => sum + row.allocatedQuantity, 0),
      availableQuantity: rows.reduce((sum, row) => sum + row.availableQuantity, 0),
      deliveredQuantity: rows.reduce((sum, row) => sum + row.deliveredQuantity, 0)
    },
    shipments: allocationData.shipments
  };
}

export async function syncOrderShippingStatus(orderId, staff = null, note = '') {
  const order = await Order.findById(orderId);
  if (!order) return null;
  const fulfillment = await fulfillmentForOrder(orderId);
  const previous = order.shippingStatus;
  const next = aggregateOrderShippingStatus(fulfillment.shipments, fulfillment.totals);
  order.shippingStatus = next;
  if (next === 'DELIVERED' && order.status !== 'CANCELLED') order.status = 'COMPLETED';
  if (previous !== next) {
    order.statusHistory.push({
      kind: 'SHIPPING', from: previous, to: next,
      note: String(note || '').trim() || 'Shipment progress updated from the Shipping Desk.',
      byUser: staff?._id || null, byRole: staff?.role || 'SHIPPING', at: new Date()
    });
  }
  await order.save();
  return order;
}

function publicShipment(shipment) {
  return {
    _id: shipment._id,
    shipmentNumber: shipment.shipmentNumber,
    status: shipment.status,
    courier: shipment.courier,
    trackingNumber: shipment.trackingNumber,
    publicNote: shipment.publicNote,
    dispatchDate: shipment.dispatchDate,
    deliveryDate: shipment.deliveryDate,
    items: shipment.items,
    history: shipment.history.map((entry) => ({ from: entry.from, to: entry.to, note: entry.note, at: entry.at })),
    createdAt: shipment.createdAt,
    updatedAt: shipment.updatedAt
  };
}

export async function publicShippingForOrder(orderId) {
  const [shipments, fulfillment] = await Promise.all([
    Shipment.find({ order: orderId, status: { $ne: 'CANCELLED' } }).sort({ createdAt: 1 }),
    fulfillmentForOrder(orderId)
  ]);
  return { shipments: shipments.map(publicShipment), fulfillment: { items: fulfillment.items, totals: fulfillment.totals } };
}

export async function listShippingOrders(params = {}) {
  const page = Math.max(Number(params.page) || 1, 1);
  const limit = Math.min(Math.max(Number(params.limit) || 30, 1), 100);
  const query = { paymentStatus: 'PAID', status: { $ne: 'CANCELLED' } };
  if (params.q) {
    const pattern = new RegExp(String(params.q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    query.$or = [{ orderNumber: pattern }, { 'customerSnapshot.name': pattern }, { 'customerSnapshot.companyName': pattern }];
  }
  const orders = await Order.find(query).sort({ createdAt: -1 });
  const enriched = [];
  for (const order of orders) {
    const fulfillment = await fulfillmentForOrder(order._id);
    if (params.ready === 'true' && fulfillment.totals.availableQuantity <= 0) continue;
    enriched.push({ ...order.toObject(), fulfillment: { items: fulfillment.items, totals: fulfillment.totals } });
  }
  const total = enriched.length;
  return { items: enriched.slice((page - 1) * limit, page * limit), pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
}

export async function listShipments(params = {}) {
  const page = Math.max(Number(params.page) || 1, 1);
  const limit = Math.min(Math.max(Number(params.limit) || 30, 1), 100);
  const query = {};
  if (params.status && params.status !== 'ALL') query.status = params.status;
  if (params.q) {
    const pattern = new RegExp(String(params.q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const orders = await Order.find({ $or: [{ orderNumber: pattern }, { 'customerSnapshot.name': pattern }, { 'customerSnapshot.companyName': pattern }] }).select('_id');
    query.$or = [{ shipmentNumber: pattern }, { trackingNumber: pattern }, { courier: pattern }, { order: { $in: orders.map((item) => item._id) } }];
  }
  const [shipments, total] = await Promise.all([
    Shipment.find(query).populate('order', 'orderNumber status paymentStatus shippingStatus customerSnapshot').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Shipment.countDocuments(query)
  ]);
  return { items: shipments, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
}

export async function getShipment(identifier) {
  const query = mongoose.isValidObjectId(identifier) ? { _id: identifier } : { shipmentNumber: String(identifier || '').trim().toUpperCase() };
  const shipment = await Shipment.findOne(query).populate('order', 'orderNumber status paymentStatus manufacturingStatus shippingStatus customerSnapshot shippingAddressSnapshot');
  if (!shipment) throw new ApiError(404, 'Shipment not found.');
  return shipment;
}

export async function getShippingOrder(identifier) {
  const query = mongoose.isValidObjectId(identifier) ? { _id: identifier } : { orderNumber: String(identifier || '').trim().toUpperCase() };
  const order = await Order.findOne(query);
  if (!order) throw new ApiError(404, 'Order not found.');
  const fulfillment = await fulfillmentForOrder(order._id);
  return { ...order.toObject(), fulfillment: { items: fulfillment.items, totals: fulfillment.totals }, shipments: fulfillment.shipments };
}

export async function createShipmentForOrder(identifier, staff, payload = {}) {
  const query = mongoose.isValidObjectId(identifier) ? { _id: identifier } : { orderNumber: String(identifier || '').trim().toUpperCase() };
  const order = await Order.findOne(query);
  orderEligible(order);
  const requested = Array.isArray(payload.items) ? payload.items : [];
  if (!requested.length) throw new ApiError(400, 'Select at least one quantity to ship.');

  const fulfillment = await fulfillmentForOrder(order._id);
  const byItem = new Map(fulfillment.items.map((row) => [String(row.orderItemId), row]));
  const shipmentItems = [];
  const seenOrderItems = new Set();
  for (const requestedItem of requested) {
    const requestedKey = String(requestedItem.orderItemId || '');
    if (seenOrderItems.has(requestedKey)) throw new ApiError(400, 'Each order item may appear only once in a shipment request.');
    seenOrderItems.add(requestedKey);
    const row = byItem.get(requestedKey);
    if (!row) throw new ApiError(400, 'One selected order item is invalid.');
    const quantity = Number(requestedItem.quantity);
    if (!Number.isInteger(quantity) || quantity <= 0) throw new ApiError(400, 'Shipment quantities must be positive whole numbers.');
    if (quantity > row.availableQuantity) throw new ApiError(409, `${row.productSnapshot.name} only has ${row.availableQuantity} quality-passed unallocated unit(s) available to ship.`);
    if (!row.manufacturingJobId) throw new ApiError(409, `${row.productSnapshot.name} does not have a manufacturing job yet.`);
    shipmentItems.push({
      orderItem: row.orderItemId,
      manufacturingJob: row.manufacturingJobId,
      product: row.productId,
      productSnapshot: { name: row.productSnapshot.name, sku: row.productSnapshot.sku || '' },
      quantity
    });
  }

  const shipment = await Shipment.create({
    shipmentNumber: shipmentNumber(order.orderNumber),
    order: order._id,
    customer: order.customer,
    status: 'READY_TO_SHIP',
    items: shipmentItems,
    shippingAddressSnapshot: order.shippingAddressSnapshot,
    courier: String(payload.courier || '').trim(),
    trackingNumber: String(payload.trackingNumber || '').trim(),
    shippingCost: Math.max(Number(payload.shippingCost || 0), 0),
    publicNote: String(payload.publicNote || '').trim(),
    internalNote: String(payload.internalNote || '').trim(),
    history: [{ from: null, to: 'READY_TO_SHIP', note: 'Shipment created from quality-passed quantities.', byUser: staff._id, byRole: staff.role, at: new Date() }]
  });
  await syncOrderShippingStatus(order._id, staff, 'Shipment created and ready for dispatch.');
  return getShipment(shipment._id);
}

export async function updateShipmentDetails(identifier, staff, payload = {}) {
  const shipment = await Shipment.findById(identifier);
  if (!shipment) throw new ApiError(404, 'Shipment not found.');
  if (['DELIVERED', 'RETURNED', 'CANCELLED'].includes(shipment.status)) throw new ApiError(409, 'Closed shipments cannot be edited.');
  if (payload.courier !== undefined) shipment.courier = String(payload.courier || '').trim();
  if (payload.trackingNumber !== undefined) shipment.trackingNumber = String(payload.trackingNumber || '').trim();
  if (payload.shippingCost !== undefined) {
    const amount = Number(payload.shippingCost);
    if (!Number.isFinite(amount) || amount < 0) throw new ApiError(400, 'Shipping cost must be zero or a positive amount.');
    shipment.shippingCost = amount;
  }
  if (payload.publicNote !== undefined) shipment.publicNote = String(payload.publicNote || '').trim();
  if (payload.internalNote !== undefined) shipment.internalNote = String(payload.internalNote || '').trim();
  addHistory(shipment, shipment.status, shipment.status, staff, 'Shipment details updated.');
  await shipment.save();
  return getShipment(shipment._id);
}

export async function transitionShipment(identifier, staff, nextStatus, note = '') {
  const shipment = await Shipment.findById(identifier);
  if (!shipment) throw new ApiError(404, 'Shipment not found.');
  const order = await Order.findById(shipment.order);
  orderEligible(order);
  const next = String(nextStatus || '').trim().toUpperCase();
  if (!canTransitionShipment(shipment.status, next)) throw new ApiError(409, `Shipment cannot move from ${shipment.status} to ${next}.`);
  if (next === 'SHIPPED' && (!shipment.courier || !shipment.trackingNumber)) throw new ApiError(409, 'Courier and tracking number are required before dispatch.');

  const previous = shipment.status;
  shipment.status = next;
  const now = new Date();
  if (next === 'SHIPPED' && !shipment.dispatchDate) shipment.dispatchDate = now;
  if (next === 'DELIVERED') shipment.deliveryDate = now;
  if (next === 'FAILED') shipment.failedAt = now;
  if (next === 'RETURNED') shipment.returnedAt = now;
  if (next === 'CANCELLED') shipment.cancelledAt = now;
  addHistory(shipment, previous, next, staff, note || `Shipment moved to ${next.replaceAll('_', ' ')}.`);
  await shipment.save();
  await syncOrderShippingStatus(order._id, staff, note);
  return getShipment(shipment._id);
}

export async function cancelReadyShipmentsForOrder(orderId, staff = null, note = 'Linked order was cancelled.') {
  const shipments = await Shipment.find({ order: orderId, status: 'READY_TO_SHIP' });
  for (const shipment of shipments) {
    shipment.status = 'CANCELLED';
    shipment.cancelledAt = new Date();
    addHistory(shipment, 'READY_TO_SHIP', 'CANCELLED', staff, note);
    await shipment.save();
  }
  if (shipments.length) await syncOrderShippingStatus(orderId, staff, note);
  return shipments.length;
}
