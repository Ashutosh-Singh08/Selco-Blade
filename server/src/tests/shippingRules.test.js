import test from 'node:test';
import assert from 'node:assert/strict';
import { aggregateOrderShippingStatus, availableToShip, canTransitionShipment, shipmentAllocationCounts } from '../utils/shippingRules.js';

test('available quantity is quality-passed minus allocated', () => {
  assert.equal(availableToShip(60, 20), 40);
  assert.equal(availableToShip(10, 15), 0);
});

test('shipment flow advances through dispatch and delivery', () => {
  assert.equal(canTransitionShipment('READY_TO_SHIP', 'SHIPPED'), true);
  assert.equal(canTransitionShipment('SHIPPED', 'IN_TRANSIT'), true);
  assert.equal(canTransitionShipment('IN_TRANSIT', 'OUT_FOR_DELIVERY'), true);
  assert.equal(canTransitionShipment('OUT_FOR_DELIVERY', 'DELIVERED'), true);
  assert.equal(canTransitionShipment('READY_TO_SHIP', 'DELIVERED'), false);
});

test('returned and cancelled shipments release allocation', () => {
  assert.equal(shipmentAllocationCounts('SHIPPED'), true);
  assert.equal(shipmentAllocationCounts('FAILED'), true);
  assert.equal(shipmentAllocationCounts('RETURNED'), false);
  assert.equal(shipmentAllocationCounts('CANCELLED'), false);
});

test('order is ready to ship when quality-passed stock exists without shipments', () => {
  assert.equal(aggregateOrderShippingStatus([], { availableQuantity: 12, orderedQuantity: 20, deliveredQuantity: 0 }), 'READY_TO_SHIP');
});

test('partial dispatched shipment keeps aggregate shipping active', () => {
  assert.equal(aggregateOrderShippingStatus([{ status: 'DELIVERED' }], { availableQuantity: 0, orderedQuantity: 100, deliveredQuantity: 60 }), 'SHIPPED');
});

test('fully delivered order aggregates to delivered', () => {
  assert.equal(aggregateOrderShippingStatus([{ status: 'DELIVERED' }], { availableQuantity: 0, orderedQuantity: 100, deliveredQuantity: 100 }), 'DELIVERED');
});

test('returned shipment exposes quantity for a replacement shipment', () => {
  assert.equal(aggregateOrderShippingStatus([{ status: 'RETURNED' }], { availableQuantity: 20, orderedQuantity: 20, deliveredQuantity: 0 }), 'READY_TO_SHIP');
});
