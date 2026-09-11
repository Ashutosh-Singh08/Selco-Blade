import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { ApiError } from './ApiError.js';

const scrypt = promisify(crypto.scrypt);
const KEY_LENGTH = 64;
const JWT_ALG = 'HS256';
const DEFAULT_DEV_SECRET = 'selco-local-development-secret-change-before-production';

function base64UrlJson(value) {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

function getSecret() {
  const secret = process.env.JWT_SECRET || (process.env.NODE_ENV === 'production' ? '' : DEFAULT_DEV_SECRET);
  if (!secret) throw new Error('JWT_SECRET is required in production.');
  return secret;
}

export async function hashPassword(password) {
  if (typeof password !== 'string' || password.length < 8) {
    throw new ApiError(400, 'Password must be at least 8 characters long.');
  }
  if (password.length > 128) {
    throw new ApiError(400, 'Password must be 128 characters or fewer.');
  }

  const salt = crypto.randomBytes(16);
  const derivedKey = await scrypt(password, salt, KEY_LENGTH);
  return `scrypt$${salt.toString('hex')}$${Buffer.from(derivedKey).toString('hex')}`;
}

export async function verifyPassword(password, storedHash) {
  try {
    const [scheme, saltHex, keyHex] = String(storedHash).split('$');
    if (scheme !== 'scrypt' || !saltHex || !keyHex) return false;
    const expected = Buffer.from(keyHex, 'hex');
    const actual = Buffer.from(await scrypt(password, Buffer.from(saltHex, 'hex'), expected.length));
    return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

export function createAccessToken(user, { expiresInDays = Number(process.env.JWT_EXPIRES_DAYS || 7) } = {}) {
  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlJson({ alg: JWT_ALG, typ: 'JWT' });
  const payload = base64UrlJson({
    sub: String(user._id),
    role: user.role,
    ver: Number(user.authVersion || 0),
    iat: now,
    exp: now + Math.max(expiresInDays, 1) * 24 * 60 * 60
  });
  const unsigned = `${header}.${payload}`;
  const signature = crypto.createHmac('sha256', getSecret()).update(unsigned).digest('base64url');
  return `${unsigned}.${signature}`;
}

export function verifyAccessToken(token) {
  if (!token) throw new ApiError(401, 'Authentication required.');
  const parts = String(token).split('.');
  if (parts.length !== 3) throw new ApiError(401, 'Invalid authentication token.');

  const [headerPart, payloadPart, signaturePart] = parts;
  const unsigned = `${headerPart}.${payloadPart}`;
  const expected = crypto.createHmac('sha256', getSecret()).update(unsigned).digest();
  let supplied;
  try {
    supplied = Buffer.from(signaturePart, 'base64url');
  } catch {
    throw new ApiError(401, 'Invalid authentication token.');
  }

  if (expected.length !== supplied.length || !crypto.timingSafeEqual(expected, supplied)) {
    throw new ApiError(401, 'Invalid authentication token.');
  }

  let header;
  let payload;
  try {
    header = JSON.parse(Buffer.from(headerPart, 'base64url').toString('utf8'));
    payload = JSON.parse(Buffer.from(payloadPart, 'base64url').toString('utf8'));
  } catch {
    throw new ApiError(401, 'Invalid authentication token.');
  }

  if (header.alg !== JWT_ALG || !payload.sub) throw new ApiError(401, 'Invalid authentication token.');
  if (!payload.exp || payload.exp <= Math.floor(Date.now() / 1000)) throw new ApiError(401, 'Session expired. Please sign in again.');
  return payload;
}

export function parseCookies(req) {
  const raw = req.headers.cookie || '';
  return Object.fromEntries(raw.split(';').map((part) => part.trim()).filter(Boolean).map((part) => {
    const index = part.indexOf('=');
    if (index < 0) return [part, ''];
    return [decodeURIComponent(part.slice(0, index)), decodeURIComponent(part.slice(index + 1))];
  }));
}

export function authCookieName() {
  return process.env.AUTH_COOKIE_NAME || 'selco_auth';
}

function cookieOptions() {
  const sameSite = String(process.env.AUTH_COOKIE_SAME_SITE || 'lax').toLowerCase();
  const secure = String(process.env.AUTH_COOKIE_SECURE || (process.env.NODE_ENV === 'production' ? 'true' : 'false')).toLowerCase() === 'true';
  const domain = String(process.env.AUTH_COOKIE_DOMAIN || '').trim();
  return {
    httpOnly: true,
    secure,
    sameSite: ['lax', 'strict', 'none'].includes(sameSite) ? sameSite : 'lax',
    path: '/',
    ...(domain ? { domain } : {})
  };
}

export function setAuthCookie(res, token) {
  const days = Math.max(Number(process.env.JWT_EXPIRES_DAYS || 7), 1);
  res.cookie(authCookieName(), token, { ...cookieOptions(), maxAge: days * 24 * 60 * 60 * 1000 });
}

export function clearAuthCookie(res) {
  res.clearCookie(authCookieName(), cookieOptions());
}

export function sanitizeUser(user) {
  const source = user?.toObject ? user.toObject() : { ...user };
  delete source.passwordHash;
  delete source.authVersion;
  delete source.passwordChangedAt;
  delete source.__v;
  return source;
}

export function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

export function validateEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function normalizeGstin(value) {
  return String(value || '').trim().toUpperCase();
}

export function isValidGstin(value) {
  if (!value) return true;
  return /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(value);
}
