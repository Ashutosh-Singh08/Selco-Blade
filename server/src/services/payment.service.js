import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { Order } from '../models/Order.js';
import { PaymentAttempt } from '../models/PaymentAttempt.js';
import { Payment } from '../models/Payment.js';
import { Refund } from '../models/Refund.js';
import { WebhookEvent } from '../models/WebhookEvent.js';
import { ApiError } from '../utils/ApiError.js';
import { applyPaymentSuccessTransition } from '../utils/orderRules.js';
import { fromSubunits, paymentAttemptStatus, refundStatus, toSubunits, verifyRazorpayPaymentSignature, verifyRazorpayWebhookSignature } from '../utils/paymentRules.js';
import { syncManufacturingJobsForOrder } from './manufacturing.service.js';
import { ensureOnlineInvoiceForOrder } from './invoice.service.js';
import { createRazorpayOrder, createRazorpayRefund, fetchRazorpayOrderPayments, fetchRazorpayPayment, fetchRazorpayRefund, getRazorpayPublicConfig } from './razorpay.service.js';

function addHistory(order, kind, from, to, note = '', byUser = null, byRole = 'SYSTEM') {
  if (from === to) return;
  order.statusHistory.push({ kind, from, to, note, byUser, byRole, at: new Date() });
}

function orderQuery(identifier) {
  return mongoose.isValidObjectId(identifier)
    ? { _id: identifier }
    : { orderNumber: String(identifier || '').trim().toUpperCase() };
}

async function customerOrder(userId, identifier) {
  const order = await Order.findOne({ ...orderQuery(identifier), customer: userId });
  if (!order) throw new ApiError(404, 'Order not found.');
  return order;
}

async function anyOrder(identifier) {
  const order = await Order.findOne(orderQuery(identifier));
  if (!order) throw new ApiError(404, 'Order not found.');
  return order;
}

function expectedPayment(order) {
  return {
    amountSubunits: toSubunits(order.totals.grandTotal),
    currency: String(order.totals.currency || 'INR').toUpperCase()
  };
}

async function nextAttemptNumber(orderId) {
  const latest = await PaymentAttempt.findOne({ order: orderId }).sort({ attemptNumber: -1 }).select('attemptNumber');
  return (latest?.attemptNumber || 0) + 1;
}

async function findOrCreateAttemptForPayment(order, entity, source) {
  let attempt = await PaymentAttempt.findOne({ razorpayPaymentId: entity.id });
  if (attempt) return attempt;

  attempt = await PaymentAttempt.findOne({
    order: order._id,
    razorpayOrderId: entity.order_id,
    $or: [{ razorpayPaymentId: { $exists: false } }, { razorpayPaymentId: null }, { razorpayPaymentId: '' }]
  }).sort({ createdAt: -1 });

  if (!attempt) {
    attempt = new PaymentAttempt({
      order: order._id,
      customer: order.customer,
      attemptNumber: await nextAttemptNumber(order._id),
      razorpayOrderId: entity.order_id,
      amountSubunits: Number(entity.amount),
      currency: String(entity.currency || order.totals.currency || 'INR').toUpperCase(),
      source
    });
  }

  attempt.razorpayPaymentId = entity.id;
  return attempt;
}

function applyEntityToAttempt(attempt, entity, { signatureVerified = false, source = 'RECONCILIATION' } = {}) {
  attempt.status = paymentAttemptStatus(entity.status, entity.captured);
  attempt.providerStatus = entity.status || '';
  attempt.signatureVerified = attempt.signatureVerified || Boolean(signatureVerified);
  attempt.method = entity.method || '';
  attempt.captured = Boolean(entity.captured || entity.status === 'captured');
  attempt.feeSubunits = Number(entity.fee || 0);
  attempt.taxSubunits = Number(entity.tax || 0);
  attempt.errorCode = entity.error_code || '';
  attempt.errorDescription = entity.error_description || '';
  attempt.errorReason = entity.error_reason || '';
  attempt.source = source;
  attempt.providerCreatedAt = entity.created_at ? new Date(Number(entity.created_at) * 1000) : attempt.providerCreatedAt;
  attempt.lastSyncedAt = new Date();
}

