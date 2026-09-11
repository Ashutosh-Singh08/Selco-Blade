import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyPaymentSuccessTransition,
  customerCancellationOutcome,
  customerPaymentDisplay,
  determineVerification,
  orderProductionAuthorized
} from '../utils/orderRules.js';

function order(overrides = {}) {
  return {
    status: 'PENDING',
    paymentStatus: 'PENDING',
    manufacturingStatus: 'NOT_STARTED',
    shippingStatus: 'NOT_READY',
    manualVerification: { required: false, status: 'NOT_REQUIRED', reasons: [] },
    sellerConfirmation: { status: 'PENDING', decision: 'NONE' },
    paymentTerms: { mode: 'UNDECIDED', method: 'UNSPECIFIED' },
    statusHistory: [],
    ...overrides
  };
}

test('large quantity triggers seller review flag', () => {
  const result = determineVerification([
    { product: { name: 'Blade', largeOrderVerification: { quantityThreshold: 50, orderValueThreshold: null } }, quantity: 50 }
  ], 5000);
  assert.equal(result.required, true);
  assert.equal(result.reasons.length, 1);
});

test('legacy Razorpay payment success still sends flagged order to awaiting verification', () => {
  const value = order({ manualVerification: { required: true, status: 'PENDING_PAYMENT', reasons: ['threshold'] } });
  applyPaymentSuccessTransition(value);
  assert.equal(value.paymentStatus, 'PAID');
  assert.equal(value.status, 'AWAITING_VERIFICATION');
  assert.equal(value.manualVerification.status, 'PENDING');
  assert.equal(value.manufacturingStatus, 'AWAITING_APPROVAL');
});

test('legacy Razorpay payment success confirms ordinary order without starting manufacturing', () => {
  const value = order();
  applyPaymentSuccessTransition(value);
  assert.equal(value.paymentStatus, 'PAID');
  assert.equal(value.status, 'CONFIRMED');
  assert.equal(value.manufacturingStatus, 'NOT_STARTED');
});

test('production is locked while seller confirmation is pending', () => {
  assert.equal(orderProductionAuthorized(order()), false);
});

test('confirmed paid order is authorized for production', () => {
  assert.equal(orderProductionAuthorized(order({ status: 'CONFIRMED', paymentStatus: 'PAID', sellerConfirmation: { status: 'CONFIRMED' }, paymentTerms: { mode: 'PREPAID' } })), true);
});

test('confirmed pay-later order is authorized for production while payment remains pending', () => {
  const value = order({ status: 'CONFIRMED', paymentStatus: 'PENDING', sellerConfirmation: { status: 'CONFIRMED', decision: 'PAY_LATER' }, paymentTerms: { mode: 'PAY_LATER' } });
  assert.equal(orderProductionAuthorized(value), true);
  assert.equal(customerPaymentDisplay(value), 'PAY_LATER');
});

test('unpaid unconfirmed cancellation is immediate and requires no refund', () => {
  assert.deepEqual(customerCancellationOutcome(order()), { mode: 'IMMEDIATE', refundRequired: false });
});

test('confirmed pay-later cancellation requires seller review and no refund', () => {
  const result = customerCancellationOutcome(order({ status: 'CONFIRMED', paymentStatus: 'PENDING', sellerConfirmation: { status: 'CONFIRMED' }, paymentTerms: { mode: 'PAY_LATER' } }));
  assert.deepEqual(result, { mode: 'ADMIN_REVIEW', refundRequired: false });
});

test('paid cancellation before manufacturing is immediate but requires refund', () => {
  const result = customerCancellationOutcome(order({ paymentStatus: 'PAID', status: 'CONFIRMED' }));
  assert.deepEqual(result, { mode: 'IMMEDIATE', refundRequired: true });
});

test('paid cancellation after manufacturing starts requires admin review', () => {
  const result = customerCancellationOutcome(order({ paymentStatus: 'PAID', status: 'CONFIRMED', manufacturingStatus: 'IN_PRODUCTION' }));
  assert.deepEqual(result, { mode: 'ADMIN_REVIEW', refundRequired: true });
});
