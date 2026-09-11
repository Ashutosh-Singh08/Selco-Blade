import mongoose from 'mongoose';
import { Invoice } from '../models/Invoice.js';
import { InvoiceSettings } from '../models/InvoiceSettings.js';
import { InvoiceCounter } from '../models/InvoiceCounter.js';
import { BillingCustomer } from '../models/BillingCustomer.js';
import { Order } from '../models/Order.js';
import { OrderItem } from '../models/OrderItem.js';
import { Payment } from '../models/Payment.js';
import { ApiError } from '../utils/ApiError.js';
import { amountInWordsINR, calculateInvoiceTotals, invoicePrefix, sanitizeInvoiceItem } from '../utils/invoiceRules.js';

const DEFAULT_SETTINGS = {
  key: 'GLOBAL',
  companyName: 'Selco Blade Industries',
  logoUrl: '/selco-logo.jpeg',
  addressLines: ['Ground Flr. 40 A, Gali Number 24', 'Baprola Vihar, South West'],
  city: 'New Delhi',
  state: 'Delhi',
  postalCode: '110043',
  stateCode: '07',
  gstin: '07FMAPS6430K1ZQ',
  udyamNumber: 'UDYAM-DL-10-0030955',
  website: '',
  email: '',
  phoneNumbers: ['9354165505', '9560289510'],
  bank: {
    bankName: 'STATE BANK OF INDIA',
    accountNumber: '41250720437',
    branch: 'Nangli Sakrawati, Delhi (110043)',
    ifsc: 'SBIN0004848'
  },
  defaultTerms: [
    'Goods once sold will not be taken back.',
    'Our responsibility ceases as soon as the goods leave our premises.',
    'Payment within due date otherwise 21% p.a. interest will be charged.'
  ],
  jurisdiction: 'Subject to Mumbai Jurisdiction.',
  defaultPaymentTerm: 'Immediate',
  defaultGstRate: 18,
  gstOnShipping: false,
  industrialUseText: 'FOR INDUSTRIAL USE ONLY',
  certificationText: 'Certified that the particulars given above are true and correct.',
  authorizedSignatoryLabel: 'Manager / Partner',
  numbering: { taxInvoicePrefix: 'SEL-INV', proformaPrefix: 'SEL-PI' },
  templateVersion: 1,
  onlineInvoiceTrigger: 'PAYMENT_CAPTURED'
};

function plainSettings(settings) {
  const raw = settings?.toObject ? settings.toObject() : settings;
  return JSON.parse(JSON.stringify(raw));
}

export async function getInvoiceSettings() {
  let settings = await InvoiceSettings.findOne({ key: 'GLOBAL' });
  if (!settings) settings = await InvoiceSettings.create(DEFAULT_SETTINGS);
  return settings;
}

export async function updateInvoiceSettings(staff, payload = {}) {
  const settings = await getInvoiceSettings();
  const textFields = ['companyName', 'logoUrl', 'city', 'state', 'postalCode', 'stateCode', 'gstin', 'udyamNumber', 'website', 'email', 'jurisdiction', 'defaultPaymentTerm', 'industrialUseText', 'certificationText', 'authorizedSignatoryLabel'];
  for (const key of textFields) if (payload[key] !== undefined) settings[key] = String(payload[key] ?? '').trim();
  if (payload.addressLines !== undefined) settings.addressLines = (payload.addressLines || []).map((v) => String(v).trim()).filter(Boolean).slice(0, 6);
  if (payload.phoneNumbers !== undefined) settings.phoneNumbers = (payload.phoneNumbers || []).map((v) => String(v).trim()).filter(Boolean).slice(0, 6);
  if (payload.defaultTerms !== undefined) settings.defaultTerms = (payload.defaultTerms || []).map((v) => String(v).trim()).filter(Boolean).slice(0, 12);
  if (payload.defaultGstRate !== undefined) settings.defaultGstRate = Math.max(0, Math.min(100, Number(payload.defaultGstRate || 0)));
  if (payload.gstOnShipping !== undefined) settings.gstOnShipping = Boolean(payload.gstOnShipping);
  if (payload.bank) {
    for (const key of ['bankName', 'accountNumber', 'branch', 'ifsc']) if (payload.bank[key] !== undefined) settings.bank[key] = String(payload.bank[key] ?? '').trim();
  }
  if (payload.numbering) {
    if (payload.numbering.taxInvoicePrefix !== undefined) settings.numbering.taxInvoicePrefix = String(payload.numbering.taxInvoicePrefix || '').trim().toUpperCase();
    if (payload.numbering.proformaPrefix !== undefined) settings.numbering.proformaPrefix = String(payload.numbering.proformaPrefix || '').trim().toUpperCase();
  }
  await settings.save();
  return settings;
}

