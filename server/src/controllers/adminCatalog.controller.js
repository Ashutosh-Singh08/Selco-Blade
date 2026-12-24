import { Category } from '../models/Category.js';
import { SpecificationDefinition } from '../models/SpecificationDefinition.js';
import { Product } from '../models/Product.js';
import { Application } from '../models/Application.js';
import { ProductSpecificationValue } from '../models/ProductSpecificationValue.js';
import { ApiError } from '../utils/ApiError.js';
import { generateUniqueSlug } from '../utils/slugify.js';
import { createProduct, deactivateProduct, getProductByIdentifier, listProducts, setProductStatus, updateProduct } from '../services/product.service.js';
import { getDefinitionsForCategory, normalizeSpecificationKey, resolveCategory, validateDefinitionRules } from '../services/specification.service.js';
import { logAudit } from '../services/audit.service.js';

function cleanAllowedValues(values = []) { return [...new Set(values.map(v => String(v).trim()).filter(Boolean))]; }

export async function adminListCatalogProducts(req, res) {
  const result = await listProducts({ ...req.query, status: req.query.status || 'ALL' });
  res.json({ success: true, data: result.items, pagination: result.pagination });
}

export async function adminGetCatalogProduct(req, res) {
  res.json({ success: true, data: await getProductByIdentifier(req.params.identifier, { includeInactive: true }) });
}

export async function adminCreateCatalogProduct(req, res) {
  if (!req.body.name || !req.body.sellingMode) throw new ApiError(400, 'Product name and selling mode are required.');
  const product = await createProduct(req.body);
  await logAudit(req, { action: 'PRODUCT_CREATED', entityType: 'PRODUCT', entityId: product._id, entityLabel: product.name, newValue: product });
  res.status(201).json({ success: true, data: product });
}

export async function adminUpdateCatalogProduct(req, res) {
  const before = await getProductByIdentifier(req.params.id, { includeInactive: true });
  const product = await updateProduct(req.params.id, req.body);
  await logAudit(req, { action: before.listedPrice?.amount !== product.listedPrice?.amount ? 'PRODUCT_PRICE_CHANGED' : 'PRODUCT_UPDATED', entityType: 'PRODUCT', entityId: product._id, entityLabel: product.name, oldValue: before, newValue: product });
  res.json({ success: true, data: product });
}

export async function adminDeactivateCatalogProduct(req, res) {
  const before = await getProductByIdentifier(req.params.id, { includeInactive: true });
  const product = await deactivateProduct(req.params.id);
  await logAudit(req, { action: 'PRODUCT_DEACTIVATED', entityType: 'PRODUCT', entityId: product._id, entityLabel: product.name, oldValue: { status: before.status }, newValue: { status: product.status } });
  res.json({ success: true, data: product });
}

export async function adminSetCatalogProductStatus(req, res) {
  const status = String(req.body.status || '').toUpperCase();
  if (!['ACTIVE', 'INACTIVE'].includes(status)) throw new ApiError(400, 'Status must be ACTIVE or INACTIVE.');
  const before = await getProductByIdentifier(req.params.id, { includeInactive: true });
  const product = await setProductStatus(req.params.id, status);
  await logAudit(req, {
    action: status === 'ACTIVE' ? 'PRODUCT_ACTIVATED' : 'PRODUCT_DEACTIVATED',
    entityType: 'PRODUCT', entityId: product._id, entityLabel: product.name,
    oldValue: { status: before.status }, newValue: { status: product.status }
  });
  res.json({ success: true, data: product });
}

export async function adminListApplications(req, res) {
  const query = {};
  if (req.query.status && req.query.status !== 'ALL') query.status = req.query.status;
  const applications = await Application.find(query).sort({ sortOrder: 1, name: 1 }).lean();
  const ids = applications.map((item) => item._id);
  const counts = await Product.aggregate([
    { $match: { applications: { $in: ids } } },
    { $unwind: '$applications' },
    { $match: { applications: { $in: ids } } },
    { $group: { _id: '$applications', count: { $sum: 1 } } }
  ]);
  const byId = new Map(counts.map((item) => [String(item._id), item.count]));
  res.json({ success: true, data: applications.map((item) => ({ ...item, productCount: byId.get(String(item._id)) ?? 0 })) });
}