async function capturedPaymentRecord(order, attempt, entity) {
  let payment = await Payment.findOne({ razorpayPaymentId: entity.id });
  if (payment) {
    payment.method = entity.method || payment.method;
    payment.lastSyncedAt = new Date();
    await payment.save();
    return { payment, isNew: false };
  }

  const existingCaptured = await Payment.findOne({ order: order._id, isDuplicateForOrder: false });
  const isDuplicate = Boolean(existingCaptured && existingCaptured.razorpayPaymentId !== entity.id);
  const capturedAfterCancellation = order.status === 'CANCELLED';

  payment = await Payment.create({
    order: order._id,
    customer: order.customer,
    attempt: attempt._id,
    razorpayOrderId: entity.order_id,
    razorpayPaymentId: entity.id,
    amountSubunits: Number(entity.amount),
    currency: String(entity.currency || 'INR').toUpperCase(),
    status: 'CAPTURED',
    method: entity.method || '',
    capturedAt: entity.created_at ? new Date(Number(entity.created_at) * 1000) : new Date(),
    isDuplicateForOrder: isDuplicate,
    requiresReview: isDuplicate || capturedAfterCancellation,
    reviewReason: isDuplicate
      ? 'A second captured payment was detected for the same Selco order. Accounts review/refund is required.'
      : capturedAfterCancellation
        ? 'Payment was captured after the Selco order had already been cancelled. Refund review is required.'
        : '',
    lastSyncedAt: new Date()
  });
  return { payment, isNew: true };
}

async function processCaptured(order, attempt, entity, source) {
  const expected = expectedPayment(order);
  const amountMismatch = Number(entity.amount) !== expected.amountSubunits || String(entity.currency || '').toUpperCase() !== expected.currency;
  if (amountMismatch) {
    attempt.errorCode = 'AMOUNT_MISMATCH';
    attempt.errorDescription = 'Captured payment did not match the order amount/currency.';
    await attempt.save();
    let payment = await Payment.findOne({ razorpayPaymentId: entity.id });
    if (!payment) {
      payment = await Payment.create({
        order: order._id,
        customer: order.customer,
        attempt: attempt._id,
        razorpayOrderId: entity.order_id,
        razorpayPaymentId: entity.id,
        amountSubunits: Number(entity.amount),
        currency: String(entity.currency || 'INR').toUpperCase(),
        status: 'CAPTURED',
        method: entity.method || '',
        capturedAt: entity.created_at ? new Date(Number(entity.created_at) * 1000) : new Date(),
        isDuplicateForOrder: true,
        requiresReview: true,
        reviewReason: `Captured payment amount/currency did not match ${order.orderNumber}; order was not marked paid.`,
        lastSyncedAt: new Date()
      });
      addHistory(order, 'PAYMENT_REVIEW', null, 'AMOUNT_MISMATCH', 'Captured Razorpay payment did not match the internal order total; Accounts review is required.', null, source);
      await order.save();
    }
    if (source === 'CHECKOUT') throw new ApiError(409, 'Razorpay payment amount does not match this order. Selco Accounts must review it.');
    return payment;
  }

  const { payment, isNew } = await capturedPaymentRecord(order, attempt, entity);

  if (payment.isDuplicateForOrder) {
    if (isNew) {
      addHistory(order, 'PAYMENT_REVIEW', null, 'DUPLICATE_CAPTURED', 'A duplicate captured payment was detected; order state was not advanced.', null, source);
      await order.save();
    }
    return payment;
  }

  if (order.status === 'CANCELLED') {
    if (!['REFUNDED', 'PARTIALLY_REFUNDED'].includes(order.paymentStatus)) {
      const previousPayment = order.paymentStatus;
      order.paymentStatus = 'PAID';
      order.cancellation.refundRequired = true;
      addHistory(order, 'PAYMENT', previousPayment, 'PAID', 'Payment captured after cancellation; refund is required.', null, source);
      await order.save();
    }
    return payment;
  }

  if (!['PAID', 'REFUNDED', 'PARTIALLY_REFUNDED'].includes(order.paymentStatus)) {
    applyPaymentSuccessTransition(order, {
      note: source === 'WEBHOOK' ? 'Razorpay confirmed captured payment by webhook.' : 'Razorpay payment was verified server-side.',
      byRole: source
    });
    await order.save();
    await syncManufacturingJobsForOrder(order._id);
    try {
      await ensureOnlineInvoiceForOrder(order._id);
    } catch (invoiceError) {
      console.error(`[invoice] automatic invoice generation failed for ${order.orderNumber}:`, invoiceError.message);
    }
  }
  return payment;
}