function addressToText(address = {}) {
  return [address.line1, address.line2, [address.city, address.state, address.postalCode].filter(Boolean).join(', '), address.country]
    .filter(Boolean).join('\n');
}

function orderParty(order) {
  const billing = order.billingAddressSnapshot || {};
  const shipping = order.shippingAddressSnapshot || {};
  return {
    name: order.customerSnapshot?.name || billing.recipientName || 'Customer',
    companyName: order.customerSnapshot?.companyName || billing.companyName || '',
    email: order.customerSnapshot?.email || '',
    phone: order.customerSnapshot?.phone || billing.phone || '',
    gstin: order.customerSnapshot?.gstin || '',
    pan: '',
    billingAddress: addressToText(billing),
    shippingAddress: addressToText(shipping),
    city: billing.city || '',
    state: billing.state || order.taxSnapshot?.placeOfSupplyState || '',
    postalCode: billing.postalCode || '',
    stateCode: ''
  };
}

function specDetail(item) {
  return (item.specifications || []).map((spec) => {
    let value = spec.textValue ?? spec.numberValue ?? (spec.booleanValue === null ? '' : (spec.booleanValue ? 'Yes' : 'No'));
    if (spec.measurementValue?.amount !== null && spec.measurementValue?.amount !== undefined) value = `${spec.measurementValue.amount} ${spec.measurementValue.unit || spec.unit || ''}`.trim();
    else if (value !== '' && spec.unit) value = `${value} ${spec.unit}`;
    return value === '' || value === null || value === undefined ? '' : `${spec.name}: ${value}`;
  }).filter(Boolean).join(' · ');
}

async function nextInvoiceNumber(documentType, settings) {
  const prefix = invoicePrefix(documentType, settings);
  const year = new Date().getFullYear();
  const key = `${documentType}:${year}`;
  const counter = await InvoiceCounter.findOneAndUpdate({ key }, { $inc: { sequence: 1 } }, { upsert: true, new: true, setDefaultsOnInsert: true });
  return `${prefix}-${year}-${String(counter.sequence).padStart(5, '0')}`;
}

function validateManualParty(party = {}) {
  if (!String(party.name || party.companyName || '').trim()) throw new ApiError(400, 'Customer name or company name is required.');
  if (!String(party.state || '').trim()) throw new ApiError(400, 'Customer state is required for GST calculation.');
}

function validateItems(items = []) {
  if (!Array.isArray(items) || !items.length) throw new ApiError(400, 'Add at least one invoice item.');
  items.forEach((item, index) => {
    if (!String(item.description || '').trim()) throw new ApiError(400, `Item ${index + 1}: description is required.`);
    if (!(Number(item.quantity) > 0)) throw new ApiError(400, `Item ${index + 1}: quantity must be greater than zero.`);
    if (!(Number(item.rate) >= 0)) throw new ApiError(400, `Item ${index + 1}: rate must be zero or more.`);
  });
}