export async function adminCreateApplication(req, res) {
  if (!req.body.name) throw new ApiError(400, 'Application name is required.');
  const slug = await generateUniqueSlug(Application, req.body.slug || req.body.name);
  const application = await Application.create({
    name: req.body.name,
    slug,
    shortDescription: req.body.shortDescription || '',
    seo: req.body.seo,
    description: req.body.description || '',
    imageUrl: req.body.imageUrl || '',
    sortOrder: Number(req.body.sortOrder || 0),
    status: req.body.status || 'ACTIVE'
  });
  await logAudit(req, { action: 'APPLICATION_CREATED', entityType: 'APPLICATION', entityId: application._id, entityLabel: application.name, newValue: application });
  res.status(201).json({ success: true, data: application });
}

export async function adminUpdateApplication(req, res) {
  const application = await Application.findById(req.params.id);
  if (!application) throw new ApiError(404, 'Application not found.');
  const before = application.toObject();
  for (const field of ['name','shortDescription','description','imageUrl','sortOrder','status','seo']) {
    if (req.body[field] !== undefined) application[field] = req.body[field];
  }
  if (req.body.slug || req.body.name) {
    application.slug = await generateUniqueSlug(Application, req.body.slug || req.body.name, { excludeId: application._id });
  }
  await application.save();
  await logAudit(req, {
    action: application.status === 'INACTIVE' && before.status !== 'INACTIVE' ? 'APPLICATION_DEACTIVATED' : application.status === 'ACTIVE' && before.status === 'INACTIVE' ? 'APPLICATION_ACTIVATED' : 'APPLICATION_UPDATED',
    entityType: 'APPLICATION', entityId: application._id, entityLabel: application.name, oldValue: before, newValue: application
  });
  res.json({ success: true, data: application });
}

export async function adminListCategories(req, res) {
  const categories = await Category.find(req.query.status && req.query.status !== 'ALL' ? { status: req.query.status } : {}).sort({ sortOrder: 1, name: 1 }).lean();
  const ids = categories.map(x => x._id);
  const [pc, sc] = await Promise.all([
    Product.aggregate([{ $match: { category: { $in: ids } } }, { $group: { _id: '$category', count: { $sum: 1 } } }]),
    SpecificationDefinition.aggregate([{ $match: { scope: 'CATEGORY', category: { $in: ids } } }, { $group: { _id: '$category', count: { $sum: 1 } } }])
  ]);
  const p = new Map(pc.map(x => [String(x._id), x.count])); const s = new Map(sc.map(x => [String(x._id), x.count]));
  res.json({ success: true, data: categories.map(x => ({ ...x, productCount: p.get(String(x._id)) || 0, specificationCount: s.get(String(x._id)) || 0 })) });
}

export async function adminCreateCategory(req, res) {
  if (!req.body.name) throw new ApiError(400, 'Category name is required.');
  const slug = await generateUniqueSlug(Category, req.body.slug || req.body.name);
  const category = await Category.create({ name: req.body.name, slug, description: req.body.description || '', sortOrder: Number(req.body.sortOrder || 0), status: req.body.status || 'ACTIVE' });
  await logAudit(req, { action: 'CATEGORY_CREATED', entityType: 'CATEGORY', entityId: category._id, entityLabel: category.name, newValue: category });
  res.status(201).json({ success: true, data: category });
}

export async function adminUpdateCategory(req, res) {
  const category = await Category.findById(req.params.id); if (!category) throw new ApiError(404, 'Category not found.');
  const before = category.toObject();
  for (const field of ['name','description','sortOrder','status']) if (req.body[field] !== undefined) category[field] = req.body[field];
  if (req.body.slug || req.body.name) category.slug = await generateUniqueSlug(Category, req.body.slug || req.body.name, { excludeId: category._id });
  await category.save();
  await logAudit(req, { action: category.status === 'INACTIVE' && before.status !== 'INACTIVE' ? 'CATEGORY_DEACTIVATED' : 'CATEGORY_UPDATED', entityType: 'CATEGORY', entityId: category._id, entityLabel: category.name, oldValue: before, newValue: category });
  res.json({ success: true, data: category });
}

