import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { Address } from '../models/Address.js';
import { Cart } from '../models/Cart.js';
import { Order } from '../models/Order.js';
import { OrderItem } from '../models/OrderItem.js';
import { Invoice } from '../models/Invoice.js';
import { ProductSpecificationValue } from '../models/ProductSpecificationValue.js';
import { ApiError } from '../utils/ApiError.js';
import { customerCancellationOutcome, determineVerification, SHIPPED_STATUSES } from '../utils/orderRules.js';
import { calculateGst, calculateShipping, getCommerceConfiguration, roundMoney } from './commerce.service.js';
import { publicManufacturingForOrder, syncManufacturingJobsForOrder } from './manufacturing.service.js';
import { cancelReadyShipmentsForOrder, publicShippingForOrder } from './shipping.service.js';
import { sendNewOrderNotificationEmail } from './email.service.js';
import { ensureOnlineInvoiceForOrder } from './invoice.service.js';

function orderNumber() {
  const date = new Date().toISOString().slice(0, 10).replaceAll('-', '');
  return `SEL-O-${date}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

function isPurchasable(product) {
  return Boolean(
    product &&
    product.status === 'ACTIVE' &&
    ['STANDARD', 'BOTH'].includes(product.sellingMode) &&
    product.listedPrice?.amount !== null &&
    product.listedPrice?.amount !== undefined
  );
}

function addressSnapshot(address) {
  return {
    sourceAddressId: address._id,
    label: address.label || '',
    recipientName: address.recipientName,
    companyName: address.companyName || '',
    phone: address.phone,
    line1: address.line1,
    line2: address.line2 || '',
    city: address.city,
    state: address.state,
    postalCode: address.postalCode,
    country: address.country
  };
}

function customerSnapshot(user) {
  return {
    name: user.name,
    email: user.email,
    phone: user.phone || '',
    accountType: user.accountType,
    companyName: user.companyName || '',
    gstin: user.gstin || ''
  };
}

function specSnapshot(record) {
  return {
    definition: record.definition,
    name: record.definitionSnapshot.name,
    key: record.definitionSnapshot.key,
    valueType: record.definitionSnapshot.valueType,
    unit: record.definitionSnapshot.unit ?? null,
    numberValue: record.numberValue ?? null,
    textValue: record.textValue ?? null,
    booleanValue: record.booleanValue ?? null,
    measurementValue: record.measurementValue ?? { amount: null, unit: null }
  };
}

function serializeSpec(spec) {
  let value = null;
  if (spec.valueType === 'NUMBER') value = spec.numberValue;
  if (spec.valueType === 'TEXT' || spec.valueType === 'SELECT') value = spec.textValue;
  if (spec.valueType === 'BOOLEAN') value = spec.booleanValue;
  if (spec.valueType === 'MEASUREMENT') value = { amount: spec.measurementValue?.amount, unit: spec.measurementValue?.unit ?? spec.unit };
  return {
    definitionId: spec.definition,
    name: spec.name,
    key: spec.key,
    valueType: spec.valueType,
    unit: spec.unit,
    value
  };
}

async function getOwnedAddress(userId, addressId, label) {
  if (!mongoose.isValidObjectId(addressId)) throw new ApiError(400, `${label} address is required.`);
  const address = await Address.findOne({ _id: addressId, user: userId });
  if (!address) throw new ApiError(404, `${label} address not found.`);
  return address;
}

async function getCartForCheckout(userId) {
  const cart = await Cart.findOne({ user: userId }).populate({
    path: 'items.product',
    populate: { path: 'category', select: 'name slug status' }
  });
  if (!cart || !cart.items.length) throw new ApiError(400, 'Your cart is empty.');

  const invalid = [];
  const changes = [];
  const items = [];

  for (const cartItem of cart.items) {
    const product = cartItem.product;
    if (!isPurchasable(product)) {
      invalid.push(product?._id ? String(product._id) : 'deleted-product');
      continue;
    }

    const quantity = Number(cartItem.quantity);
    const moq = Math.max(Number(product.moq) || 1, 1);
    if (!Number.isInteger(quantity) || quantity < moq) {
      throw new ApiError(409, `${product.name} no longer satisfies its MOQ of ${moq}.`, { productId: String(product._id), moq });
    }

    const currentPrice = Number(product.listedPrice.amount);
    const previousPrice = Number(cartItem.unitPriceSnapshot);
    const priceChanged = Number.isFinite(previousPrice) && Math.abs(previousPrice - currentPrice) > 0.0001;
    const productChanged = cartItem.productUpdatedAtSnapshot && product.updatedAt
      ? new Date(cartItem.productUpdatedAtSnapshot).getTime() !== new Date(product.updatedAt).getTime()
      : false;

    if (priceChanged || productChanged) {
      changes.push({
        productId: String(product._id),
        name: product.name,
        previousUnitPrice: Number.isFinite(previousPrice) ? previousPrice : currentPrice,
        currentUnitPrice: currentPrice,
        priceChanged,
        productChanged
      });
    }

    items.push({
      product,
      quantity,
      unitPrice: currentPrice,
      lineSubtotal: roundMoney(currentPrice * quantity)
    });
  }

  if (invalid.length) {
    throw new ApiError(409, 'One or more cart products are no longer available.', { unavailableProductIds: invalid });
  }
  if (changes.length) {
    throw new ApiError(409, 'Your cart changed since you added these items. Review and accept the current product information before checkout.', { cartChanges: changes });
  }

  return { cart, items };
}

async function specificationGroups(items) {
  const records = await ProductSpecificationValue.find({ product: { $in: items.map((item) => item.product._id) } }).sort({ 'definitionSnapshot.name': 1 });
  const groups = new Map();
  for (const record of records) {
    const key = String(record.product);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(specSnapshot(record));
  }
  return groups;
}

export async function buildCheckout(user, payload) {
  const shippingAddress = await getOwnedAddress(user._id, payload.shippingAddressId, 'Shipping');
  const billingAddress = payload.billingAddressId
    ? await getOwnedAddress(user._id, payload.billingAddressId, 'Billing')
    : shippingAddress;

  const [{ cart, items }, configuration] = await Promise.all([
    getCartForCheckout(user._id),
    getCommerceConfiguration()
  ]);

  const currencies = [...new Set(items.map((item) => String(item.product.listedPrice?.currency || 'INR').toUpperCase()))];
  if (currencies.length !== 1 || currencies[0] !== configuration.currency) {
    throw new ApiError(409, 'Cart currency does not match the configured checkout currency.');
  }

  const subtotal = roundMoney(items.reduce((sum, item) => sum + item.lineSubtotal, 0));
  const totalQuantity = items.reduce((sum, item) => sum + item.quantity, 0);
  const shipping = await calculateShipping({ subtotal, totalQuantity });
  const discount = 0;
  const gst = calculateGst({
    subtotal,
    discount,
    shippingCharge: shipping.amount,
    shippingState: shippingAddress.state,
    configuration
  });
  const grandTotal = roundMoney(subtotal - discount + shipping.amount + gst.taxTotal);
  const verification = determineVerification(items, subtotal);
  const specs = await specificationGroups(items);

  return {
    cart,
    items: items.map((item) => ({
      product: item.product,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      lineSubtotal: item.lineSubtotal,
      specifications: specs.get(String(item.product._id)) || []
    })),
    customerSnapshot: customerSnapshot(user),
    billingAddressSnapshot: addressSnapshot(billingAddress),
    shippingAddressSnapshot: addressSnapshot(shippingAddress),
    totals: {
      currency: configuration.currency,
      subtotal,
      discount,
      shippingCharge: shipping.amount,
      taxableAmount: gst.taxableAmount,
      gstRate: gst.gstRate,
      cgst: gst.cgst,
      sgst: gst.sgst,
      igst: gst.igst,
      taxTotal: gst.taxTotal,
      grandTotal
    },
    taxSnapshot: {
      sellerState: gst.sellerState,
      placeOfSupplyState: gst.placeOfSupplyState,
      structure: gst.structure,
      shippingTaxable: gst.shippingTaxable
    },
    shippingRuleSnapshot: {
      ruleId: shipping.rule?._id || null,
      code: shipping.rule?.code || '',
      name: shipping.rule?.name || '',
      type: shipping.rule?.type || '',
      reason: shipping.reason || ''
    },
    manualVerification: verification,
    orderNotificationEmail: configuration.orderNotificationEmail || ''
  };
}

function publicCheckout(checkout) {
  return {
    items: checkout.items.map((item) => ({
      productId: String(item.product._id),
      slug: item.product.slug,
      name: item.product.name,
      category: item.product.category?.name || '',
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      lineSubtotal: item.lineSubtotal,
      currency: item.product.listedPrice?.currency || 'INR'
    })),
    customer: checkout.customerSnapshot,
    billingAddress: checkout.billingAddressSnapshot,
    shippingAddress: checkout.shippingAddressSnapshot,
    totals: checkout.totals,
    tax: checkout.taxSnapshot,
    shippingRule: checkout.shippingRuleSnapshot,
    manualVerification: {
      required: checkout.manualVerification.required,
      reasons: checkout.manualVerification.reasons,
      stage: checkout.manualVerification.required ? 'SELLER_REVIEW' : 'STANDARD_REVIEW'
    }
  };
}

export async function previewCheckout(user, payload) {
  return publicCheckout(await buildCheckout(user, payload));
}

async function populateOrder(order, { admin = false } = {}) {
  const doc = order?.populate ? order : await Order.findById(order);
  if (!doc) throw new ApiError(404, 'Order not found.');
  if (admin) await doc.populate('customer', 'name email phone accountType companyName gstin role status');
  const [items, manufacturingJobs, shipping, invoice] = await Promise.all([
    OrderItem.find({ order: doc._id }).sort({ createdAt: 1 }),
    publicManufacturingForOrder(doc._id),
    publicShippingForOrder(doc._id),
    admin
      ? Invoice.findOne({ order: doc._id, source: 'ONLINE_ORDER' })
          .select('_id invoiceNumber documentType status invoiceDate totals.grandTotal')
          .lean()
      : null
  ]);
  return {
    ...doc.toObject(),
    items: items.map((item) => ({
      ...item.toObject(),
      specifications: item.specifications.map(serializeSpec)
    })),
    manufacturingJobs,
    shipments: shipping.shipments,
    fulfillment: shipping.fulfillment,
    ...(admin ? { invoice: invoice || null } : {})
  };
}

export async function createOrderFromCart(user, payload) {
  const token = String(payload.checkoutToken || '').trim();
  if (token.length < 12 || token.length > 160) throw new ApiError(400, 'A valid checkout token is required.');

  const existing = await Order.findOne({ checkoutToken: token });
  if (existing) {
    if (String(existing.customer) !== String(user._id)) throw new ApiError(409, 'Checkout token is already in use.');
    return { order: await populateOrder(existing), reused: true };
  }

  const checkout = await buildCheckout(user, payload);
  const manualRequired = checkout.manualVerification.required;
  const order = await Order.create({
    orderNumber: orderNumber(),
    checkoutToken: token,
    customer: user._id,
    source: 'CART',
    customerSnapshot: checkout.customerSnapshot,
    billingAddressSnapshot: checkout.billingAddressSnapshot,
    shippingAddressSnapshot: checkout.shippingAddressSnapshot,
    status: 'PENDING',
    paymentStatus: 'PENDING',
    manufacturingStatus: 'NOT_STARTED',
    shippingStatus: 'NOT_READY',
    totals: checkout.totals,
    taxSnapshot: checkout.taxSnapshot,
    shippingRuleSnapshot: checkout.shippingRuleSnapshot,
    manualVerification: {
      required: manualRequired,
      status: manualRequired ? 'PENDING' : 'NOT_REQUIRED',
      reasons: checkout.manualVerification.reasons
    },
    sellerConfirmation: { status: 'PENDING', decision: 'NONE' },
    paymentTerms: { mode: 'UNDECIDED', method: 'UNSPECIFIED', paidAmount: 0 },
    sellerNotification: { status: 'PENDING', recipients: checkout.orderNotificationEmail ? [checkout.orderNotificationEmail] : [] },
    cancellation: { status: 'NONE', refundRequired: false },
    statusHistory: [
      { kind: 'ORDER', from: null, to: 'PENDING', note: 'Order received. Selco will contact the customer to confirm payment or pay-later terms before production.', byUser: user._id, byRole: user.role, at: new Date() }
    ]
  });

  try {
    await OrderItem.insertMany(checkout.items.map((item) => ({
      order: order._id,
      product: item.product._id,
      category: item.product.category?._id || item.product.category,
      productSnapshot: {
        name: item.product.name,
        sku: item.product.sku || '',
        slug: item.product.slug,
        sellingMode: item.product.sellingMode,
        categoryName: item.product.category?.name || '',
        categorySlug: item.product.category?.slug || ''
      },
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      currency: item.product.listedPrice?.currency || 'INR',
      lineSubtotal: item.lineSubtotal,
      moqSnapshot: Math.max(Number(item.product.moq) || 1, 1),
      manufacturingWorkflowSnapshot: item.product.manufacturingWorkflow?.length
        ? item.product.manufacturingWorkflow
        : ['MATERIAL_PREPARATION', 'IN_PRODUCTION', 'PROCESSING_JOINING', 'SHARPENING', 'QUALITY_CHECK', 'READY'],
      specifications: item.specifications
    })));
  } catch (error) {
    await order.deleteOne();
    throw error;
  }

  await Cart.updateOne({ user: user._id }, { $set: { items: [] } });
  let populated = await populateOrder(order);
  await sendSellerOrderNotification(order, populated, checkout.orderNotificationEmail);
  populated = await populateOrder(order);
  return { order: populated, reused: false };
}


async function sendSellerOrderNotification(order, populatedOrder = null, configuredRecipient = '') {
  const recipient = String(configuredRecipient || (await getCommerceConfiguration()).orderNotificationEmail || '').trim();
  order.sellerNotification.recipients = recipient ? recipient.split(/[;,]/).map((item) => item.trim()).filter(Boolean) : [];
  if (!recipient) {
    order.sellerNotification.status = 'SKIPPED';
    order.sellerNotification.error = 'Order notification email is not configured.';
    await order.save();
    return { skipped: true };
  }

  try {
    const result = await sendNewOrderNotificationEmail({ to: recipient, order: populatedOrder || await populateOrder(order, { admin: true }) });
    order.sellerNotification.status = result.provider === 'CONSOLE' ? 'CONSOLE' : 'SENT';
    order.sellerNotification.provider = result.provider || '';
    order.sellerNotification.providerMessageId = result.id || '';
    order.sellerNotification.sentAt = new Date();
    order.sellerNotification.error = '';
    order.sellerNotification.recipients = result.recipients || order.sellerNotification.recipients;
    await order.save();
    return result;
  } catch (error) {
    order.sellerNotification.status = 'FAILED';
    order.sellerNotification.error = String(error.message || 'Order notification email failed.').slice(0, 1200);
    await order.save();
    console.error(`[order-email] ${order.orderNumber}:`, error.message);
    return { failed: true, error: error.message };
  }
}

export async function resendSellerOrderNotification(identifier) {
  const order = await Order.findById(identifier);
  if (!order) throw new ApiError(404, 'Order not found.');
  const populated = await populateOrder(order, { admin: true });
  const result = await sendSellerOrderNotification(order, populated);
  return { order: await populateOrder(order, { admin: true }), delivery: result };
}

function validatePaymentMethod(value) {
  const method = String(value || 'UNSPECIFIED').trim().toUpperCase();
  if (!['UNSPECIFIED', 'UPI', 'BANK_TRANSFER', 'CASH', 'OTHER'].includes(method)) throw new ApiError(400, 'Invalid payment method.');
  return method;
}

function parseOptionalDate(value, label) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new ApiError(400, `${label} is not a valid date.`);
  return date;
}

export async function applySellerOrderDecision(identifier, staff, payload = {}) {
  const order = await Order.findById(identifier);
  if (!order) throw new ApiError(404, 'Order not found.');
  if (['CANCELLED', 'COMPLETED'].includes(order.status)) throw new ApiError(409, `A ${order.status.toLowerCase()} order cannot be reviewed.`);

  const action = String(payload.action || '').trim().toUpperCase();
  const note = String(payload.note || '').trim();
  const now = new Date();

  if (action === 'PAYMENT_RECEIVED') {
    if (order.paymentStatus === 'PAID') throw new ApiError(409, 'This order is already marked paid.');
    if (!['PENDING', 'CONFIRMED'].includes(order.status)) throw new ApiError(409, 'Payment can only be recorded for a pending or confirmed order.');
    if (order.status === 'CONFIRMED' && order.paymentTerms?.mode !== 'PAY_LATER') throw new ApiError(409, 'This confirmed order is not awaiting a pay-later payment.');

    const enteredAmount = payload.paidAmount === '' || payload.paidAmount == null ? Number(order.totals.grandTotal) : Number(payload.paidAmount);
    if (!Number.isFinite(enteredAmount) || Math.abs(enteredAmount - Number(order.totals.grandTotal)) > 0.01) {
      throw new ApiError(400, `To mark this order fully paid, the received amount must equal the order total (${Number(order.totals.grandTotal).toFixed(2)}).`);
    }

    const previousPayment = order.paymentStatus;
    const wasPendingOrder = order.status === 'PENDING';
    order.paymentStatus = 'PAID';
    if (wasPendingOrder) {
      order.status = 'CONFIRMED';
      order.sellerConfirmation.status = 'CONFIRMED';
      order.sellerConfirmation.decision = 'PAYMENT_RECEIVED';
      order.sellerConfirmation.reviewedBy = staff._id;
      order.sellerConfirmation.reviewedAt = now;
      order.sellerConfirmation.note = note;
      if (order.paymentTerms?.mode !== 'PAY_LATER') order.paymentTerms.mode = 'PREPAID';
      addHistory(order, 'ORDER', 'PENDING', 'CONFIRMED', { note: note || 'Selco confirmed the order after receiving payment.', byUser: staff._id, byRole: staff.role });
    }
    order.paymentTerms.method = validatePaymentMethod(payload.paymentMethod ?? payload.method);
    order.paymentTerms.reference = String(payload.paymentReference ?? payload.reference ?? '').trim();
    order.paymentTerms.paidAmount = enteredAmount;
    order.paymentTerms.paidAt = now;
    addHistory(order, 'PAYMENT', previousPayment, 'PAID', { note: note || `Payment received${order.paymentTerms.method !== 'UNSPECIFIED' ? ` via ${order.paymentTerms.method.replaceAll('_', ' ')}` : ''}.`, byUser: staff._id, byRole: staff.role });

    if (order.manualVerification?.required) {
      order.manualVerification.status = 'APPROVED';
      order.manualVerification.reviewedBy = staff._id;
      order.manualVerification.reviewedAt = now;
      order.manualVerification.note = note;
    }
  } else if (action === 'PAY_LATER') {
    if (order.status !== 'PENDING' || (order.sellerConfirmation?.status && order.sellerConfirmation.status !== 'PENDING')) throw new ApiError(409, 'Pay later can only be approved while the order is awaiting seller confirmation.');
    if (order.paymentStatus === 'PAID') throw new ApiError(409, 'A paid order cannot be changed to pay later.');

    order.status = 'CONFIRMED';
    order.paymentStatus = 'PENDING';
    order.sellerConfirmation.status = 'CONFIRMED';
    order.sellerConfirmation.decision = 'PAY_LATER';
    order.sellerConfirmation.reviewedBy = staff._id;
    order.sellerConfirmation.reviewedAt = now;
    order.sellerConfirmation.note = note;
    order.paymentTerms.mode = 'PAY_LATER';
    order.paymentTerms.method = 'UNSPECIFIED';
    order.paymentTerms.dueDate = parseOptionalDate(payload.dueDate, 'Pay-later due date');
    if (order.manualVerification?.required) {
      order.manualVerification.status = 'APPROVED';
      order.manualVerification.reviewedBy = staff._id;
      order.manualVerification.reviewedAt = now;
      order.manualVerification.note = note;
    }
    addHistory(order, 'ORDER', 'PENDING', 'CONFIRMED', { note: note || 'Selco confirmed the order on pay-later terms.', byUser: staff._id, byRole: staff.role });
    addHistory(order, 'PAYMENT_TERMS', 'UNDECIDED', 'PAY_LATER', { note: order.paymentTerms.dueDate ? `Pay later approved; due ${order.paymentTerms.dueDate.toISOString().slice(0,10)}.` : 'Pay later approved.', byUser: staff._id, byRole: staff.role });
  } else if (action === 'REJECT') {
    if (order.status !== 'PENDING' || (order.sellerConfirmation?.status && order.sellerConfirmation.status !== 'PENDING')) throw new ApiError(409, 'Only an order awaiting seller confirmation can be rejected here.');
    order.status = 'CANCELLED';
    order.manufacturingStatus = 'CANCELLED';
    order.sellerConfirmation.status = 'REJECTED';
    order.sellerConfirmation.decision = 'REJECTED';
    order.sellerConfirmation.reviewedBy = staff._id;
    order.sellerConfirmation.reviewedAt = now;
    order.sellerConfirmation.note = note;
    if (order.manualVerification?.required) {
      order.manualVerification.status = 'REJECTED';
      order.manualVerification.reviewedBy = staff._id;
      order.manualVerification.reviewedAt = now;
      order.manualVerification.note = note;
    }
    order.cancellation.status = 'APPROVED';
    order.cancellation.reason = note || 'Order rejected by Selco after customer/order review.';
    order.cancellation.requestedAt = now;
    order.cancellation.resolvedAt = now;
    order.cancellation.resolvedBy = staff._id;
    order.cancellation.resolutionNote = note;
    order.cancellation.refundRequired = false;
    addHistory(order, 'ORDER', 'PENDING', 'CANCELLED', { note: note || 'Selco rejected the order after review. No payment was collected by the website.', byUser: staff._id, byRole: staff.role });
  } else {
    throw new ApiError(400, 'Order decision must be PAYMENT_RECEIVED, PAY_LATER, or REJECT.');
  }

  await order.save();
  if (order.status === 'CANCELLED') await cancelReadyShipmentsForOrder(order._id, staff, 'Order rejected before production.');
  await syncManufacturingJobsForOrder(order._id);
  if (order.status === 'CONFIRMED' && (order.paymentStatus === 'PAID' || order.paymentTerms?.mode === 'PAY_LATER')) {
    try { await ensureOnlineInvoiceForOrder(order._id); }
    catch (invoiceError) { console.error(`[invoice] automatic invoice generation failed for ${order.orderNumber}:`, invoiceError.message); }
  }
  return populateOrder(order, { admin: true });
}

export async function listCustomerOrders(userId) {
  const orders = await Order.find({ customer: userId }).sort({ createdAt: -1 });
  return Promise.all(orders.map((order) => populateOrder(order)));
}

export async function getCustomerOrder(userId, identifier) {
  const query = mongoose.isValidObjectId(identifier) ? { _id: identifier } : { orderNumber: String(identifier).toUpperCase() };
  const order = await Order.findOne({ ...query, customer: userId });
  if (!order) throw new ApiError(404, 'Order not found.');
  return populateOrder(order);
}

function addHistory(order, kind, from, to, { note = '', byUser = null, byRole = 'SYSTEM' } = {}) {
  order.statusHistory.push({ kind, from, to, note, byUser, byRole, at: new Date() });
}

export async function cancelCustomerOrder(userId, identifier, reason = '') {
  const query = mongoose.isValidObjectId(identifier) ? { _id: identifier } : { orderNumber: String(identifier).toUpperCase() };
  const order = await Order.findOne({ ...query, customer: userId });
  if (!order) throw new ApiError(404, 'Order not found.');
  if (order.status === 'CANCELLED') throw new ApiError(409, 'This order is already cancelled.');
  if (order.cancellation.status === 'REQUESTED') throw new ApiError(409, 'A cancellation request is already under review.');

  const outcome = customerCancellationOutcome(order);
  if (outcome.mode === 'BLOCKED_SHIPPED') throw new ApiError(409, 'This order has entered shipping and cannot be cancelled through checkout cancellation. Contact Selco support.');
  if (outcome.mode === 'BLOCKED_PAYMENT_PROCESSING') throw new ApiError(409, 'Payment is still processing. Wait for payment reconciliation before cancelling.');
  if (outcome.mode === 'BLOCKED_ALREADY_REFUNDED') throw new ApiError(409, 'This order already has refund activity and requires support review.');

  const now = new Date();
  const cleanReason = String(reason || '').trim() || 'Customer requested cancellation.';
  order.cancellation.reason = cleanReason;
  order.cancellation.requestedAt = now;

  if (outcome.mode === 'IMMEDIATE') {
    const previous = order.status;
    order.status = 'CANCELLED';
    order.manufacturingStatus = 'CANCELLED';
    order.cancellation.status = 'APPROVED';
    order.cancellation.resolvedAt = now;
    order.cancellation.refundRequired = Boolean(outcome.refundRequired);
    addHistory(order, 'ORDER', previous, 'CANCELLED', {
      note: outcome.refundRequired ? 'Customer cancelled before manufacturing; refund is required.' : 'Customer cancelled before payment.',
      byUser: userId,
      byRole: 'CUSTOMER'
    });
  } else {
    order.cancellation.status = 'REQUESTED';
    order.cancellation.refundRequired = Boolean(outcome.refundRequired);
    addHistory(order, 'CANCELLATION', 'NONE', 'REQUESTED', { note: cleanReason, byUser: userId, byRole: 'CUSTOMER' });
  }

  await order.save();
  if (order.status === 'CANCELLED') await cancelReadyShipmentsForOrder(order._id, null, 'Order cancelled before dispatch.');
  await syncManufacturingJobsForOrder(order._id);
  return populateOrder(order);
}

export async function listAdminOrders(queryParams = {}) {
  const page = Math.max(Number(queryParams.page) || 1, 1);
  const limit = Math.min(Math.max(Number(queryParams.limit) || 30, 1), 100);
  const query = {};
  if (queryParams.status && queryParams.status !== 'ALL') query.status = queryParams.status;
  if (queryParams.paymentStatus && queryParams.paymentStatus !== 'ALL') query.paymentStatus = queryParams.paymentStatus;
  if (queryParams.verification && queryParams.verification !== 'ALL') query['manualVerification.status'] = queryParams.verification;
  if (queryParams.confirmation && queryParams.confirmation !== 'ALL') query['sellerConfirmation.status'] = queryParams.confirmation;
  if (queryParams.paymentTerms && queryParams.paymentTerms !== 'ALL') query['paymentTerms.mode'] = queryParams.paymentTerms;
  if (queryParams.cancellation && queryParams.cancellation !== 'ALL') query['cancellation.status'] = queryParams.cancellation;
  if (queryParams.q) {
    const pattern = new RegExp(String(queryParams.q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    query.$or = [
      { orderNumber: pattern },
      { 'customerSnapshot.name': pattern },
      { 'customerSnapshot.email': pattern },
      { 'customerSnapshot.companyName': pattern }
    ];
  }

  const [orders, total] = await Promise.all([
    Order.find(query).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Order.countDocuments(query)
  ]);
  return {
    items: await Promise.all(orders.map((order) => populateOrder(order, { admin: true }))),
    pagination: { page, limit, total, pages: Math.ceil(total / limit) }
  };
}

export async function getAdminOrder(identifier) {
  const query = mongoose.isValidObjectId(identifier) ? { _id: identifier } : { orderNumber: String(identifier).toUpperCase() };
  const order = await Order.findOne(query);
  if (!order) throw new ApiError(404, 'Order not found.');
  return populateOrder(order, { admin: true });
}

export async function reviewManualVerification(identifier, staff, action, note = '') {
  const order = await Order.findById(identifier);
  if (!order) throw new ApiError(404, 'Order not found.');
  if (!order.manualVerification.required) throw new ApiError(409, 'This order does not require manual verification.');
  if (order.paymentStatus !== 'PAID') throw new ApiError(409, 'Manual verification can only be completed after payment succeeds.');
  if (!['PENDING', 'HOLD'].includes(order.manualVerification.status)) throw new ApiError(409, `Verification is already ${order.manualVerification.status}.`);

  const normalized = String(action || '').toUpperCase();
  const now = new Date();
  order.manualVerification.reviewedBy = staff._id;
  order.manualVerification.reviewedAt = now;
  order.manualVerification.note = String(note || '').trim();

  if (normalized === 'APPROVE') {
    const previous = order.status;
    order.manualVerification.status = 'APPROVED';
    order.status = 'CONFIRMED';
    order.manufacturingStatus = 'NOT_STARTED';
    addHistory(order, 'VERIFICATION', 'PENDING', 'APPROVED', { note: note || 'Large order approved for manufacturing.', byUser: staff._id, byRole: staff.role });
    if (previous !== 'CONFIRMED') addHistory(order, 'ORDER', previous, 'CONFIRMED', { note: 'Manual verification approved.', byUser: staff._id, byRole: staff.role });
  } else if (normalized === 'HOLD') {
    order.manualVerification.status = 'HOLD';
    order.status = 'AWAITING_VERIFICATION';
    order.manufacturingStatus = 'AWAITING_APPROVAL';
    addHistory(order, 'VERIFICATION', 'PENDING', 'HOLD', { note: note || 'Order held for clarification.', byUser: staff._id, byRole: staff.role });
  } else if (normalized === 'REJECT') {
    const previous = order.status;
    order.manualVerification.status = 'REJECTED';
    order.status = 'CANCELLED';
    order.manufacturingStatus = 'CANCELLED';
    order.cancellation = {
      status: 'APPROVED',
      reason: 'Rejected during large-order verification.',
      requestedAt: now,
      resolvedAt: now,
      resolvedBy: staff._id,
      resolutionNote: String(note || '').trim(),
      refundRequired: true
    };
    addHistory(order, 'VERIFICATION', 'PENDING', 'REJECTED', { note: note || 'Large order rejected.', byUser: staff._id, byRole: staff.role });
    addHistory(order, 'ORDER', previous, 'CANCELLED', { note: 'Paid order rejected during verification; refund required.', byUser: staff._id, byRole: staff.role });
  } else {
    throw new ApiError(400, 'Verification action must be APPROVE, HOLD, or REJECT.');
  }

  await order.save();
  if (order.status === 'CANCELLED') await cancelReadyShipmentsForOrder(order._id, staff, 'Order cancelled during manual verification.');
  await syncManufacturingJobsForOrder(order._id);
  return populateOrder(order, { admin: true });
}

export async function resolveCancellation(identifier, staff, decision, note = '') {
  const order = await Order.findById(identifier);
  if (!order) throw new ApiError(404, 'Order not found.');
  if (order.cancellation.status !== 'REQUESTED') throw new ApiError(409, 'There is no pending cancellation request for this order.');
  if (SHIPPED_STATUSES.has(order.shippingStatus)) throw new ApiError(409, 'The order has entered shipping and requires a return/replacement workflow instead.');

  const normalized = String(decision || '').toUpperCase();
  const now = new Date();
  order.cancellation.resolvedAt = now;
  order.cancellation.resolvedBy = staff._id;
  order.cancellation.resolutionNote = String(note || '').trim();

  if (normalized === 'APPROVE') {
    const previous = order.status;
    order.cancellation.status = 'APPROVED';
    order.cancellation.refundRequired = order.paymentStatus === 'PAID';
    order.status = 'CANCELLED';
    order.manufacturingStatus = 'CANCELLED';
    addHistory(order, 'CANCELLATION', 'REQUESTED', 'APPROVED', { note: note || 'Cancellation approved by Selco.', byUser: staff._id, byRole: staff.role });
    addHistory(order, 'ORDER', previous, 'CANCELLED', { note: order.cancellation.refundRequired ? 'Cancellation approved; refund required.' : 'Cancellation approved.', byUser: staff._id, byRole: staff.role });
  } else if (normalized === 'REJECT') {
    order.cancellation.status = 'REJECTED';
    addHistory(order, 'CANCELLATION', 'REQUESTED', 'REJECTED', { note: note || 'Cancellation rejected by Selco.', byUser: staff._id, byRole: staff.role });
  } else {
    throw new ApiError(400, 'Cancellation decision must be APPROVE or REJECT.');
  }

  await order.save();
  if (order.status === 'CANCELLED') await cancelReadyShipmentsForOrder(order._id, staff, 'Order cancellation approved before dispatch.');
  await syncManufacturingJobsForOrder(order._id);
  return populateOrder(order, { admin: true });
}
