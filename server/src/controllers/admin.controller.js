import mongoose from 'mongoose';
import { User } from '../models/User.js';
import { Product } from '../models/Product.js';
import { Category } from '../models/Category.js';
import { Quote } from '../models/Quote.js';
import { Order } from '../models/Order.js';
import { ManufacturingJob } from '../models/ManufacturingJob.js';
import { Shipment } from '../models/Shipment.js';
import { Invoice } from '../models/Invoice.js';
import { Setting } from '../models/Setting.js';
import { ShippingRule } from '../models/ShippingRule.js';
import { AuditLog } from '../models/AuditLog.js';
import { Offer } from '../models/Offer.js';
import { ApiError } from '../utils/ApiError.js';
import { logAudit } from '../services/audit.service.js';
import { getProductionReadiness } from '../services/readiness.service.js';

function pageParams(query, max = 100) {
  return { page: Math.max(Number(query.page) || 1, 1), limit: Math.min(Math.max(Number(query.limit) || 25, 1), max) };
}
function textRegex(value) { return new RegExp(String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'); }
function safeUser(user) { return { _id: user._id, name: user.name, email: user.email, phone: user.phone, accountType: user.accountType, companyName: user.companyName, gstin: user.gstin, role: user.role, status: user.status, lastLoginAt: user.lastLoginAt, createdAt: user.createdAt, updatedAt: user.updatedAt }; }

export async function adminDashboard(req, res) {
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const [
    customers, products, activeProducts, quotesPending, ordersOpen, paidAgg,
    productionOpen, shippingOpen, invoicesFinalized, recentOrders, recentQuotes, recentAudit,
    quoteRequested, ordersAwaitingSeller, payLaterOutstanding, cancellationRequests,
    productionQualityCheck, productionNotStarted, shipmentsReady, shipmentsFailed
  ] = await Promise.all([
    User.countDocuments({ role: 'CUSTOMER' }),
    Product.countDocuments({}),
    Product.countDocuments({ status: 'ACTIVE' }),
    Quote.countDocuments({ status: { $in: ['QUOTE_REQUESTED','UNDER_REVIEW','QUOTE_SENT'] } }),
    Order.countDocuments({ status: { $nin: ['CANCELLED','COMPLETED'] } }),
    Order.aggregate([{ $match: { paymentStatus: 'PAID', createdAt: { $gte: since } } }, { $group: { _id: null, total: { $sum: '$totals.grandTotal' }, count: { $sum: 1 } } }]),
    ManufacturingJob.countDocuments({ status: { $nin: ['READY','CANCELLED'] } }),
    Shipment.countDocuments({ status: { $nin: ['DELIVERED','RETURNED','CANCELLED'] } }),
    Invoice.countDocuments({ status: 'FINALIZED' }),
    Order.find({}).sort({ createdAt: -1 }).limit(6).select('orderNumber status paymentStatus sellerConfirmation paymentTerms manufacturingStatus shippingStatus totals customerSnapshot createdAt').lean(),
    Quote.find({}).sort({ createdAt: -1 }).limit(6).select('quoteNumber status requestType contactSnapshot commercial createdAt').lean(),
    AuditLog.find({}).sort({ createdAt: -1 }).limit(8).lean(),
    Quote.countDocuments({ status: 'QUOTE_REQUESTED' }),
    Order.countDocuments({ status: 'PENDING', 'sellerConfirmation.status': 'PENDING' }),
    Order.countDocuments({ status: 'CONFIRMED', paymentStatus: 'PENDING', 'paymentTerms.mode': 'PAY_LATER' }),
    Order.countDocuments({ 'cancellation.status': 'REQUESTED' }),
    ManufacturingJob.countDocuments({ status: 'QUALITY_CHECK' }),
    ManufacturingJob.countDocuments({ status: 'NOT_STARTED' }),
    Shipment.countDocuments({ status: 'READY_TO_SHIP' }),
    Shipment.countDocuments({ status: 'FAILED' })
  ]);

  const allMetrics = {
    customers, products, activeProducts, quotesPending, ordersOpen,
    revenue30d: paidAgg[0]?.total || 0,
    paidOrders30d: paidAgg[0]?.count || 0,
    payLaterOutstanding,
    productionOpen, shippingOpen, invoicesFinalized
  };
  const roleKeys = {
    SALES: ['customers','products','activeProducts','quotesPending','ordersOpen','payLaterOutstanding'],
    PRODUCTION: ['productionOpen'],
    ACCOUNTS: ['revenue30d','paidOrders30d','invoicesFinalized'],
    SHIPPING: ['shippingOpen'],
    SUPER_ADMIN: Object.keys(allMetrics)
  };
  const metrics = Object.fromEntries((roleKeys[req.user.role] || []).map((key) => [key, allMetrics[key]]));

  const attentionCatalog = [
    { key: 'quotesRequested', roles: ['SALES','SUPER_ADMIN'], count: quoteRequested, label: 'New quotation requests', description: 'Customer requests waiting for first sales review.', path: '/admin/quotes' },
    { key: 'ordersAwaitingSeller', roles: ['SALES','SUPER_ADMIN'], count: ordersAwaitingSeller, label: 'Orders awaiting confirmation', description: 'New website orders waiting for payment/pay-later/reject decision.', path: '/admin/orders' },
    { key: 'payLaterOutstanding', roles: ['SALES','SUPER_ADMIN'], count: payLaterOutstanding, label: 'Pay-later orders outstanding', description: 'Confirmed orders where payment is still due.', path: '/admin/orders' },
    { key: 'cancellationRequests', roles: ['SALES','SUPER_ADMIN'], count: cancellationRequests, label: 'Cancellation requests', description: 'Customer cancellation decisions waiting for Sales.', path: '/admin/orders' },
    { key: 'productionQualityCheck', roles: ['PRODUCTION','SUPER_ADMIN'], count: productionQualityCheck, label: 'Jobs at quality check', description: 'Production jobs ready for QC recording.', path: '/admin/manufacturing' },
    { key: 'productionNotStarted', roles: ['PRODUCTION','SUPER_ADMIN'], count: productionNotStarted, label: 'Jobs ready to start', description: 'Seller-confirmed manufacturing jobs not started yet.', path: '/admin/manufacturing' },
    { key: 'shipmentsReady', roles: ['SHIPPING','SUPER_ADMIN'], count: shipmentsReady, label: 'Shipments ready to dispatch', description: 'Shipment records waiting for courier dispatch details.', path: '/admin/shipping' },
    { key: 'shipmentsFailed', roles: ['SHIPPING','SUPER_ADMIN'], count: shipmentsFailed, label: 'Failed shipments', description: 'Courier exceptions that need a shipping decision.', path: '/admin/shipping' }
  ];
  const attention = attentionCatalog.filter((item) => item.roles.includes(req.user.role)).map(({ roles, ...item }) => item);

  res.json({ success: true, data: {
    role: req.user.role,
    metrics,
    attention,
    recentOrders: ['SALES','SUPER_ADMIN'].includes(req.user.role) ? recentOrders : [],
    recentQuotes: ['SALES','SUPER_ADMIN'].includes(req.user.role) ? recentQuotes : [],
    recentAudit: req.user.role === 'SUPER_ADMIN' ? recentAudit : []
  }});
}

export async function adminSearch(req, res) {
  const q = String(req.query.q || '').trim();
  if (q.length < 2) return res.json({ success: true, data: [] });
  const rx = textRegex(q);
  const role = req.user.role;
  const tasks = [];

  if (['SALES','SUPER_ADMIN'].includes(role)) {
    tasks.push(
      User.find({ role: 'CUSTOMER', $or: [{ name: rx }, { email: rx }, { companyName: rx }, { gstin: rx }, { phone: rx }] })
        .limit(5).select('name email companyName gstin').lean()
        .then(items => items.map(item => ({ type: 'CUSTOMER', id: item._id, title: item.companyName || item.name, subtitle: item.email || item.gstin || '', path: '/admin/customers' }))),
      Order.find({ $or: [{ orderNumber: rx }, { 'customerSnapshot.name': rx }, { 'customerSnapshot.companyName': rx }, { 'customerSnapshot.email': rx }] })
        .sort({ createdAt: -1 }).limit(5).select('orderNumber status customerSnapshot').lean()
        .then(items => items.map(item => ({ type: 'ORDER', id: item._id, title: item.orderNumber, subtitle: `${item.customerSnapshot?.companyName || item.customerSnapshot?.name || 'Customer'} · ${item.status}`, path: '/admin/orders' }))),
      Quote.find({ $or: [{ quoteNumber: rx }, { 'contactSnapshot.name': rx }, { 'contactSnapshot.companyName': rx }, { 'contactSnapshot.email': rx }] })
        .sort({ createdAt: -1 }).limit(5).select('quoteNumber status contactSnapshot').lean()
        .then(items => items.map(item => ({ type: 'QUOTE', id: item._id, title: item.quoteNumber, subtitle: `${item.contactSnapshot?.companyName || item.contactSnapshot?.name || 'Customer'} · ${item.status}`, path: '/admin/quotes' }))),
      Product.find({ $or: [{ name: rx }, { sku: rx }, { slug: rx }, { shortDescription: rx }] })
        .limit(5).select('name sku slug status').lean()
        .then(items => items.map(item => ({ type: 'PRODUCT', id: item._id, title: item.name, subtitle: `${item.sku || item.slug} · ${item.status}`, path: '/admin/catalog' })))
    );
  }

  if (['PRODUCTION','SUPER_ADMIN'].includes(role)) {
    tasks.push(
      ManufacturingJob.find({ $or: [{ jobNumber: rx }, { 'items.productSnapshot.name': rx }, { 'productSnapshot.sku': rx }] })
        .sort({ createdAt: -1 }).limit(5).select('jobNumber status productSnapshot orderedQuantity').lean()
        .then(items => items.map(item => ({ type: 'MANUFACTURING', id: item._id, title: item.jobNumber, subtitle: `${item.productSnapshot?.name || 'Production job'} · ${item.status}`, path: '/admin/manufacturing' })))
    );
  }

  if (['ACCOUNTS','SUPER_ADMIN'].includes(role)) {
    tasks.push(
      Invoice.find({ $or: [{ invoiceNumber: rx }, { orderNumber: rx }, { 'customerSnapshot.name': rx }, { 'customerSnapshot.companyName': rx }, { 'customerSnapshot.email': rx }] })
        .sort({ invoiceDate: -1 }).limit(5).select('invoiceNumber orderNumber status customerSnapshot').lean()
        .then(items => items.map(item => ({ type: 'INVOICE', id: item._id, title: item.invoiceNumber || 'Draft invoice', subtitle: `${item.customerSnapshot?.companyName || item.customerSnapshot?.name || item.orderNumber || 'Invoice'} · ${item.status}`, path: '/admin/invoices' })))
    );
  }

  if (['SHIPPING','SUPER_ADMIN'].includes(role)) {
    tasks.push(
      Shipment.find({ $or: [{ shipmentNumber: rx }, { courier: rx }, { trackingNumber: rx }, { 'items.productSnapshot.name': rx }] })
        .sort({ createdAt: -1 }).limit(5).select('shipmentNumber status courier trackingNumber').lean()
        .then(items => items.map(item => ({ type: 'SHIPMENT', id: item._id, title: item.shipmentNumber, subtitle: `${item.courier || 'Shipment'}${item.trackingNumber ? ` · ${item.trackingNumber}` : ''} · ${item.status}`, path: '/admin/shipping' })))
    );
  }

  const resultGroups = await Promise.all(tasks);
  const data = resultGroups.flat().slice(0, 18);
  res.json({ success: true, data });
}

export async function adminListCustomers(req, res) {
  const { page, limit } = pageParams(req.query);
  const query = { role: 'CUSTOMER' };
  if (req.query.status && req.query.status !== 'ALL') query.status = req.query.status;
  if (req.query.accountType && req.query.accountType !== 'ALL') query.accountType = req.query.accountType;
  if (req.query.q) { const rx = textRegex(req.query.q); query.$or = [{ name: rx }, { email: rx }, { companyName: rx }, { gstin: rx }, { phone: rx }]; }
  const [items, total] = await Promise.all([User.find(query).sort({ createdAt: -1 }).skip((page-1)*limit).limit(limit).lean(), User.countDocuments(query)]);
  const ids = items.map(x => x._id);
  const [orderCounts, quoteCounts] = await Promise.all([
    Order.aggregate([{ $match: { customer: { $in: ids } } }, { $group: { _id: '$customer', count: { $sum: 1 }, spend: { $sum: { $cond: [{ $eq: ['$paymentStatus','PAID'] }, '$totals.grandTotal', 0] } } } }]),
    Quote.aggregate([{ $match: { customer: { $in: ids } } }, { $group: { _id: '$customer', count: { $sum: 1 } } }])
  ]);
  const om = new Map(orderCounts.map(x => [String(x._id), x])); const qm = new Map(quoteCounts.map(x => [String(x._id), x.count]));
  res.json({ success: true, data: items.map(x => ({ ...x, orderCount: om.get(String(x._id))?.count || 0, paidSpend: om.get(String(x._id))?.spend || 0, quoteCount: qm.get(String(x._id)) || 0 })), pagination: { page, limit, total, pages: Math.ceil(total/limit) } });
}

export async function adminGetCustomer(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError(400, 'Invalid customer id.');
  const user = await User.findOne({ _id: req.params.id, role: 'CUSTOMER' }).lean(); if (!user) throw new ApiError(404, 'Customer not found.');
  const [orders, quotes, invoices] = await Promise.all([
    Order.find({ customer: user._id }).sort({ createdAt: -1 }).limit(20).select('orderNumber status paymentStatus totals createdAt').lean(),
    Quote.find({ customer: user._id }).sort({ createdAt: -1 }).limit(20).select('quoteNumber status requestType commercial createdAt').lean(),
    Invoice.find({ 'customerSnapshot.email': user.email }).sort({ invoiceDate: -1 }).limit(20).select('invoiceNumber documentType status totals invoiceDate source').lean()
  ]);
  res.json({ success: true, data: { user, orders, quotes, invoices } });
}

export async function adminUpdateCustomer(req, res) {
  const user = await User.findOne({ _id: req.params.id, role: 'CUSTOMER' }); if (!user) throw new ApiError(404, 'Customer not found.');
  const before = safeUser(user);
  for (const field of ['name','phone','accountType','companyName','gstin','status']) if (req.body[field] !== undefined) user[field] = req.body[field];
  await user.save(); await logAudit(req, { action: 'CUSTOMER_UPDATED', entityType: 'USER', entityId: user._id, entityLabel: user.email, oldValue: before, newValue: safeUser(user) });
  res.json({ success: true, data: safeUser(user) });
}

export async function adminListStaff(req, res) {
  const items = await User.find({ role: { $ne: 'CUSTOMER' } }).sort({ role: 1, name: 1 }).lean(); res.json({ success: true, data: items });
}

export async function adminUpdateStaff(req, res) {
  const allowedRoles = ['SALES','PRODUCTION','ACCOUNTS','SHIPPING','SUPER_ADMIN'];
  const user = await User.findById(req.params.id); if (!user) throw new ApiError(404, 'Staff user not found.');
  if (String(user._id) === String(req.user._id) && req.body.role && req.body.role !== user.role) throw new ApiError(409, 'You cannot change your own role from the Admin Console.');
  const before = safeUser(user);
  if (req.body.role !== undefined) { if (!allowedRoles.includes(req.body.role)) throw new ApiError(400, 'Invalid staff role.'); user.role = req.body.role; }
  if (req.body.status !== undefined) user.status = req.body.status;
  await user.save(); await logAudit(req, { action: 'STAFF_UPDATED', entityType: 'USER', entityId: user._id, entityLabel: user.email, oldValue: before, newValue: safeUser(user) });
  res.json({ success: true, data: safeUser(user) });
}


export async function adminProductionReadiness(req, res) {
  const launch = String(req.query.launch || '').toLowerCase() === 'true';
  const data = await getProductionReadiness({ launch });
  res.json({ success: true, data });
}

export async function adminGetSettings(req, res) {
  const [commerce, shippingRules] = await Promise.all([Setting.findOne({ key: 'commerce' }).lean(), ShippingRule.find({}).sort({ priority: 1, createdAt: 1 }).lean()]);
  res.json({ success: true, data: { commerce: commerce?.value || null, shippingRules } });
}

export async function adminUpdateCommerceSettings(req, res) {
  const beforeDoc = await Setting.findOne({ key: 'commerce' }).lean(); const current = beforeDoc?.value || {};
  const next = { sellerState: req.body.sellerState !== undefined ? String(req.body.sellerState).trim() : current.sellerState, gstRate: req.body.gstRate !== undefined ? Number(req.body.gstRate) : current.gstRate, shippingTaxable: req.body.shippingTaxable !== undefined ? Boolean(req.body.shippingTaxable) : current.shippingTaxable, currency: req.body.currency !== undefined ? String(req.body.currency).trim().toUpperCase() : (current.currency || 'INR'), orderNotificationEmail: req.body.orderNotificationEmail !== undefined ? String(req.body.orderNotificationEmail || '').trim() : String(current.orderNotificationEmail || '') };
  if (!next.sellerState) throw new ApiError(400, 'Seller state is required.'); if (!Number.isFinite(next.gstRate) || next.gstRate < 0 || next.gstRate > 100) throw new ApiError(400, 'GST rate must be between 0 and 100.');
  const saved = await Setting.findOneAndUpdate({ key: 'commerce' }, { $set: { value: next } }, { upsert: true, new: true });
  await logAudit(req, { action: 'COMMERCE_SETTINGS_UPDATED', entityType: 'SETTING', entityId: 'commerce', entityLabel: 'Commerce settings', oldValue: current, newValue: saved.value }); res.json({ success: true, data: saved.value });
}

function shippingPayload(body) {
  return { name: String(body.name || '').trim(), code: String(body.code || '').trim().toUpperCase(), type: body.type, amount: body.amount === '' || body.amount == null ? null : Number(body.amount), minOrderValue: body.minOrderValue === '' || body.minOrderValue == null ? null : Number(body.minOrderValue), minQuantity: body.minQuantity === '' || body.minQuantity == null ? null : Number(body.minQuantity), currency: String(body.currency || 'INR').trim().toUpperCase(), priority: Number(body.priority ?? 100), status: body.status || 'ACTIVE', note: String(body.note || '').trim() };
}
export async function adminCreateShippingRule(req, res) {
  const payload = shippingPayload(req.body); if (!payload.name || !payload.code || !payload.type) throw new ApiError(400, 'Shipping rule name, code and type are required.');
  const rule = await ShippingRule.create(payload); await logAudit(req, { action: 'SHIPPING_RULE_CREATED', entityType: 'SHIPPING_RULE', entityId: rule._id, entityLabel: rule.name, newValue: rule }); res.status(201).json({ success: true, data: rule });
}
export async function adminUpdateShippingRule(req, res) {
  const rule = await ShippingRule.findById(req.params.id); if (!rule) throw new ApiError(404, 'Shipping rule not found.'); const before = rule.toObject();
  const payload = shippingPayload({ ...rule.toObject(), ...req.body }); Object.assign(rule, payload); await rule.save(); await logAudit(req, { action: 'SHIPPING_RULE_UPDATED', entityType: 'SHIPPING_RULE', entityId: rule._id, entityLabel: rule.name, oldValue: before, newValue: rule }); res.json({ success: true, data: rule });
}

export async function adminListOffers(req, res) {
  const query = {}; if (req.query.status && req.query.status !== 'ALL') query.status = req.query.status; if (req.query.q) { const rx = textRegex(req.query.q); query.$or = [{ name: rx }, { code: rx }, { description: rx }]; }
  const items = await Offer.find(query).sort({ createdAt: -1 }).lean(); res.json({ success: true, data: items });
}
export async function adminCreateOffer(req, res) {
  if (!req.body.name) throw new ApiError(400, 'Offer name is required.');
  const offer = await Offer.create({ name: req.body.name, code: req.body.code ? String(req.body.code).trim().toUpperCase() : undefined, description: req.body.description || '', status: req.body.status || 'DRAFT', startsAt: req.body.startsAt || null, endsAt: req.body.endsAt || null, internalNote: req.body.internalNote || '', createdBy: req.user._id, updatedBy: req.user._id });
  await logAudit(req, { action: 'OFFER_CREATED', entityType: 'OFFER', entityId: offer._id, entityLabel: offer.name, newValue: offer, note: 'Offer registry only. Checkout application remains disabled until Selco confirms promotion rules.' }); res.status(201).json({ success: true, data: offer });
}
export async function adminUpdateOffer(req, res) {
  const offer = await Offer.findById(req.params.id); if (!offer) throw new ApiError(404, 'Offer not found.'); const before = offer.toObject();
  for (const field of ['name','description','status','startsAt','endsAt','internalNote']) if (req.body[field] !== undefined) offer[field] = req.body[field]; if (req.body.code !== undefined) offer.code = String(req.body.code || '').trim().toUpperCase() || undefined; offer.updatedBy = req.user._id; await offer.save();
  await logAudit(req, { action: 'OFFER_UPDATED', entityType: 'OFFER', entityId: offer._id, entityLabel: offer.name, oldValue: before, newValue: offer }); res.json({ success: true, data: offer });
}

export async function adminListAudit(req, res) {
  const { page, limit } = pageParams(req.query, 200); const query = {};
  if (req.query.entityType && req.query.entityType !== 'ALL') query.entityType = req.query.entityType;
  if (req.query.action) query.action = textRegex(req.query.action);
  if (req.query.actorRole && req.query.actorRole !== 'ALL') query.actorRole = req.query.actorRole;
  if (req.query.q) { const rx = textRegex(req.query.q); query.$or = [{ entityLabel: rx }, { entityId: rx }, { actorEmail: rx }, { actorName: rx }, { action: rx }]; }
  const [items, total] = await Promise.all([AuditLog.find(query).sort({ createdAt: -1 }).skip((page-1)*limit).limit(limit).lean(), AuditLog.countDocuments(query)]);
  res.json({ success: true, data: items, pagination: { page, limit, total, pages: Math.ceil(total/limit) } });
}