export async function processPaymentEntity(entity, { source = 'RECONCILIATION', signatureVerified = false } = {}) {
  if (!entity?.id || !entity?.order_id) return { ignored: true, reason: 'Payment has no Razorpay order id.' };
  const attemptByOrder = await PaymentAttempt.findOne({ razorpayOrderId: entity.order_id }).sort({ createdAt: -1 });
  if (!attemptByOrder) return { ignored: true, reason: 'Razorpay order is not linked to a Selco payment attempt.' };
  const order = await Order.findById(attemptByOrder.order);
  if (!order) return { ignored: true, reason: 'Linked Selco order no longer exists.' };

  const attempt = await findOrCreateAttemptForPayment(order, entity, source);
  applyEntityToAttempt(attempt, entity, { signatureVerified, source });
  await attempt.save();

  if (attempt.status === 'CAPTURED') {
    const payment = await processCaptured(order, attempt, entity, source);
    return { order, attempt, payment, ignored: false };
  }

  if (attempt.status === 'AUTHORIZED' && !['PAID', 'REFUNDED', 'PARTIALLY_REFUNDED'].includes(order.paymentStatus) && order.status !== 'CANCELLED') {
    const previous = order.paymentStatus;
    order.paymentStatus = 'PROCESSING';
    addHistory(order, 'PAYMENT', previous, 'PROCESSING', 'Razorpay reports the payment as authorised; capture confirmation is still required.', null, source);
    await order.save();
  }

  if (attempt.status === 'FAILED' && !['PAID', 'REFUNDED', 'PARTIALLY_REFUNDED'].includes(order.paymentStatus) && order.status !== 'CANCELLED') {
    const authorizedExists = await PaymentAttempt.exists({ order: order._id, status: { $in: ['AUTHORIZED', 'CAPTURED'] } });
    if (!authorizedExists) {
      const previous = order.paymentStatus;
      order.paymentStatus = 'FAILED';
      addHistory(order, 'PAYMENT', previous, 'FAILED', entity.error_description || 'Razorpay reported a failed payment attempt.', null, source);
      await order.save();
    }
  }

  return { order, attempt, payment: null, ignored: false };
}

export async function startCustomerPayment(user, identifier, payload = {}) {
  const order = await customerOrder(user._id, identifier);
  if (order.status === 'CANCELLED') throw new ApiError(409, 'Cancelled orders cannot be paid.');
  if (order.status === 'COMPLETED') throw new ApiError(409, 'Completed orders cannot start a new payment.');
  if (['PAID', 'REFUNDED', 'PARTIALLY_REFUNDED'].includes(order.paymentStatus)) throw new ApiError(409, 'This order has already been paid.');

  const clientRequestKey = String(payload.clientRequestKey || '').trim();
  if (clientRequestKey.length < 12 || clientRequestKey.length > 120) throw new ApiError(400, 'A valid payment request key is required.');

  const existing = await PaymentAttempt.findOne({ order: order._id, clientRequestKey });
  if (existing) {
    const { keyId } = getRazorpayPublicConfig();
    return { order, attempt: existing, checkout: { keyId, orderId: existing.razorpayOrderId, amount: existing.amountSubunits, currency: existing.currency } };
  }

  const expected = expectedPayment(order);
  const providerOrder = await createRazorpayOrder({
    amount: expected.amountSubunits,
    currency: expected.currency,
    receipt: order.orderNumber,
    notes: {
      selco_order_number: order.orderNumber,
      selco_order_id: String(order._id),
      customer_id: String(user._id)
    }
  });

  const attempt = await PaymentAttempt.create({
    order: order._id,
    customer: user._id,
    attemptNumber: await nextAttemptNumber(order._id),
    clientRequestKey,
    razorpayOrderId: providerOrder.id,
    amountSubunits: Number(providerOrder.amount),
    currency: String(providerOrder.currency || expected.currency).toUpperCase(),
    status: 'CREATED',
    providerStatus: providerOrder.status || 'created',
    source: 'CHECKOUT',
    providerCreatedAt: providerOrder.created_at ? new Date(Number(providerOrder.created_at) * 1000) : new Date(),
    lastSyncedAt: new Date()
  });

  const { keyId } = getRazorpayPublicConfig();
  return {
    order,
    attempt,
    checkout: {
      keyId,
      orderId: providerOrder.id,
      amount: Number(providerOrder.amount),
      currency: String(providerOrder.currency || expected.currency).toUpperCase(),
      name: 'Selco Blade Industries',
      description: `Payment for ${order.orderNumber}`,
      prefill: { name: order.customerSnapshot.name, email: order.customerSnapshot.email, contact: order.customerSnapshot.phone || '' }
    }
  };
}

