import { storefrontFilter } from '../models/catalogueFields.js';
import mongoose from 'mongoose';
import { Product } from '../models/Product.js';
import { Application } from '../models/Application.js';
import { ProductSpecificationValue } from '../models/ProductSpecificationValue.js';
import { ApiError } from '../utils/ApiError.js';
import { generateUniqueSlug } from '../utils/slugify.js';
import {
  getProductSpecificationValues,
  prepareProductSpecificationValues,
  replaceProductSpecificationValues,
  resolveCategory,
  serializeSpecificationValue
} from './specification.service.js';

function productView(product, specRecords = []) {
  const plain = product.toObject ? product.toObject() : product;
  return {
    ...plain,
    specifications: specRecords
      .filter((record) => record.definitionSnapshot?.key !== 'application')
      .map((record) => ({
        definitionId: record.definition?._id ?? record.definition,
        name: record.definitionSnapshot.name,
        key: record.definitionSnapshot.key,
        valueType: record.definitionSnapshot.valueType,
        unit: record.definitionSnapshot.unit,
        value: serializeSpecificationValue(record),
        definitionStatus: record.definition?.status ?? null
      }))
  };
}

async function resolveApplicationIds(values = [], { requireActive = true } = {}) {
  if (!Array.isArray(values) || values.length === 0) return [];
  const ids = [...new Set(values.map((value) => String(value)).filter(Boolean))];
  const objectIds = ids.filter((value) => mongoose.isValidObjectId(value));
  const slugs = ids.filter((value) => !mongoose.isValidObjectId(value)).map((value) => value.toLowerCase());
  const query = { $or: [] };
  if (objectIds.length) query.$or.push({ _id: { $in: objectIds } });
  if (slugs.length) query.$or.push({ slug: { $in: slugs } });
  if (!query.$or.length) return [];
  if (requireActive) query.status = 'ACTIVE';
  const docs = await Application.find(query).select('_id').lean();
  if (docs.length !== ids.length) throw new ApiError(400, 'One or more selected applications are invalid or inactive.');
  return docs.map((doc) => doc._id);
}

export async function getProductByIdentifier(identifier, { includeInactive = false } = {}) {
  const query = mongoose.isValidObjectId(identifier)
    ? { _id: identifier }
    : { slug: String(identifier).toLowerCase() };
  if (!includeInactive) query.status = 'ACTIVE';

  const product = await Product.findOne(query).populate('category', 'name slug description status')
    .populate('applications', 'name slug shortDescription description imageUrl status sortOrder');
  if (!product) throw new ApiError(404, 'Product not found.');

  const specifications = await getProductSpecificationValues(product._id);
  return productView(product, specifications);
}

export async function listProducts(queryParams = {}) {
  const {
    q,
    category,
    application,
    sellingMode,
    status = 'ACTIVE',
    minPrice,
    maxPrice,
    sort = 'newest'
  } = queryParams;
  const page = Math.max(Number(queryParams.page) || 1, 1);
  const limit = Math.min(Math.max(Number(queryParams.limit) || 20, 1), 100);

  const query = {};
  if (status !== 'ALL') query.status = status;
  if (queryParams.storefront === '1') Object.assign(query, storefrontFilter());
  if (sellingMode) query.sellingMode = sellingMode;

  if (category) {
    const categoryDoc = await resolveCategory(category);
    query.category = categoryDoc._id;
  }

  if (application) {
    const applicationQuery = mongoose.isValidObjectId(application)
      ? { _id: application, status: 'ACTIVE' }
      : { slug: String(application).toLowerCase(), status: 'ACTIVE' };
    const applicationDoc = await Application.findOne(applicationQuery).select('_id').lean();
    if (!applicationDoc) throw new ApiError(404, 'Application not found.');
    query.applications = applicationDoc._id;
  }

  if (q) query.$text = { $search: String(q) };

  if (minPrice !== undefined || maxPrice !== undefined) {
    query['listedPrice.amount'] = {};
    if (minPrice !== undefined) query['listedPrice.amount'].$gte = Number(minPrice);
    if (maxPrice !== undefined) query['listedPrice.amount'].$lte = Number(maxPrice);
  }

  const sortMap = {
    newest: { createdAt: -1 },
    oldest: { createdAt: 1 },
    priceAsc: { 'listedPrice.amount': 1 },
    priceDesc: { 'listedPrice.amount': -1 },
    nameAsc: { name: 1 }
  };

  const [products, total] = await Promise.all([
    Product.find(query)
      .populate('category', 'name slug status')
      .populate('applications', 'name slug shortDescription imageUrl status sortOrder')
      .sort(sortMap[sort] ?? sortMap.newest)
      .skip((page - 1) * limit)
      .limit(limit),
    Product.countDocuments(query)
  ]);

  const specRecords = await getProductSpecificationValues(products.map((product) => product._id));
  const groupedSpecs = new Map();
  for (const record of specRecords) {
    const key = String(record.product);
    if (!groupedSpecs.has(key)) groupedSpecs.set(key, []);
    groupedSpecs.get(key).push(record);
  }

  return {
    items: products.map((product) => productView(product, groupedSpecs.get(String(product._id)) ?? [])),
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit)
    }
  };
}