function buildManualDraftPayload(payload, settings) {
  const customer = {
    name: String(payload.customer?.name || '').trim(),
    companyName: String(payload.customer?.companyName || '').trim(),
    email: String(payload.customer?.email || '').trim(),
    phone: String(payload.customer?.phone || '').trim(),
    gstin: String(payload.customer?.gstin || '').trim().toUpperCase(),
    pan: String(payload.customer?.pan || '').trim().toUpperCase(),
    billingAddress: String(payload.customer?.billingAddress || '').trim(),
    shippingAddress: String(payload.customer?.shippingAddress || '').trim(),
    city: String(payload.customer?.city || '').trim(),
    state: String(payload.customer?.state || '').trim(),
    postalCode: String(payload.customer?.postalCode || '').trim(),
    stateCode: String(payload.customer?.stateCode || '').trim()
  };
  validateManualParty(customer);
  const items = (payload.items || []).map(sanitizeInvoiceItem);
  validateItems(items);
  const gstRate = payload.gstRate === '' || payload.gstRate === undefined ? settings.defaultGstRate : Number(payload.gstRate);
  const totals = calculateInvoiceTotals({
    items,
    discount: payload.discount,
    shippingCharge: payload.shippingCharge,
    gstRate,
    sellerState: settings.state,
    placeOfSupplyState: customer.state,
    gstOnShipping: settings.gstOnShipping
  });
  return {
    documentType: payload.documentType === 'TAX_INVOICE' ? 'TAX_INVOICE' : 'PROFORMA_INVOICE',
    customerSnapshot: customer,
    items: totals.items.map((item) => ({ ...item, productId: item.productId || null })),
    totals: { ...totals, currency: 'INR', amountInWords: amountInWordsINR(totals.grandTotal) },
    invoiceDate: payload.invoiceDate ? new Date(payload.invoiceDate) : new Date(),
    orderDate: payload.orderDate ? new Date(payload.orderDate) : null,
    dueDate: payload.dueDate ? new Date(payload.dueDate) : null,
    paymentTerm: String(payload.paymentTerm ?? settings.defaultPaymentTerm).trim(),
    paymentReference: String(payload.paymentReference || '').trim(),
    orderNumber: String(payload.orderNumber || '').trim().toUpperCase(),
    challanNumber: String(payload.challanNumber || '').trim(),
    lrNumber: String(payload.lrNumber || '').trim(),
    transporter: String(payload.transporter || '').trim(),
    vehicleNumber: String(payload.vehicleNumber || '').trim(),
    placeOfSupply: `${customer.stateCode ? `${customer.stateCode}-` : ''}${customer.state}`,
    publicNote: String(payload.publicNote || '').trim(),
    termsSnapshot: Array.isArray(payload.terms) && payload.terms.length ? payload.terms.map((v) => String(v).trim()).filter(Boolean) : settings.defaultTerms,
    companySnapshot: plainSettings(settings)
  };
}

export async function createManualInvoiceDraft(staff, payload) {
  const settings = await getInvoiceSettings();
  const data = buildManualDraftPayload(payload, settings);
  return Invoice.create({ ...data, source: 'MANUAL', status: 'DRAFT', createdBy: staff._id, billingCustomer: payload.billingCustomerId || null });
}

export async function updateManualInvoiceDraft(id, staff, payload) {
  const invoice = await Invoice.findById(id);
  if (!invoice) throw new ApiError(404, 'Invoice not found.');
  if (invoice.source !== 'MANUAL' || invoice.status !== 'DRAFT') throw new ApiError(409, 'Only manual draft invoices can be edited.');
  const settings = await getInvoiceSettings();
  const data = buildManualDraftPayload(payload, settings);
  Object.assign(invoice, data);
  invoice.billingCustomer = payload.billingCustomerId || null;
  await invoice.save();
  return invoice;
}

export async function finalizeInvoice(id, staff) {
  const invoice = await Invoice.findById(id);
  if (!invoice) throw new ApiError(404, 'Invoice not found.');
  if (invoice.status === 'FINALIZED') return invoice;
  if (invoice.status !== 'DRAFT') throw new ApiError(409, 'Only a draft invoice can be finalized.');
  const settings = await getInvoiceSettings();
  invoice.invoiceNumber = await nextInvoiceNumber(invoice.documentType, settings);
  invoice.companySnapshot = plainSettings(settings);
  invoice.termsSnapshot = invoice.termsSnapshot?.length ? invoice.termsSnapshot : settings.defaultTerms;
  invoice.status = 'FINALIZED';
  invoice.finalizedAt = new Date();
  invoice.finalizedBy = staff?._id || null;
  await invoice.save();
  return invoice;
}

export async function cancelInvoice(id, staff, reason = '') {
  const invoice = await Invoice.findById(id);
  if (!invoice) throw new ApiError(404, 'Invoice not found.');
  if (invoice.status !== 'FINALIZED') throw new ApiError(409, 'Only a finalized invoice can be cancelled.');
  invoice.status = 'CANCELLED';
  invoice.cancelledAt = new Date();
  invoice.cancelledBy = staff._id;
  invoice.cancellationReason = String(reason || '').trim() || 'Cancelled by Accounts.';
  await invoice.save();
  return invoice;
}