export async function adminListSpecifications(req, res) {
  const query = {}; if (req.query.status && req.query.status !== 'ALL') query.status = req.query.status; if (req.query.scope) query.scope = req.query.scope;
  if (req.query.category) { const category = await resolveCategory(req.query.category); query.$or = [{ scope: 'COMMON', category: null }, { scope: 'CATEGORY', category: category._id }]; }
  const defs = await SpecificationDefinition.find(query).populate('category','name slug status').sort({ scope:1, sortOrder:1, name:1 });
  res.json({ success: true, data: defs });
}

export async function adminCreateSpecification(req, res) {
  const payload = { ...req.body };
  if (!payload.name || !payload.scope || !payload.valueType) throw new ApiError(400, 'Name, scope and value type are required.');
  payload.category = payload.scope === 'CATEGORY' ? (await resolveCategory(payload.categoryId || payload.category, { requireActive: true }))._id : null;
  payload.key = normalizeSpecificationKey(payload.key || payload.name); payload.allowedValues = cleanAllowedValues(payload.allowedValues); validateDefinitionRules(payload);
  const definition = await SpecificationDefinition.create({ name: payload.name, key: payload.key, scope: payload.scope, category: payload.category, valueType: payload.valueType, unit: payload.unit || null, required: Boolean(payload.required), allowedValues: payload.allowedValues, validation: payload.validation || {}, status: payload.status || 'ACTIVE', sortOrder: Number(payload.sortOrder || 0) });
  await logAudit(req, { action: 'SPECIFICATION_CREATED', entityType: 'SPECIFICATION', entityId: definition._id, entityLabel: definition.name, newValue: definition });
  res.status(201).json({ success: true, data: definition });
}

export async function adminUpdateSpecification(req, res) {
  const definition = await SpecificationDefinition.findById(req.params.id); if (!definition) throw new ApiError(404, 'Specification definition not found.');
  const before = definition.toObject(); const isUsed = Boolean(await ProductSpecificationValue.exists({ definition: definition._id }));
  const requestedKey = req.body.key ? normalizeSpecificationKey(req.body.key) : definition.key;
  const requestedScope = req.body.scope ?? definition.scope;
  const requestedType = req.body.valueType ?? definition.valueType;
  const requestedUnit = req.body.unit !== undefined ? req.body.unit : definition.unit;
  const requestedCategory = req.body.categoryId ?? req.body.category;
  const structuralChanged = requestedKey !== definition.key || requestedScope !== definition.scope || requestedType !== definition.valueType || String(requestedUnit ?? '') !== String(definition.unit ?? '') || (requestedCategory !== undefined && String(requestedCategory || '') !== String(definition.category || ''));
  if (isUsed && structuralChanged) throw new ApiError(409, 'This specification is already used by products. Structural fields cannot be changed; create a new definition instead.');
  const next = { name: req.body.name ?? definition.name, key: requestedKey, scope: requestedScope, category: definition.category, valueType: requestedType, unit: requestedUnit, required: req.body.required !== undefined ? req.body.required : definition.required, allowedValues: req.body.allowedValues !== undefined ? cleanAllowedValues(req.body.allowedValues) : definition.allowedValues, validation: req.body.validation !== undefined ? req.body.validation : definition.validation, status: req.body.status ?? definition.status, sortOrder: req.body.sortOrder ?? definition.sortOrder };
  if (!isUsed && next.scope === 'CATEGORY' && (req.body.categoryId || req.body.category)) next.category = (await resolveCategory(req.body.categoryId || req.body.category, { requireActive: true }))._id;
  if (!isUsed && next.scope === 'COMMON') next.category = null; validateDefinitionRules(next); Object.assign(definition, next); await definition.save();
  await logAudit(req, { action: definition.status === 'INACTIVE' && before.status !== 'INACTIVE' ? 'SPECIFICATION_DEACTIVATED' : 'SPECIFICATION_UPDATED', entityType: 'SPECIFICATION', entityId: definition._id, entityLabel: definition.name, oldValue: before, newValue: definition });
  res.json({ success: true, data: definition });
}