export async function verifyCustomerPayment(user, identifier, payload = {}) {
  const order = await customerOrder(user._id, identifier);
  const razorpayOrderId = String(payload.razorpay_order_id || '').trim();
  const razorpayPaymentId = String(payload.razorpay_payment_id || '').trim();
  const signature = String(payload.razorpay_signature || '').trim();
  const attempt = await PaymentAttempt.findOne({ order: order._id, customer: user._id, razorpayOrderId });
  if (!attempt) throw new ApiError(404, 'Payment attempt not found.');

  const secret = String(process.env.RAZORPAY_KEY_SECRET || '').trim();
  if (!secret) throw new ApiError(503, 'Razorpay server secret is not configured.');
  if (!verifyRazorpayPaymentSignature({ razorpayOrderId, razorpayPaymentId, signature, secret })) {
    throw new ApiError(400, 'Razorpay payment signature verification failed. The order was not marked paid.');
  }

  const entity = await fetchRazorpayPayment(razorpayPaymentId);
  if (entity.order_id !== razorpayOrderId) throw new ApiError(409, 'Razorpay payment is linked to a different provider order.');
  const result = await processPaymentEntity(entity, { source: 'CHECKOUT', signatureVerified: true });
  return getCustomerPaymentSummary(user._id, order.orderNumber, { reconciledResult: result });
}

async function recomputeOrderFromAttempts(order) {
  if (['PAID', 'REFUNDED', 'PARTIALLY_REFUNDED'].includes(order.paymentStatus)) return order;
  const statuses = await PaymentAttempt.distinct('status', { order: order._id });
  let next = 'PENDING';
  if (statuses.includes('CAPTURED')) return order;
  if (statuses.includes('AUTHORIZED') || statuses.includes('PROCESSING')) next = 'PROCESSING';
  else if (statuses.includes('FAILED')) next = 'FAILED';
  if (order.status !== 'CANCELLED' && order.paymentStatus !== next) {
    const previous = order.paymentStatus;
    order.paymentStatus = next;
    addHistory(order, 'PAYMENT', previous, next, 'Payment status reconciled against Razorpay.', null, 'RECONCILIATION');
    await order.save();
  }
  return order;
}

export async function reconcileOrderPayments(order) {
  const attempts = await PaymentAttempt.find({ order: order._id }).sort({ createdAt: 1 });
  const providerOrderIds = [...new Set(attempts.map((item) => item.razorpayOrderId).filter(Boolean))];
  for (const razorpayOrderId of providerOrderIds) {
    const payload = await fetchRazorpayOrderPayments(razorpayOrderId);
    for (const entity of payload?.items || []) await processPaymentEntity(entity, { source: 'RECONCILIATION' });
  }
  const fresh = await Order.findById(order._id);
  await recomputeOrderFromAttempts(fresh);
  return fresh;
}

function serializeAttempt(item) {
  return { ...item.toObject(), amount: fromSubunits(item.amountSubunits) };
}
function serializePayment(item) {
  return { ...item.toObject(), amount: fromSubunits(item.amountSubunits), amountRefunded: fromSubunits(item.amountRefundedSubunits) };
}
function serializeRefund(item) {
  return { ...item.toObject(), amount: fromSubunits(item.amountSubunits) };
}

