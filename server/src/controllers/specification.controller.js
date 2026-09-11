import mongoose from 'mongoose';
import { SpecificationDefinition } from '../models/SpecificationDefinition.js';
import { ProductSpecificationValue } from '../models/ProductSpecificationValue.js';
import { ApiError } from '../utils/ApiError.js';
import {
  getDefinitionsForCategory,
  normalizeSpecificationKey,
  resolveCategory,
  validateDefinitionRules
} from '../services/specification.service.js';

function cleanAllowedValues(values = []) {
  return [...new Set(values.map((value) => String(value).trim()).filter(Boolean))];
}

export async function listSpecifications(req, res) {
  if (req.query.category) {
    const category = await resolveCategory(req.query.category);
    const definitions = await getDefinitionsForCategory(category._id, {
      activeOnly: (req.query.status ?? 'ACTIVE') !== 'ALL'
    });
    res.json({ success: true, data: definitions });
    return;
  }

  const query = {};
  const status = req.query.status ?? 'ACTIVE';
  if (status !== 'ALL') query.status = status;
  if (req.query.scope) query.scope = req.query.scope;

  const definitions = await SpecificationDefinition.find(query)
    .populate('category', 'name slug status')
    .sort({ scope: 1, sortOrder: 1, name: 1 });

  res.json({ success: true, data: definitions });
}

export async function getSpecification(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError(400, 'Invalid specification id.');
  const definition = await SpecificationDefinition.findById(req.params.id).populate(
    'category',
    'name slug status'
  );
  if (!definition) throw new ApiError(404, 'Specification definition not found.');
  res.json({ success: true, data: definition });
}

export async function createSpecification(req, res) {
  const payload = { ...req.body };
  if (!payload.name) throw new ApiError(400, 'Specification name is required.');
  if (!payload.scope) throw new ApiError(400, 'Specification scope is required.');
  if (!payload.valueType) throw new ApiError(400, 'Specification valueType is required.');

  if (payload.scope === 'CATEGORY') {
    const category = await resolveCategory(payload.categoryId ?? payload.category, { requireActive: true });
    payload.category = category._id;
  } else {
    payload.category = null;
  }

  payload.key = normalizeSpecificationKey(payload.key || payload.name);
  if (!payload.key) throw new ApiError(400, 'Specification key is invalid.');
  payload.allowedValues = cleanAllowedValues(payload.allowedValues);
  validateDefinitionRules(payload);

  const definition = await SpecificationDefinition.create({
    name: payload.name,
    key: payload.key,
    scope: payload.scope,
    category: payload.category,
    valueType: payload.valueType,
    unit: payload.unit ?? null,
    required: payload.required ?? false,
    allowedValues: payload.allowedValues,
    validation: payload.validation ?? {},
    status: payload.status ?? 'ACTIVE',
    sortOrder: payload.sortOrder ?? 0
  });

  res.status(201).json({ success: true, data: definition });
}

export async function updateSpecification(req, res) {
  const definition = await SpecificationDefinition.findById(req.params.id);
  if (!definition) throw new ApiError(404, 'Specification definition not found.');

  const isUsed = Boolean(await ProductSpecificationValue.exists({ definition: definition._id }));
  const structuralFields = ['key', 'scope', 'category', 'categoryId', 'valueType', 'unit'];
  if (isUsed && structuralFields.some((field) => req.body[field] !== undefined)) {
    throw new ApiError(
      409,
      'This specification is already used by products. Its key/scope/category/type/unit cannot be changed; create a new definition instead.'
    );
  }

  const next = {
    name: req.body.name ?? definition.name,
    key: req.body.key ? normalizeSpecificationKey(req.body.key) : definition.key,
    scope: req.body.scope ?? definition.scope,
    category: definition.category,
    valueType: req.body.valueType ?? definition.valueType,
    unit: req.body.unit !== undefined ? req.body.unit : definition.unit,
    required: req.body.required !== undefined ? req.body.required : definition.required,
    allowedValues:
      req.body.allowedValues !== undefined
        ? cleanAllowedValues(req.body.allowedValues)
        : definition.allowedValues,
    validation: req.body.validation !== undefined ? req.body.validation : definition.validation,
    status: req.body.status ?? definition.status,
    sortOrder: req.body.sortOrder ?? definition.sortOrder
  };

  if (!isUsed && next.scope === 'CATEGORY' && (req.body.categoryId || req.body.category)) {
    const category = await resolveCategory(req.body.categoryId ?? req.body.category, { requireActive: true });
    next.category = category._id;
  }
  if (!isUsed && next.scope === 'COMMON') next.category = null;

  validateDefinitionRules(next);
  Object.assign(definition, next);
  await definition.save();

  res.json({ success: true, data: definition });
}

export async function deactivateSpecification(req, res) {
  const definition = await SpecificationDefinition.findById(req.params.id);
  if (!definition) throw new ApiError(404, 'Specification definition not found.');
  definition.status = 'INACTIVE';
  await definition.save();

  res.json({
    success: true,
    message: 'Specification definition deactivated. Existing product values are preserved.',
    data: definition
  });
}
