import crypto from 'node:crypto';
import { ApiError } from '../utils/ApiError.js';
import { clientOrigins } from '../config/env.js';

const unsafeMethods = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const forbiddenKeys = new Set(['__proto__', 'prototype', 'constructor']);

export function requestContext(req, res, next) {
  const supplied = String(req.headers['x-request-id'] || '').trim();
  const requestId = /^[a-zA-Z0-9._:-]{8,100}$/.test(supplied) ? supplied : crypto.randomUUID();
  req.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);
  next();
}

export function corsOrigin(origin, callback) {
  if (!origin) return callback(null, true);
  const allowed = clientOrigins();
  if (allowed.includes(origin)) return callback(null, true);
  callback(new ApiError(403, 'Origin is not allowed.'));
}

function inspect(value, path = 'body') {
  if (!value || typeof value !== 'object') return null;
  if (Array.isArray(value)) {
    for (let index = 0; index < value.length; index += 1) {
      const found = inspect(value[index], `${path}[${index}]`);
      if (found) return found;
    }
    return null;
  }
  for (const [key, child] of Object.entries(value)) {
    if (key.startsWith('$') || forbiddenKeys.has(key)) return `${path}.${key}`;
    const found = inspect(child, `${path}.${key}`);
    if (found) return found;
  }
  return null;
}

export function rejectDangerousInput(req, res, next) {
  const found = inspect(req.body) || inspect(req.query, 'query');
  if (found) return next(new ApiError(400, 'Request contains an unsupported field name.'));
  next();
}

export function enforceTrustedOrigin(req, res, next) {
  if (!unsafeMethods.has(req.method)) return next();
  const origin = String(req.headers.origin || '').trim();
  const fetchSite = String(req.headers['sec-fetch-site'] || '').trim().toLowerCase();
  if (fetchSite === 'cross-site') return next(new ApiError(403, 'Cross-site request blocked.'));
  if (origin && !clientOrigins().includes(origin)) return next(new ApiError(403, 'Request origin is not allowed.'));
  next();
}