async function paymentBundle(order) {
  const [attempts, payments, refunds] = await Promise.all([
    PaymentAttempt.find({ order: order._id }).sort({ createdAt: -1 }),
    Payment.find({ order: order._id }).sort({ createdAt: -1 }),
    Refund.find({ order: order._id }).sort({ createdAt: -1 })
  ]);
  return {
    order: order.toObject(),
    attempts: attempts.map(serializeAttempt),
    payments: payments.map(serializePayment),
    refunds: refunds.map(serializeRefund)
  };
}

export async function getCustomerPaymentSummary(userId, identifier) {
  return paymentBundle(await customerOrder(userId, identifier));
}

export async function reconcileCustomerPayment(userId, identifier) {
  const order = await customerOrder(userId, identifier);
  await reconcileOrderPayments(order);
  return paymentBundle(await customerOrder(userId, identifier));
}

async function syncPaymentRefundState(payment) {
  const completed = await Refund.aggregate([
    { $match: { payment: payment._id, status: 'COMPLETED' } },
    { $group: { _id: null, amount: { $sum: '$amountSubunits' } } }
  ]);
  const amountRefunded = Number(completed[0]?.amount || 0);
  payment.amountRefundedSubunits = amountRefunded;
  payment.status = amountRefunded >= payment.amountSubunits ? 'REFUNDED' : amountRefunded > 0 ? 'PARTIALLY_REFUNDED' : 'CAPTURED';
  payment.lastSyncedAt = new Date();
  await payment.save();

  if (!payment.isDuplicateForOrder) {
    const order = await Order.findById(payment.order);
    if (order) {
      const next = payment.status === 'REFUNDED' ? 'REFUNDED' : payment.status === 'PARTIALLY_REFUNDED' ? 'PARTIALLY_REFUNDED' : 'PAID';
      if (order.paymentStatus !== next) {
        const previous = order.paymentStatus;
        order.paymentStatus = next;
        if (next === 'REFUNDED' && order.cancellation?.refundRequired) order.cancellation.refundRequired = false;
        addHistory(order, 'PAYMENT', previous, next, `Refund reconciliation updated payment state to ${next}.`, null, 'RECONCILIATION');
        await order.save();
      }
    }
  }
}

export async function processRefundEntity(entity, { source = 'WEBHOOK' } = {}) {
  if (!entity?.id || !entity?.payment_id) return { ignored: true, reason: 'Refund has no payment id.' };
  const payment = await Payment.findOne({ razorpayPaymentId: entity.payment_id });
  if (!payment) return { ignored: true, reason: 'Refund payment is not linked to Selco.' };

  let refund = await Refund.findOne({ razorpayRefundId: entity.id });
  if (!refund) {
    refund = new Refund({
      order: payment.order,
      payment: payment._id,
      amountSubunits: Number(entity.amount),
      currency: String(entity.currency || payment.currency || 'INR').toUpperCase(),
      reason: 'Refund created outside the Selco admin flow or received first via webhook.',
      idempotencyKey: `external_${entity.id}`,
      razorpayRefundId: entity.id
    });
  }
  refund.razorpayStatus = entity.status || '';
  refund.status = refundStatus(entity.status);
  refund.failureReason = entity.status === 'failed' ? 'Razorpay reported refund failure.' : '';
  refund.completedAt = refund.status === 'COMPLETED' ? new Date() : null;
  refund.lastSyncedAt = new Date();
  await refund.save();
  await syncPaymentRefundState(payment);
  return { refund, payment, ignored: false, source };
}

