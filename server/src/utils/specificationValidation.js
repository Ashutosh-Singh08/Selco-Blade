import { ApiError } from './ApiError.js';

function isPresent(value) {
  return value !== undefined && value !== null && value !== '';
}

export function normalizeSpecificationKey(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .replace(/_{2,}/g, '_');
}

export function validateDefinitionRules(input) {
  const valueType = input.valueType;
  const validation = input.validation ?? {};

  if (!['NUMBER', 'TEXT', 'SELECT', 'BOOLEAN', 'MEASUREMENT'].includes(valueType)) {
    throw new ApiError(400, 'Invalid specification valueType.');
  }

  if (valueType === 'SELECT' && (!Array.isArray(input.allowedValues) || input.allowedValues.length === 0)) {
    throw new ApiError(400, 'SELECT specifications require allowedValues.');
  }

  if (valueType === 'MEASUREMENT' && !String(input.unit ?? '').trim()) {
    throw new ApiError(400, 'MEASUREMENT specifications require a unit.');
  }

  if (isPresent(validation.min) && isPresent(validation.max) && Number(validation.min) > Number(validation.max)) {
    throw new ApiError(400, 'Specification validation.min cannot be greater than validation.max.');
  }

  if (
    isPresent(validation.minLength) &&
    isPresent(validation.maxLength) &&
    Number(validation.minLength) > Number(validation.maxLength)
  ) {
    throw new ApiError(400, 'Specification validation.minLength cannot be greater than validation.maxLength.');
  }

  if (validation.pattern) {
    try {
      new RegExp(validation.pattern);
    } catch {
      throw new ApiError(400, 'Specification validation.pattern is not a valid regular expression.');
    }
  }
}

export function validateSpecificationValue(definition, rawValue) {
  if (!isPresent(rawValue)) {
    if (definition.required) {
      throw new ApiError(400, `Specification "${definition.name}" is required.`);
    }
    return null;
  }

  const rules = definition.validation ?? {};

  if (definition.valueType === 'NUMBER') {
    const value = Number(rawValue);
    if (!Number.isFinite(value)) {
      throw new ApiError(400, `Specification "${definition.name}" must be a number.`);
    }
    if (isPresent(rules.min) && value < rules.min) {
      throw new ApiError(400, `Specification "${definition.name}" must be at least ${rules.min}.`);
    }
    if (isPresent(rules.max) && value > rules.max) {
      throw new ApiError(400, `Specification "${definition.name}" must be at most ${rules.max}.`);
    }
    return { numberValue: value };
  }

  if (definition.valueType === 'TEXT') {
    const value = String(rawValue).trim();
    if (!value && definition.required) {
      throw new ApiError(400, `Specification "${definition.name}" is required.`);
    }
    if (isPresent(rules.minLength) && value.length < rules.minLength) {
      throw new ApiError(400, `Specification "${definition.name}" is too short.`);
    }
    if (isPresent(rules.maxLength) && value.length > rules.maxLength) {
      throw new ApiError(400, `Specification "${definition.name}" is too long.`);
    }
    if (rules.pattern && !(new RegExp(rules.pattern).test(value))) {
      throw new ApiError(400, `Specification "${definition.name}" has an invalid format.`);
    }
    return { textValue: value };
  }

  if (definition.valueType === 'SELECT') {
    const value = String(rawValue).trim();
    const allowed = definition.allowedValues ?? [];
    if (!allowed.includes(value)) {
      throw new ApiError(
        400,
        `Specification "${definition.name}" must be one of: ${allowed.join(', ')}.`
      );
    }
    return { textValue: value };
  }

  if (definition.valueType === 'BOOLEAN') {
    if (typeof rawValue !== 'boolean') {
      throw new ApiError(400, `Specification "${definition.name}" must be boolean.`);
    }
    return { booleanValue: rawValue };
  }

  if (definition.valueType === 'MEASUREMENT') {
    const amount = typeof rawValue === 'object' && rawValue !== null ? Number(rawValue.amount) : Number(rawValue);
    const suppliedUnit = typeof rawValue === 'object' && rawValue !== null ? rawValue.unit : undefined;
    if (!Number.isFinite(amount)) {
      throw new ApiError(400, `Specification "${definition.name}" must contain a numeric amount.`);
    }
    if (suppliedUnit && suppliedUnit !== definition.unit) {
      throw new ApiError(
        400,
        `Specification "${definition.name}" must use unit ${definition.unit}. Unit conversion is not configured yet.`
      );
    }
    if (isPresent(rules.min) && amount < rules.min) {
      throw new ApiError(400, `Specification "${definition.name}" must be at least ${rules.min} ${definition.unit}.`);
    }
    if (isPresent(rules.max) && amount > rules.max) {
      throw new ApiError(400, `Specification "${definition.name}" must be at most ${rules.max} ${definition.unit}.`);
    }
    return { measurementValue: { amount, unit: definition.unit } };
  }

  throw new ApiError(400, `Unsupported specification type for "${definition.name}".`);
}
