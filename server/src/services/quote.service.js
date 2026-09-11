import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { Category } from '../models/Category.js';
import { Product } from '../models/Product.js';
import { Quote } from '../models/Quote.js';
import { QuoteItem } from '../models/QuoteItem.js';
import { ProductSpecificationValue } from '../models/ProductSpecificationValue.js';
import { ApiError } from '../utils/ApiError.js';
import { canQuoteTransition, isQuoteLocked, quoteIsExpired } from '../utils/quoteRules.js';
import { getDefinitionsForCategory, resolveCategory } from './specification.service.js';
import { validateSpecificationValue } from '../utils/specificationValidation.js';

function quoteNumber() {
  const date = new Date().toISOString().slice(0, 10).replaceAll('-', '');
  return `SEL-Q-${date}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

function contactSnapshot(user, input = {}) {
  const name = String(input.name || user.name || '').trim();
  const phone = String(input.phone ?? user.phone ?? '').trim();
  const companyName = String(input.companyName ?? user.companyName ?? '').trim();
  if (name.length < 2) throw new ApiError(400, 'Contact name is required.');
  if (!phone) throw new ApiError(400, 'A contact phone number is required for quotation requests.');
  return {
    name,
    email: user.email,
    phone,
    companyName,
    gstin: user.gstin || '',
    accountType: user.accountType
  };
}

function typedSpecSnapshot(definition, typedValue) {
  return {
    definition: definition._id,
    name: definition.name,
    key: definition.key,
    valueType: definition.valueType,
    unit: definition.unit ?? null,
    numberValue: typedValue.numberValue ?? null,
    textValue: typedValue.textValue ?? null,
    booleanValue: typedValue.booleanValue ?? null,
    measurementValue: typedValue.measurementValue ?? { amount: null, unit: null }
  };
}

async function prepareCustomSpecifications(categoryId, supplied = []) {
  const definitions = await getDefinitionsForCategory(categoryId, { activeOnly: true });
  const definitionMap = new Map(definitions.map((definition) => [String(definition._id), definition]));
  const suppliedMap = new Map();

  for (const item of supplied) {
    if (!item?.definitionId) throw new ApiError(400, 'Each quote specification requires definitionId.');
    const key = String(item.definitionId);
    if (suppliedMap.has(key)) throw new ApiError(400, 'Duplicate quote specification supplied.');
    if (!definitionMap.has(key)) throw new ApiError(400, 'A supplied specification does not belong to this category or is inactive.');
    suppliedMap.set(key, item.value);
  }

  for (const definition of definitions) {
    if (definition.required && !suppliedMap.has(String(definition._id))) {
      throw new ApiError(400, `Specification "${definition.name}" is required.`);
    }
  }

  const result = [];
  for (const [definitionId, rawValue] of suppliedMap.entries()) {
    const definition = definitionMap.get(definitionId);
    const typed = validateSpecificationValue(definition, rawValue);
    if (typed) result.push(typedSpecSnapshot(definition, typed));
  }
  return result;
}

async function snapshotProductSpecifications(productId) {
  const records = await ProductSpecificationValue.find({ product: productId }).sort({ 'definitionSnapshot.name': 1 });
  return records.map((record) => ({
    definition: record.definition,
    name: record.definitionSnapshot.name,
    key: record.definitionSnapshot.key,
    valueType: record.definitionSnapshot.valueType,
    unit: record.definitionSnapshot.unit ?? null,
    numberValue: record.numberValue ?? null,
    textValue: record.textValue ?? null,
    booleanValue: record.booleanValue ?? null,
    measurementValue: record.measurementValue ?? { amount: null, unit: null }
  }));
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

async function populateQuote(quote, { admin = false } = {}) {
  const doc = quote?.populate ? quote : await Quote.findById(quote);
  if (!doc) throw new ApiError(404, 'Quote not found.');
  await doc.populate('customer', 'name email phone accountType companyName gstin role status');
  const items = await QuoteItem.find({ quote: doc._id }).sort({ createdAt: 1 });
  const plain = doc.toObject();
  if (!admin) delete plain.adminNotes;
  return {
    ...plain,
    items: items.map((item) => ({
      ...item.toObject(),
      specifications: item.specifications.map(serializeSpec)
    }))
  };
}

function pushHistory(quote, to, { byUser = null, byRole = 'SYSTEM', note = '' } = {}) {
  const from = quote.status;
  quote.status = to;
  quote.statusHistory.push({ from, to, note, byUser, byRole, at: new Date() });
}

function assertTransition(quote, to) {
  if (!canQuoteTransition(quote.status, to)) {
    throw new ApiError(409, `Quote cannot move from ${quote.status} to ${to}.`);
  }
}

export async function expireDueQuotes() {
  const due = await Quote.find({ status: 'QUOTE_SENT', validUntil: { $lte: new Date() } });
  for (const quote of due) {
    if (!quoteIsExpired(quote)) continue;
    pushHistory(quote, 'EXPIRED', { note: 'Quote validity period ended.' });
    quote.expiredAt = new Date();
    quote.lockedAt = quote.expiredAt;
    await quote.save();
  }
}

export async function createQuoteRequest(user, payload) {
  const requestType = payload.requestType === 'BULK_PRICE' ? 'BULK_PRICE' : 'CUSTOM_CONFIGURATION';
  const quantity = Number(payload.quantity);
  if (!Number.isInteger(quantity) || quantity < 1) throw new ApiError(400, 'Quantity must be a whole number of at least 1.');

  let product = null;
  let category = null;
  let specifications = [];

  if (payload.productId || payload.product) {
    const identifier = payload.productId || payload.product;
    const productQuery = mongoose.isValidObjectId(identifier) ? { _id: identifier } : { slug: String(identifier).toLowerCase() };
    product = await Product.findOne({ ...productQuery, status: 'ACTIVE' }).populate('category', 'name slug status');
    if (!product) throw new ApiError(404, 'Product not found.');
    category = product.category;
  }

  if (!category) {
    category = await resolveCategory(payload.categoryId || payload.category, { requireActive: true });
  }

  if (requestType === 'BULK_PRICE') {
    if (!product) throw new ApiError(400, 'Bulk pricing requests must reference a listed product.');
    if (!['STANDARD', 'BOTH'].includes(product.sellingMode)) throw new ApiError(400, 'This product is not available for bulk listed-product pricing.');
    if (quantity < product.moq) throw new ApiError(400, `Quantity must meet the product MOQ of ${product.moq}.`);
    specifications = await snapshotProductSpecifications(product._id);
  } else {
    if (product && !['CUSTOM', 'BOTH'].includes(product.sellingMode)) {
      throw new ApiError(400, 'This product does not support custom configuration quotes. Use a bulk-price request instead.');
    }
    specifications = await prepareCustomSpecifications(category._id, payload.specifications || []);
  }

  const quote = await Quote.create({
    quoteNumber: quoteNumber(),
    customer: user._id,
    contactSnapshot: contactSnapshot(user, payload.contact),
    requestType,
    status: 'QUOTE_REQUESTED',
    statusHistory: [{ from: null, to: 'QUOTE_REQUESTED', note: 'Customer submitted quotation request.', byUser: user._id, byRole: user.role, at: new Date() }]
  });

  try {
    await QuoteItem.create({
      quote: quote._id,
      product: product?._id ?? null,
      category: category._id,
      productSnapshot: product ? {
        name: product.name,
        sku: product.sku || '',
        slug: product.slug,
        sellingMode: product.sellingMode,
        listedPrice: product.listedPrice
      } : {},
      categorySnapshot: { name: category.name, slug: category.slug },
      quantity,
      specifications,
      application: String(payload.application || '').trim(),
      machineDetails: String(payload.machineDetails || '').trim(),
      additionalRequirements: String(payload.additionalRequirements || '').trim()
    });
  } catch (error) {
    await quote.deleteOne();
    throw error;
  }

  return populateQuote(quote);
}

export async function listCustomerQuotes(userId) {
  await expireDueQuotes();
  const quotes = await Quote.find({ customer: userId }).sort({ createdAt: -1 });
  return Promise.all(quotes.map((quote) => populateQuote(quote)));
}

export async function getCustomerQuote(userId, identifier) {
  await expireDueQuotes();
  const query = mongoose.isValidObjectId(identifier) ? { _id: identifier } : { quoteNumber: String(identifier).toUpperCase() };
  const quote = await Quote.findOne({ ...query, customer: userId });
  if (!quote) throw new ApiError(404, 'Quote not found.');
  return populateQuote(quote);
}

export async function acceptCustomerQuote(userId, identifier) {
  await expireDueQuotes();
  const quote = await Quote.findOne({
    customer: userId,
    $or: mongoose.isValidObjectId(identifier) ? [{ _id: identifier }] : [{ quoteNumber: String(identifier).toUpperCase() }]
  });
  if (!quote) throw new ApiError(404, 'Quote not found.');
  if (quoteIsExpired(quote)) throw new ApiError(409, 'This quote has expired.');
  assertTransition(quote, 'CUSTOMER_ACCEPTED');
  pushHistory(quote, 'CUSTOMER_ACCEPTED', { byUser: userId, byRole: 'CUSTOMER', note: 'Customer accepted the quotation.' });
  quote.acceptedAt = new Date();
  quote.lockedAt = quote.acceptedAt;
  await quote.save();
  return populateQuote(quote);
}

export async function declineCustomerQuote(userId, identifier, note = '') {
  await expireDueQuotes();
  const query = mongoose.isValidObjectId(identifier) ? { _id: identifier } : { quoteNumber: String(identifier).toUpperCase() };
  const quote = await Quote.findOne({ ...query, customer: userId });
  if (!quote) throw new ApiError(404, 'Quote not found.');
  assertTransition(quote, 'DECLINED');
  pushHistory(quote, 'DECLINED', { byUser: userId, byRole: 'CUSTOMER', note: note || 'Customer declined the quotation.' });
  quote.declinedAt = new Date();
  quote.lockedAt = quote.declinedAt;
  await quote.save();
  return populateQuote(quote);
}

export async function cancelCustomerQuote(userId, identifier, note = '') {
  const query = mongoose.isValidObjectId(identifier) ? { _id: identifier } : { quoteNumber: String(identifier).toUpperCase() };
  const quote = await Quote.findOne({ ...query, customer: userId });
  if (!quote) throw new ApiError(404, 'Quote not found.');
  assertTransition(quote, 'CANCELLED');
  pushHistory(quote, 'CANCELLED', { byUser: userId, byRole: 'CUSTOMER', note: note || 'Customer cancelled the request before accepting a quote.' });
  quote.cancelledAt = new Date();
  quote.lockedAt = quote.cancelledAt;
  await quote.save();
  return populateQuote(quote);
}

export async function listAdminQuotes(queryParams = {}) {
  await expireDueQuotes();
  const page = Math.max(Number(queryParams.page) || 1, 1);
  const limit = Math.min(Math.max(Number(queryParams.limit) || 30, 1), 100);
  const query = {};
  if (queryParams.status && queryParams.status !== 'ALL') query.status = queryParams.status;
  if (queryParams.requestType && queryParams.requestType !== 'ALL') query.requestType = queryParams.requestType;
  if (queryParams.q) {
    const pattern = new RegExp(String(queryParams.q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    query.$or = [
      { quoteNumber: pattern },
      { 'contactSnapshot.name': pattern },
      { 'contactSnapshot.email': pattern },
      { 'contactSnapshot.companyName': pattern }
    ];
  }
  const [quotes, total] = await Promise.all([
    Quote.find(query).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Quote.countDocuments(query)
  ]);
  return {
    items: await Promise.all(quotes.map((quote) => populateQuote(quote, { admin: true }))),
    pagination: { page, limit, total, pages: Math.ceil(total / limit) }
  };
}

export async function getAdminQuote(identifier) {
  await expireDueQuotes();
  const query = mongoose.isValidObjectId(identifier) ? { _id: identifier } : { quoteNumber: String(identifier).toUpperCase() };
  const quote = await Quote.findOne(query);
  if (!quote) throw new ApiError(404, 'Quote not found.');
  return populateQuote(quote, { admin: true });
}

export async function markQuoteUnderReview(identifier, staff, note = '') {
  const quote = await Quote.findById(identifier);
  if (!quote) throw new ApiError(404, 'Quote not found.');
  if (isQuoteLocked(quote)) throw new ApiError(409, 'Locked quotes cannot be changed.');
  assertTransition(quote, 'UNDER_REVIEW');
  pushHistory(quote, 'UNDER_REVIEW', { byUser: staff._id, byRole: staff.role, note: note || 'Selco started reviewing the request.' });
  await quote.save();
  return populateQuote(quote, { admin: true });
}

export async function sendQuote(identifier, staff, payload) {
  const quote = await Quote.findById(identifier);
  if (!quote) throw new ApiError(404, 'Quote not found.');
  if (isQuoteLocked(quote)) throw new ApiError(409, 'Locked quotes cannot be changed.');
  assertTransition(quote, 'QUOTE_SENT');

  const amount = Number(payload.amount);
  if (!Number.isFinite(amount) || amount <= 0) throw new ApiError(400, 'Quoted amount must be greater than zero.');
  const validUntil = new Date(payload.validUntil);
  if (Number.isNaN(validUntil.getTime()) || validUntil.getTime() <= Date.now()) throw new ApiError(400, 'Quote validity must be a future date/time.');

  quote.commercial = {
    amount,
    currency: String(payload.currency || 'INR').trim().toUpperCase(),
    pricingNotes: String(payload.pricingNotes || '').trim()
  };
  quote.validUntil = validUntil;
  quote.adminNotes = String(payload.adminNotes ?? quote.adminNotes ?? '').trim();
  pushHistory(quote, 'QUOTE_SENT', { byUser: staff._id, byRole: staff.role, note: payload.historyNote || 'Commercial quotation sent to customer.' });
  quote.sentAt = new Date();
  await quote.save();
  return populateQuote(quote, { admin: true });
}

export async function declineQuoteByAdmin(identifier, staff, note = '') {
  const quote = await Quote.findById(identifier);
  if (!quote) throw new ApiError(404, 'Quote not found.');
  if (isQuoteLocked(quote)) throw new ApiError(409, 'Locked quotes cannot be changed.');
  assertTransition(quote, 'DECLINED');
  pushHistory(quote, 'DECLINED', { byUser: staff._id, byRole: staff.role, note: note || 'Selco declined the quotation request.' });
  quote.declinedAt = new Date();
  quote.lockedAt = quote.declinedAt;
  await quote.save();
  return populateQuote(quote, { admin: true });
}

export async function updateAdminNotes(identifier, staff, notes) {
  const quote = await Quote.findById(identifier);
  if (!quote) throw new ApiError(404, 'Quote not found.');
  if (isQuoteLocked(quote)) throw new ApiError(409, 'Locked quotes cannot be changed.');
  quote.adminNotes = String(notes || '').trim();
  quote.statusHistory.push({ from: quote.status, to: quote.status, note: 'Internal admin notes updated.', byUser: staff._id, byRole: staff.role, at: new Date() });
  await quote.save();
  return populateQuote(quote, { admin: true });
}
