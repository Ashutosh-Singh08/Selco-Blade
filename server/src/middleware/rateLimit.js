import { ApiError } from '../utils/ApiError.js';

const stores = new Map();

function now() { return Date.now(); }

function bucketFor(namespace) {
  if (!stores.has(namespace)) stores.set(namespace, new Map());
  return stores.get(namespace);
}

function normalizedIp(req) {
  return String(req.ip || req.socket?.remoteAddress || 'unknown');
}

export function createRateLimiter({ namespace, windowMs, max, key = (req) => normalizedIp(req), message = 'Too many requests. Please try again later.' }) {
  const store = bucketFor(namespace);
  let lastSweep = 0;
  return function rateLimit(req, res, next) {
    const time = now();
    if (time - lastSweep > Math.max(windowMs, 60_000)) {
      lastSweep = time;
      for (const [entryKey, entry] of store.entries()) if (entry.resetAt <= time) store.delete(entryKey);
    }

    const entryKey = String(key(req) || 'unknown');
    const current = store.get(entryKey);
    const entry = !current || current.resetAt <= time ? { count: 0, resetAt: time + windowMs } : current;
    entry.count += 1;
    store.set(entryKey, entry);

    const remaining = Math.max(max - entry.count, 0);
    res.setHeader('RateLimit-Limit', String(max));
    res.setHeader('RateLimit-Remaining', String(remaining));
    res.setHeader('RateLimit-Reset', String(Math.ceil(entry.resetAt / 1000)));

    if (entry.count > max) {
      const retryAfter = Math.max(Math.ceil((entry.resetAt - time) / 1000), 1);
      res.setHeader('Retry-After', String(retryAfter));
      return next(new ApiError(429, message, { retryAfterSeconds: retryAfter }));
    }
    next();
  };
}

export const generalApiLimiter = createRateLimiter({ namespace: 'api', windowMs: 15 * 60_000, max: 500 });
export const loginLimiter = createRateLimiter({ namespace: 'auth-login', windowMs: 15 * 60_000, max: 12, message: 'Too many sign-in attempts from this network. Try again later.' });
export const otpRequestLimiter = createRateLimiter({ namespace: 'otp-request', windowMs: 15 * 60_000, max: 6, message: 'Too many verification-code requests. Try again later.' });
export const otpVerifyLimiter = createRateLimiter({ namespace: 'otp-verify', windowMs: 15 * 60_000, max: 15, message: 'Too many verification attempts. Try again later.' });
export const mediaUploadLimiter = createRateLimiter({ namespace: 'media-upload', windowMs: 60 * 60_000, max: 50, message: 'Too many media uploads. Try again later.' });