export async function handleRazorpayWebhook(rawBody, headers) {
  const signature = String(headers['x-razorpay-signature'] || '').trim();
  const secret = String(process.env.RAZORPAY_WEBHOOK_SECRET || '').trim();
  if (!secret) throw new ApiError(503, 'Razorpay webhook secret is not configured.');
  if (!verifyRazorpayWebhookSignature(rawBody, signature, secret)) throw new ApiError(400, 'Invalid Razorpay webhook signature.');

  let payload;
  try { payload = JSON.parse(rawBody.toString('utf8')); }
  catch { throw new ApiError(400, 'Webhook payload is not valid JSON.'); }

  const hash = crypto.createHash('sha256').update(rawBody).digest('hex');
  const eventId = String(headers['x-razorpay-event-id'] || `fallback-${hash}`).trim();
  let record = await WebhookEvent.findOne({ eventId });
  if (record && record.bodySha256 !== hash) throw new ApiError(409, 'Razorpay event id was reused with a different payload.');
  if (record && ['PROCESSED', 'IGNORED'].includes(record.status)) return { duplicate: true, status: record.status, eventType: record.eventType };
  if (!record) {
    try {
      record = await WebhookEvent.create({ eventId, eventType: payload.event || 'unknown', bodySha256: hash, signatureVerified: true });
    } catch (error) {
      if (error.code !== 11000) throw error;
      record = await WebhookEvent.findOne({ eventId });
      if (record && ['PROCESSED', 'IGNORED'].includes(record.status)) return { duplicate: true, status: record.status, eventType: record.eventType };
    }
  }

  try {
    const eventType = payload.event || 'unknown';
    const paymentEntity = payload?.payload?.payment?.entity;
    const refundEntity = payload?.payload?.refund?.entity;
    let result = { ignored: true };
    if (['payment.authorized', 'payment.captured', 'payment.failed', 'order.paid'].includes(eventType) && paymentEntity) {
      result = await processPaymentEntity(paymentEntity, { source: 'WEBHOOK' });
    } else if (['refund.created', 'refund.processed', 'refund.failed'].includes(eventType) && refundEntity) {
      result = await processRefundEntity(refundEntity, { source: 'WEBHOOK' });
    }
    record.status = result.ignored ? 'IGNORED' : 'PROCESSED';
    record.processedAt = new Date();
    record.processingError = '';
    await record.save();
    return { duplicate: false, status: record.status, eventType };
  } catch (error) {
    record.status = 'FAILED';
    record.processingError = error.message;
    record.processedAt = new Date();
    await record.save();
    throw error;
  }
}