export async function ensureOnlineInvoiceForOrder(orderId) {
  const existing = await Invoice.findOne({ order: orderId, source: 'ONLINE_ORDER' });
  if (existing) return existing;
  const order = await Order.findById(orderId);
  const invoiceEligible = order && order.status === 'CONFIRMED' && (order.paymentStatus === 'PAID' || order.paymentTerms?.mode === 'PAY_LATER');
  if (!invoiceEligible) return null;
  const [settings, orderItems, payment] = await Promise.all([
    getInvoiceSettings(),
    OrderItem.find({ order: order._id }).sort({ createdAt: 1 }),
    Payment.findOne({ order: order._id, status: 'CAPTURED', isDuplicateForOrder: false }).sort({ capturedAt: 1 })
  ]);
  const items = orderItems.map((item) => ({
    productId: item.product,
    productSku: item.productSnapshot?.sku || '',
    description: item.productSnapshot?.name || 'Selco product',
    detail: specDetail(item),
    hsnSac: '',
    quantity: item.quantity,
    unit: 'pcs',
    rate: item.unitPrice,
    amount: item.lineSubtotal
  }));
  const totals = {
    currency: order.totals.currency || 'INR', subtotal: order.totals.subtotal, discount: order.totals.discount || 0,
    shippingCharge: order.totals.shippingCharge || 0, taxableAmount: order.totals.taxableAmount,
    gstRate: order.totals.gstRate, structure: order.taxSnapshot.structure, cgst: order.totals.cgst || 0,
    sgst: order.totals.sgst || 0, igst: order.totals.igst || 0, taxTotal: order.totals.taxTotal,
    rounding: 0, grandTotal: order.totals.grandTotal, amountInWords: amountInWordsINR(order.totals.grandTotal)
  };
  const invoiceNumber = await nextInvoiceNumber('TAX_INVOICE', settings);
  try {
    return await Invoice.create({
      invoiceNumber,
      source: 'ONLINE_ORDER', documentType: 'TAX_INVOICE', status: 'FINALIZED', order: order._id, orderNumber: order.orderNumber,
      companySnapshot: plainSettings(settings), customerSnapshot: orderParty(order), items, totals,
      invoiceDate: order.paymentTerms?.paidAt || payment?.capturedAt || order.sellerConfirmation?.reviewedAt || new Date(),
      orderDate: order.createdAt,
      dueDate: order.paymentTerms?.mode === 'PAY_LATER' ? (order.paymentTerms?.dueDate || null) : (order.paymentTerms?.paidAt || payment?.capturedAt || new Date()),
      paymentTerm: order.paymentTerms?.mode === 'PAY_LATER'
        ? (order.paymentTerms?.dueDate ? `Pay later · due ${new Date(order.paymentTerms.dueDate).toLocaleDateString('en-IN')}` : 'Pay later')
        : order.paymentTerms?.method && order.paymentTerms.method !== 'UNSPECIFIED'
          ? `Paid · ${String(order.paymentTerms.method).replaceAll('_', ' ')}`
          : payment?.razorpayPaymentId ? 'Paid online' : 'Paid',
      paymentReference: order.paymentTerms?.reference || payment?.razorpayPaymentId || '', placeOfSupply: `${order.taxSnapshot?.placeOfSupplyState || order.billingAddressSnapshot?.state || ''}`,
      termsSnapshot: settings.defaultTerms, createdBy: null, finalizedBy: null, finalizedAt: new Date()
    });
  } catch (error) {
    if (error?.code === 11000) return Invoice.findOne({ order: order._id, source: 'ONLINE_ORDER' });
    throw error;
  }
}

export async function syncPaidOrderInvoices() {
  const orders = await Order.find({ status: 'CONFIRMED', $or: [{ paymentStatus: 'PAID' }, { 'paymentTerms.mode': 'PAY_LATER' }] }).select('_id');
  let created = 0;
  for (const order of orders) {
    const before = await Invoice.exists({ order: order._id, source: 'ONLINE_ORDER' });
    if (!before) { await ensureOnlineInvoiceForOrder(order._id); created += 1; }
  }
  return { scanned: orders.length, created };
}