export async function createProduct(payload) {
  const category = await resolveCategory(payload.categoryId ?? payload.category, { requireActive: true });
  const specifications = await prepareProductSpecificationValues(category._id, payload.specifications ?? []);
  const applicationIds = await resolveApplicationIds(payload.applicationIds ?? payload.applications ?? []);
  const slug = await generateUniqueSlug(Product, payload.slug || payload.name);

  const productPayload = {
    name: payload.name,
    slug,
    sku: payload.sku || undefined,
    category: category._id,
    applications: applicationIds,
    seo: payload.seo,
    shortDescription: payload.shortDescription ?? '',
    description: payload.description ?? '',
    sellingMode: payload.sellingMode,
    listedPrice: payload.listedPrice ?? { amount: null, currency: 'INR' },
    moq: payload.moq ?? 1,
    bulkPricing: payload.bulkPricing ?? {},
    largeOrderVerification: payload.largeOrderVerification ?? {},
    manufacturingWorkflow: payload.manufacturingWorkflow ?? undefined,
    images: payload.images ?? [],
    status: payload.status ?? 'ACTIVE'
  };

  const product = await Product.create(productPayload);
  try {
    await replaceProductSpecificationValues(product._id, specifications);
  } catch (error) {
    await Product.deleteOne({ _id: product._id });
    throw error;
  }

  return getProductByIdentifier(product._id, { includeInactive: true });
}

export async function updateProduct(productId, payload) {
  const product = await Product.findById(productId);
  if (!product) throw new ApiError(404, 'Product not found.');

  let targetCategoryId = product.category;
  const categoryChanging = payload.categoryId || payload.category;
  if (categoryChanging) {
    const category = await resolveCategory(payload.categoryId ?? payload.category, { requireActive: true });
    targetCategoryId = category._id;
    if (String(category._id) !== String(product.category) && !Array.isArray(payload.specifications)) {
      throw new ApiError(
        400,
        'When changing a product category, send the complete specifications array for the new category.'
      );
    }
  }

  let preparedSpecifications = null;
  if (Array.isArray(payload.specifications)) {
    preparedSpecifications = await prepareProductSpecificationValues(targetCategoryId, payload.specifications);
  }

  let applicationIds = null;
  if (Array.isArray(payload.applicationIds) || Array.isArray(payload.applications)) {
    applicationIds = await resolveApplicationIds(payload.applicationIds ?? payload.applications);
  }

  const fields = [
    'name',
    'sku',
    'shortDescription',
    'seo',
    'description',
    'sellingMode',
    'listedPrice',
    'moq',
    'bulkPricing',
    'largeOrderVerification',
    'manufacturingWorkflow',
    'images',
    'status'
  ];

  for (const field of fields) {
    if (payload[field] !== undefined) product[field] = payload[field];
  }
  if (applicationIds) product.applications = applicationIds;
  product.category = targetCategoryId;

  if (payload.slug || payload.name) {
    product.slug = await generateUniqueSlug(Product, payload.slug || payload.name, {
      excludeId: product._id
    });
  }

  await product.save();
  if (preparedSpecifications) {
    await replaceProductSpecificationValues(product._id, preparedSpecifications);
  }

  return getProductByIdentifier(product._id, { includeInactive: true });
}

export async function deactivateProduct(productId) {
  const product = await Product.findById(productId);
  if (!product) throw new ApiError(404, 'Product not found.');
  product.status = 'INACTIVE';
  await product.save();
  return getProductByIdentifier(product._id, { includeInactive: true });
}


export async function setProductStatus(productId, status) {
  if (!['ACTIVE', 'INACTIVE'].includes(status)) throw new ApiError(400, 'Product status must be ACTIVE or INACTIVE.');
  const product = await Product.findById(productId);
  if (!product) throw new ApiError(404, 'Product not found.');
  product.status = status;
  await product.save();
  return getProductByIdentifier(product._id, { includeInactive: true });
}

export async function purgeProductForDevelopment(productId) {
  if (process.env.NODE_ENV === 'production') {
    throw new ApiError(403, 'Development purge is disabled in production.');
  }
  const product = await Product.findById(productId);
  if (!product) throw new ApiError(404, 'Product not found.');
  await ProductSpecificationValue.deleteMany({ product: product._id });
  await product.deleteOne();
  return { deleted: true, productId };
}
