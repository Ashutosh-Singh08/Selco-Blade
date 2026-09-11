import test from 'node:test';
import assert from 'node:assert/strict';
import { aggregateManufacturingStatus, allowedProductionTotal, canEnterStage, nextConfiguredStage, normalizedWorkflow, remainingQuantity, uninspectedQuantity } from '../utils/manufacturingRules.js';

test('manufacturing stages only advance one configured step', () => {
  assert.equal(canEnterStage('NOT_STARTED', 'MATERIAL_PREPARATION'), true);
  assert.equal(canEnterStage('NOT_STARTED', 'IN_PRODUCTION'), false);
  assert.equal(canEnterStage('QUALITY_CHECK', 'READY'), true);
  assert.equal(canEnterStage('AWAITING_APPROVAL', 'NOT_STARTED'), false);
});

test('configured workflow can omit non-required stages but always keeps QC and ready', () => {
  const flow = normalizedWorkflow(['MATERIAL_PREPARATION', 'IN_PRODUCTION', 'QUALITY_CHECK', 'READY']);
  assert.deepEqual(flow, ['MATERIAL_PREPARATION', 'IN_PRODUCTION', 'QUALITY_CHECK', 'READY']);
  assert.equal(nextConfiguredStage('IN_PRODUCTION', flow), 'QUALITY_CHECK');
  assert.equal(canEnterStage('IN_PRODUCTION', 'QUALITY_CHECK', flow), true);
});

test('remaining quantity is based on quality-passed output', () => {
  assert.equal(remainingQuantity({ orderedQuantity: 100, qualityPassedQuantity: 60 }), 40);
  assert.equal(remainingQuantity({ orderedQuantity: 10, qualityPassedQuantity: 12 }), 0);
});

test('uninspected quantity accounts for passed and rejected checks', () => {
  assert.equal(uninspectedQuantity({ producedQuantity: 70, qualityPassedQuantity: 50, qualityRejectedQuantity: 5 }), 15);
});

test('rejected output permits replacement production', () => {
  assert.equal(allowedProductionTotal({ orderedQuantity: 100, qualityRejectedQuantity: 6 }), 106);
});

test('aggregate manufacturing status prefers the most active stage', () => {
  assert.equal(aggregateManufacturingStatus([{ status: 'READY' }, { status: 'READY' }]), 'READY');
  assert.equal(aggregateManufacturingStatus([{ status: 'MATERIAL_PREPARATION' }, { status: 'NOT_STARTED' }]), 'MATERIAL_PREPARATION');
  assert.equal(aggregateManufacturingStatus([{ status: 'SHARPENING' }, { status: 'QUALITY_CHECK' }]), 'QUALITY_CHECK');
  assert.equal(aggregateManufacturingStatus([{ status: 'AWAITING_APPROVAL' }]), 'AWAITING_APPROVAL');
  assert.equal(aggregateManufacturingStatus([{ status: 'READY' }, { status: 'NOT_STARTED' }]), 'IN_PRODUCTION');
});