export async function listInvoices(queryParams = {}, { customerId = null } = {}) {
  const page = Math.max(Number(queryParams.page) || 1, 1);
  const limit = Math.min(Math.max(Number(queryParams.limit) || 30, 1), 100);
  const query = {};
  if (queryParams.status && queryParams.status !== 'ALL') query.status = queryParams.status;
  if (queryParams.source && queryParams.source !== 'ALL') query.source = queryParams.source;
  if (queryParams.documentType && queryParams.documentType !== 'ALL') query.documentType = queryParams.documentType;
  if (queryParams.q) {
    const escaped = String(queryParams.q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pattern = new RegExp(escaped, 'i');
    query.$or = [{ invoiceNumber: pattern }, { orderNumber: pattern }, { 'customerSnapshot.name': pattern }, { 'customerSnapshot.companyName': pattern }, { 'customerSnapshot.gstin': pattern }];
  }
  if (customerId) {
    const orderIds = await Order.find({ customer: customerId }).distinct('_id');
    query.order = { $in: orderIds };
    query.source = 'ONLINE_ORDER';
  }
  const [items, total] = await Promise.all([
    Invoice.find(query).sort({ invoiceDate: -1, createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Invoice.countDocuments(query)
  ]);
  return { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
}

function invoiceIdentifierQuery(identifier) {
  return mongoose.isValidObjectId(identifier) ? { _id: identifier } : { invoiceNumber: String(identifier || '').trim().toUpperCase() };
}

export async function getInvoice(identifier) {
  const invoice = await Invoice.findOne(invoiceIdentifierQuery(identifier));
  if (!invoice) throw new ApiError(404, 'Invoice not found.');
  return invoice;
}

export async function getCustomerInvoice(userId, identifier) {
  const orderIds = await Order.find({ customer: userId }).distinct('_id');
  const invoice = await Invoice.findOne({ ...invoiceIdentifierQuery(identifier), source: 'ONLINE_ORDER', order: { $in: orderIds } });
  if (!invoice) throw new ApiError(404, 'Invoice not found.');
  return invoice;
}

export async function getCustomerInvoiceForOrder(userId, orderIdentifier) {
  const orderQuery = mongoose.isValidObjectId(orderIdentifier) ? { _id: orderIdentifier } : { orderNumber: String(orderIdentifier || '').trim().toUpperCase() };
  const order = await Order.findOne({ ...orderQuery, customer: userId });
  if (!order) throw new ApiError(404, 'Order not found.');
  let invoice = await Invoice.findOne({ order: order._id, source: 'ONLINE_ORDER' });
  if (!invoice && order.status === 'CONFIRMED' && (order.paymentStatus === 'PAID' || order.paymentTerms?.mode === 'PAY_LATER')) invoice = await ensureOnlineInvoiceForOrder(order._id);
  return invoice;
}

export async function listBillingCustomers(queryParams = {}) {
  const query = { active: true };
  if (queryParams.q) {
    const escaped = String(queryParams.q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pattern = new RegExp(escaped, 'i');
    query.$or = [{ name: pattern }, { companyName: pattern }, { gstin: pattern }, { phone: pattern }];
  }
  return BillingCustomer.find(query).sort({ companyName: 1, name: 1 }).limit(50);
}

export async function saveBillingCustomer(staff, payload, id = null) {
  if (!String(payload.name || payload.companyName || '').trim()) throw new ApiError(400, 'Customer name or company name is required.');
  if (!String(payload.state || '').trim()) throw new ApiError(400, 'Customer state is required.');
  const values = {
    name: String(payload.name || payload.companyName || '').trim(), companyName: String(payload.companyName || '').trim(),
    email: String(payload.email || '').trim(), phone: String(payload.phone || '').trim(), gstin: String(payload.gstin || '').trim().toUpperCase(),
    pan: String(payload.pan || '').trim().toUpperCase(), billingAddress: String(payload.billingAddress || '').trim(),
    shippingAddress: String(payload.shippingAddress || '').trim(), city: String(payload.city || '').trim(), state: String(payload.state || '').trim(),
    postalCode: String(payload.postalCode || '').trim(), stateCode: String(payload.stateCode || '').trim(), updatedBy: staff._id
  };
  if (id) {
    const customer = await BillingCustomer.findByIdAndUpdate(id, { $set: values }, { new: true, runValidators: true });
    if (!customer) throw new ApiError(404, 'Saved billing customer not found.');
    return customer;
  }
  return BillingCustomer.create({ ...values, createdBy: staff._id });
}
