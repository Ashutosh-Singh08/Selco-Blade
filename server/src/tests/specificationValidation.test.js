import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeSpecificationKey,
  validateDefinitionRules,
  validateSpecificationValue
} from '../utils/specificationValidation.js';

function definition(overrides = {}) {
  return {
    name: 'Length',
    key: 'length',
    valueType: 'MEASUREMENT',
    unit: 'mm',
    required: false,
    allowedValues: [],
    validation: {},
    ...overrides
  };
}

test('normalizes specification keys', () => {
  assert.equal(normalizeSpecificationKey('Quality / Grade'), 'quality_grade');
});

test('measurement values retain configured unit', () => {
  const result = validateSpecificationValue(definition(), { amount: 5200, unit: 'mm' });
  assert.deepEqual(result, { measurementValue: { amount: 5200, unit: 'mm' } });
});

test('measurement values reject unconfigured unit conversion', () => {
  assert.throws(
    () => validateSpecificationValue(definition(), { amount: 5.2, unit: 'm' }),
    /must use unit mm/
  );
});

test('required values are enforced', () => {
  assert.throws(
    () => validateSpecificationValue(definition({ required: true }), null),
    /is required/
  );
});

test('select values are checked against allowed values', () => {
  const def = definition({
    name: 'Edge Type',
    valueType: 'SELECT',
    unit: null,
    allowedValues: ['Single', 'Double']
  });
  assert.deepEqual(validateSpecificationValue(def, 'Single'), { textValue: 'Single' });
  assert.throws(() => validateSpecificationValue(def, 'Other'), /must be one of/);
});

test('definition rules reject invalid numeric bounds', () => {
  assert.throws(
    () => validateDefinitionRules({ valueType: 'NUMBER', validation: { min: 10, max: 5 } }),
    /cannot be greater/
  );
});
