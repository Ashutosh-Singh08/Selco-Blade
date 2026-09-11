import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import { fromSubunits, paymentAttemptStatus, refundStatus, toSubunits, verifyRazorpayPaymentSignature, verifyRazorpayWebhookSignature } from '../utils/paymentRules.js';

test('INR amounts convert to and from paise', () => {
  assert.equal(toSubunits(2840.5), 284050);
  assert.equal(fromSubunits(284050), 2840.5);
});

test('checkout signature verification accepts only valid HMAC', () => {
  const secret = 'test_secret';
  const orderId = 'order_123';
  const paymentId = 'pay_123';
  const signature = crypto.createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex');
  assert.equal(verifyRazorpayPaymentSignature({ razorpayOrderId: orderId, razorpayPaymentId: paymentId, signature, secret }), true);
  assert.equal(verifyRazorpayPaymentSignature({ razorpayOrderId: orderId, razorpayPaymentId: paymentId, signature: '00', secret }), false);
});

test('webhook signature is verified from raw bytes', () => {
  const secret = 'webhook_secret';
  const body = Buffer.from('{"event":"payment.captured"}');
  const signature = crypto.createHmac('sha256', secret).update(body).digest('hex');
  assert.equal(verifyRazorpayWebhookSignature(body, signature, secret), true);
  assert.equal(verifyRazorpayWebhookSignature(Buffer.from('{}'), signature, secret), false);
});

test('provider payment states map without treating authorization as paid', () => {
  assert.equal(paymentAttemptStatus('authorized', false), 'AUTHORIZED');
  assert.equal(paymentAttemptStatus('captured', true), 'CAPTURED');
  assert.equal(paymentAttemptStatus('failed', false), 'FAILED');
});

test('refund processed is final while pending is not', () => {
  assert.equal(refundStatus('processed'), 'COMPLETED');
  assert.equal(refundStatus('pending'), 'PROCESSING');
  assert.equal(refundStatus('failed'), 'FAILED');
});
