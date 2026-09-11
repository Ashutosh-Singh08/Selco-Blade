import { ApiError } from '../utils/ApiError.js';
import { razorpayMode } from '../config/env.js';

const BASE_URL = 'https://api.razorpay.com/v1';

export function getRazorpayPublicConfig() {
  const keyId = String(process.env.RAZORPAY_KEY_ID || '').trim();
  const mode = razorpayMode();
  if (!keyId) throw new ApiError(503, 'Razorpay is not configured yet.');
  if (mode === 'live' && !keyId.startsWith('rzp_live_')) throw new ApiError(503, 'Razorpay Live mode is configured with a non-live key.');
  if (mode === 'test' && !keyId.startsWith('rzp_test_')) throw new ApiError(503, 'Razorpay Test mode is configured with a non-test key.');
  return { keyId, mode };
}

function credentials() {
  const keyId = String(process.env.RAZORPAY_KEY_ID || '').trim();
  const keySecret = String(process.env.RAZORPAY_KEY_SECRET || '').trim();
  const mode = razorpayMode();
  if (!keyId || !keySecret) throw new ApiError(503, 'Razorpay API credentials are not configured.');
  if (mode === 'live' && !keyId.startsWith('rzp_live_')) throw new ApiError(503, 'Razorpay Live mode requires an rzp_live_ key.');
  if (mode === 'test' && !keyId.startsWith('rzp_test_')) throw new ApiError(503, 'Razorpay Test mode requires an rzp_test_ key.');
  return { keyId, keySecret };
}

async function request(path, { method = 'GET', body, headers = {} } = {}) {
  const { keyId, keySecret } = credentials();
  let response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers: {
        Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`,
        'Content-Type': 'application/json',
        ...headers
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {})
    });
  } catch (error) {
    throw new ApiError(502, 'Could not reach Razorpay. Payment state was not changed.', {
      provider: 'RAZORPAY',
      providerHttpStatus: null,
      networkError: true,
      message: error.message
    });
  }

  let payload = null;
  try { payload = await response.json(); } catch { payload = null; }
  if (!response.ok) {
    const providerMessage = payload?.error?.description || payload?.error?.reason || `Razorpay returned HTTP ${response.status}.`;
    throw new ApiError(502, providerMessage, {
      provider: 'RAZORPAY',
      providerHttpStatus: response.status,
      providerCode: payload?.error?.code || '',
      providerReason: payload?.error?.reason || ''
    });
  }
  return payload;
}

export function createRazorpayOrder(data) {
  return request('/orders', { method: 'POST', body: data });
}

export function fetchRazorpayPayment(paymentId) {
  return request(`/payments/${encodeURIComponent(paymentId)}`);
}

export function fetchRazorpayOrderPayments(orderId) {
  return request(`/orders/${encodeURIComponent(orderId)}/payments`);
}

export function createRazorpayRefund(paymentId, data, idempotencyKey) {
  return request(`/payments/${encodeURIComponent(paymentId)}/refund`, {
    method: 'POST',
    body: data,
    headers: { 'X-Refund-Idempotency': idempotencyKey }
  });
}

export function fetchRazorpayRefund(paymentId, refundId) {
  return request(`/payments/${encodeURIComponent(paymentId)}/refunds/${encodeURIComponent(refundId)}`);
}
