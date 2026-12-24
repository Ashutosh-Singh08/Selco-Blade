import { storefrontFilter } from '../models/catalogueFields.js';
import mongoose from 'mongoose';
import { Category } from '../models/Category.js';
import { Product } from '../models/Product.js';
import { SpecificationDefinition } from '../models/SpecificationDefinition.js';
import { ApiError } from '../utils/ApiError.js';
import { generateUniqueSlug } from '../utils/slugify.js';

export async function listCategories(req, res) {
  const query = {};
  const status = req.query.status ?? 'ACTIVE';
  if (status !== 'ALL') query.status = status;

  const categories = await Category.find(query).sort({ sortOrder: 1, name: 1 }).lean();
  const ids = categories.map((category) => category._id);

  const [productCounts, specCounts] = await Promise.all([
    Product.aggregate([
      { $match: { status: 'ACTIVE', category: { $in: ids }, ...storefrontFilter() } },
      { $group: { _id: '$category', count: { $sum: 1 } } }
    ]),
    SpecificationDefinition.aggregate([
      { $match: { scope: 'CATEGORY', category: { $in: ids } } },
      { $group: { _id: '$category', count: { $sum: 1 } } }
    ])
  ]);

  const productsByCategory = new Map(productCounts.map((item) => [String(item._id), item.count]));
  const specsByCategory = new Map(specCounts.map((item) => [String(item._id), item.count]));

  res.json({
    success: true,
    data: categories.map((category) => ({
      ...category,
      productCount: productsByCategory.get(String(category._id)) ?? 0,
      specificationCount: specsByCategory.get(String(category._id)) ?? 0
    }))
  });
}

export async function getCategory(req, res) {
  const identifier = req.params.identifier;
  const query = mongoose.isValidObjectId(identifier)
    ? { _id: identifier }
    : { slug: String(identifier).toLowerCase() };

  const category = await Category.findOne(query).lean();
  if (!category) throw new ApiError(404, 'Category not found.');

  const specifications = await SpecificationDefinition.find({
    $or: [
      { scope: 'COMMON', category: null },
      { scope: 'CATEGORY', category: category._id }
    ]
  })
    .sort({ scope: 1, sortOrder: 1, name: 1 })
    .lean();

  res.json({ success: true, data: { ...category, specifications } });
}

export async function createCategory(req, res) {
  const { name, description = '', sortOrder = 0, status = 'ACTIVE' } = req.body;
  if (!name) throw new ApiError(400, 'Category name is required.');

  const slug = await generateUniqueSlug(Category, req.body.slug || name);
  const category = await Category.create({ name, slug, description, sortOrder, status });

  res.status(201).json({ success: true, data: category });
}

export async function updateCategory(req, res) {
  const category = await Category.findById(req.params.id);
  if (!category) throw new ApiError(404, 'Category not found.');

  if (req.body.name !== undefined) category.name = req.body.name;
  if (req.body.description !== undefined) category.description = req.body.description;
  if (req.body.sortOrder !== undefined) category.sortOrder = req.body.sortOrder;
  if (req.body.status !== undefined) category.status = req.body.status;

  if (req.body.slug || req.body.name) {
    category.slug = await generateUniqueSlug(Category, req.body.slug || req.body.name, {
      excludeId: category._id
    });
  }

  await category.save();
  res.json({ success: true, data: category });
}

export async function deactivateCategory(req, res) {
  const category = await Category.findById(req.params.id);
  if (!category) throw new ApiError(404, 'Category not found.');
  category.status = 'INACTIVE';
  await category.save();

  res.json({
    success: true,
    message: 'Category deactivated. Existing products and historical data are preserved.',
    data: category
  });
}