export async function listAdminPaymentOrders(queryParams = {}) {
  const page = Math.max(Number(queryParams.page) || 1, 1);
  const limit = Math.min(Math.max(Number(queryParams.limit) || 30, 1), 100);
  const query = {};
  if (queryParams.paymentStatus && queryParams.paymentStatus !== 'ALL') query.paymentStatus = queryParams.paymentStatus;
  if (queryParams.q) {
    const pattern = new RegExp(String(queryParams.q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    query.$or = [{ orderNumber: pattern }, { 'customerSnapshot.name': pattern }, { 'customerSnapshot.email': pattern }, { 'customerSnapshot.companyName': pattern }];
  }
  const [orders, total] = await Promise.all([
    Order.find(query).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Order.countDocuments(query)
  ]);
  const items = await Promise.all(orders.map(async (order) => {
    const [attemptCount, paymentCount, refundCount, reviewCount] = await Promise.all([
      PaymentAttempt.countDocuments({ order: order._id }),
      Payment.countDocuments({ order: order._id }),
      Refund.countDocuments({ order: order._id }),
      Payment.countDocuments({ order: order._id, requiresReview: true })
    ]);
    return { ...order.toObject(), paymentActivity: { attemptCount, paymentCount, refundCount, reviewCount } };
  }));
  return { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
}

export async function getAdminPaymentOrder(identifier) {
  return paymentBundle(await anyOrder(identifier));
}

export async function reconcileAdminPaymentOrder(identifier) {
  const order = await anyOrder(identifier);
  await reconcileOrderPayments(order);
  return paymentBundle(await anyOrder(identifier));
}

function refundIdempotencyKey() {
  return `selco_refund_${crypto.randomBytes(12).toString('hex')}`;
}

async function refundableAmount(payment) {
  const reserved = await Refund.aggregate([
    { $match: { payment: payment._id, status: { $in: ['REQUESTED', 'PROCESSING', 'COMPLETED'] } } },
    { $group: { _id: null, amount: { $sum: '$amountSubunits' } } }
  ]);
  return Math.max(payment.amountSubunits - Number(reserved[0]?.amount || 0), 0);
}

export async function createAdminRefund(identifier, staff, payload = {}) {
  const order = await anyOrder(identifier);
  const payment = payload.paymentId
    ? await Payment.findOne({ _id: payload.paymentId, order: order._id })
    : await Payment.findOne({ order: order._id, isDuplicateForOrder: false, status: { $in: ['CAPTURED', 'PARTIALLY_REFUNDED'] } }).sort({ createdAt: 1 });
  if (!payment) throw new ApiError(409, 'No captured payment is available for refund.');

  const available = await refundableAmount(payment);
  if (available <= 0) throw new ApiError(409, 'This payment has no refundable balance.');
  const requested = payload.amount === undefined || payload.amount === null || payload.amount === '' ? available : toSubunits(payload.amount);
  if (requested > available) throw new ApiError(409, `Refund exceeds the available balance of ₹${fromSubunits(available).toFixed(2)}.`);
  const reason = String(payload.reason || '').trim();
  if (reason.length < 3) throw new ApiError(400, 'Refund reason is required.');

  const idempotencyKey = refundIdempotencyKey();
  const refund = new Refund({
    order: order._id,
    payment: payment._id,
    requestedBy: staff._id,
    approvedBy: staff._id,
    amountSubunits: requested,
    currency: payment.currency,
    reason,
    status: 'REQUESTED',
    idempotencyKey,
    requestedAt: new Date()
  });
  refund.providerReceipt = `SEL-${order.orderNumber}-${String(refund._id).slice(-8)}`.slice(0, 40);
  await refund.save();

  try {
    const entity = await createRazorpayRefund(payment.razorpayPaymentId, {
      amount: requested,
      speed: 'normal',
      receipt: refund.providerReceipt,
      notes: { selco_order_number: order.orderNumber, reason: reason.slice(0, 500) }
    }, idempotencyKey);
    refund.razorpayRefundId = entity.id;
    refund.razorpayStatus = entity.status || '';
    refund.status = refundStatus(entity.status);
    refund.completedAt = refund.status === 'COMPLETED' ? new Date() : null;
    refund.lastSyncedAt = new Date();
    await refund.save();
    await syncPaymentRefundState(payment);
    return paymentBundle(await anyOrder(order._id));
  } catch (error) {
    const providerStatus = error?.details?.providerHttpStatus;
    refund.status = providerStatus && providerStatus < 500 ? 'FAILED' : 'PROCESSING';
    refund.failureReason = error.message;
    refund.lastSyncedAt = new Date();
    await refund.save();
    throw error;
  }
}

export async function reconcileAdminRefund(refundId) {
  if (!mongoose.isValidObjectId(refundId)) throw new ApiError(400, 'Invalid refund id.');
  const refund = await Refund.findById(refundId).populate('payment');
  if (!refund) throw new ApiError(404, 'Refund not found.');
  if (!refund.razorpayRefundId) throw new ApiError(409, 'This refund does not have a Razorpay refund id yet.');
  const entity = await fetchRazorpayRefund(refund.payment.razorpayPaymentId, refund.razorpayRefundId);
  await processRefundEntity(entity, { source: 'RECONCILIATION' });
  return paymentBundle(await anyOrder(refund.order));
}

export async function retryAdminRefund(refundId) {
  if (!mongoose.isValidObjectId(refundId)) throw new ApiError(400, 'Invalid refund id.');
  const refund = await Refund.findById(refundId).populate('payment');
  if (!refund) throw new ApiError(404, 'Refund not found.');
  if (refund.status === 'COMPLETED') throw new ApiError(409, 'Refund is already completed.');
  if (!refund.providerReceipt) throw new ApiError(409, 'This refund was not initiated by Selco Payment Desk. Reconcile it instead of retrying it.');
  const order = await Order.findById(refund.order);
  if (!order) throw new ApiError(404, 'Refund order not found.');
  const entity = await createRazorpayRefund(refund.payment.razorpayPaymentId, {
    amount: refund.amountSubunits,
    speed: 'normal',
    receipt: refund.providerReceipt,
    notes: { selco_order_number: order.orderNumber, reason: refund.reason.slice(0, 500) }
  }, refund.idempotencyKey);
  refund.razorpayRefundId = entity.id;
  refund.razorpayStatus = entity.status || '';
  refund.status = refundStatus(entity.status);
  refund.failureReason = '';
  refund.completedAt = refund.status === 'COMPLETED' ? new Date() : null;
  refund.lastSyncedAt = new Date();
  await refund.save();
  await syncPaymentRefundState(refund.payment);
  return paymentBundle(await anyOrder(refund.order));
}
