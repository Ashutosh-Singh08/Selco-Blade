import mongoose from 'mongoose';
import { Category } from '../models/Category.js';
import { SpecificationDefinition } from '../models/SpecificationDefinition.js';
import { ProductSpecificationValue } from '../models/ProductSpecificationValue.js';
import { ApiError } from '../utils/ApiError.js';

export { normalizeSpecificationKey, validateDefinitionRules, validateSpecificationValue } from '../utils/specificationValidation.js';
import { validateSpecificationValue } from '../utils/specificationValidation.js';

export function serializeSpecificationValue(record) {
  switch (record.definitionSnapshot.valueType) {
    case 'NUMBER':
      return record.numberValue;
    case 'TEXT':
    case 'SELECT':
      return record.textValue;
    case 'BOOLEAN':
      return record.booleanValue;
    case 'MEASUREMENT':
      return {
        amount: record.measurementValue?.amount,
        unit: record.measurementValue?.unit ?? record.definitionSnapshot.unit
      };
    default:
      return null;
  }
}

export async function resolveCategory(identifier, { requireActive = false } = {}) {
  if (!identifier) throw new ApiError(400, 'Category is required.');
  const query = mongoose.isValidObjectId(identifier)
    ? { _id: identifier }
    : { slug: String(identifier).toLowerCase() };
  if (requireActive) query.status = 'ACTIVE';
  const category = await Category.findOne(query);
  if (!category) throw new ApiError(404, 'Category not found.');
  return category;
}

export async function getDefinitionsForCategory(categoryId, { activeOnly = true } = {}) {
  const query = {
    $or: [
      { scope: 'COMMON', category: null },
      { scope: 'CATEGORY', category: categoryId }
    ]
  };
  if (activeOnly) query.status = 'ACTIVE';

  return SpecificationDefinition.find(query)
    .populate('category', 'name slug status')
    .sort({ scope: 1, sortOrder: 1, name: 1 });
}

export async function prepareProductSpecificationValues(categoryId, suppliedSpecifications = []) {
  const definitions = await getDefinitionsForCategory(categoryId, { activeOnly: true });
  const definitionMap = new Map(definitions.map((definition) => [String(definition._id), definition]));
  const suppliedMap = new Map();

  for (const item of suppliedSpecifications) {
    if (!item?.definitionId) {
      throw new ApiError(400, 'Each product specification requires definitionId.');
    }
    const key = String(item.definitionId);
    if (suppliedMap.has(key)) {
      throw new ApiError(400, `Duplicate specification definition: ${key}.`);
    }
    if (!definitionMap.has(key)) {
      throw new ApiError(
        400,
        'A supplied specification does not belong to this product category or is inactive.'
      );
    }
    suppliedMap.set(key, item.value);
  }

  for (const definition of definitions) {
    if (definition.required && !suppliedMap.has(String(definition._id))) {
      throw new ApiError(400, `Specification "${definition.name}" is required.`);
    }
  }

  const prepared = [];
  for (const [definitionId, rawValue] of suppliedMap.entries()) {
    const definition = definitionMap.get(definitionId);
    const typedValue = validateSpecificationValue(definition, rawValue);
    if (!typedValue) continue;

    prepared.push({
      definition: definition._id,
      definitionSnapshot: {
        name: definition.name,
        key: definition.key,
        valueType: definition.valueType,
        unit: definition.unit ?? null
      },
      ...typedValue
    });
  }

  return prepared;
}

export async function replaceProductSpecificationValues(productId, preparedValues) {
  await ProductSpecificationValue.deleteMany({ product: productId });
  if (preparedValues.length === 0) return [];
  return ProductSpecificationValue.insertMany(
    preparedValues.map((value) => ({ product: productId, ...value }))
  );
}

export async function getProductSpecificationValues(productIds) {
  const ids = Array.isArray(productIds) ? productIds : [productIds];
  return ProductSpecificationValue.find({ product: { $in: ids } })
    .populate('definition', 'name key scope valueType unit required allowedValues status sortOrder')
    .sort({ 'definitionSnapshot.name': 1 });
}
