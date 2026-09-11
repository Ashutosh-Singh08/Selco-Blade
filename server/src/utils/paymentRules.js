import crypto from 'node:crypto';

export function toSubunits(amount) {
  const value = Number(amount);
  if (!Number.isFinite(value) || value <= 0) throw new Error('Amount must be a positive number.');
  return Math.round((value + Number.EPSILON) * 100);
}

export function fromSubunits(amount) {
  return Math.round((Number(amount || 0) / 100 + Number.EPSILON) * 100) / 100;
}

function safeEqualHex(expected, received) {
  if (typeof received !== 'string' || !/^[a-f0-9]+$/i.test(received)) return false;
  const a = Buffer.from(expected, 'hex');
  const b = Buffer.from(received, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function verifyRazorpayPaymentSignature({ razorpayOrderId, razorpayPaymentId, signature, secret }) {
  if (!razorpayOrderId || !razorpayPaymentId || !signature || !secret) return false;
  const expected = crypto.createHmac('sha256', secret).update(`${razorpayOrderId}|${razorpayPaymentId}`).digest('hex');
  return safeEqualHex(expected, signature);
}

export function verifyRazorpayWebhookSignature(rawBody, signature, secret) {
  if (!rawBody || !signature || !secret) return false;
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  return safeEqualHex(expected, signature);
}

export function paymentAttemptStatus(providerStatus, captured = false) {
  if (captured || providerStatus === 'captured') return 'CAPTURED';
  if (providerStatus === 'authorized') return 'AUTHORIZED';
  if (providerStatus === 'failed') return 'FAILED';
  if (providerStatus === 'created') return 'CREATED';
  return 'PROCESSING';
}

export function refundStatus(providerStatus) {
  if (providerStatus === 'processed') return 'COMPLETED';
  if (providerStatus === 'failed') return 'FAILED';
  if (providerStatus === 'pending') return 'PROCESSING';
  return 'PROCESSING';
}
