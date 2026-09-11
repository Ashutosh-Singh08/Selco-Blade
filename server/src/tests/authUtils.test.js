import test from 'node:test';
import assert from 'node:assert/strict';
import { createAccessToken, hashPassword, isValidGstin, verifyAccessToken, verifyPassword } from '../utils/auth.js';

test('password hashing does not store the password and verifies correctly', async () => {
  const hash = await hashPassword('blade-test-123');
  assert.notEqual(hash, 'blade-test-123');
  assert.equal(await verifyPassword('blade-test-123', hash), true);
  assert.equal(await verifyPassword('wrong-password', hash), false);
});

test('JWT roundtrip preserves user id', () => {
  process.env.JWT_SECRET = 'test-secret-for-auth-utils';
  const token = createAccessToken({ _id: '507f1f77bcf86cd799439011', role: 'CUSTOMER' });
  const payload = verifyAccessToken(token);
  assert.equal(payload.sub, '507f1f77bcf86cd799439011');
  assert.equal(payload.role, 'CUSTOMER');
});

test('GSTIN validation accepts empty and standard-format values', () => {
  assert.equal(isValidGstin(''), true);
  assert.equal(isValidGstin('22AAAAA0000A1Z5'), true);
  assert.equal(isValidGstin('BADGSTIN'), false);
});

test('JWT carries auth version so password changes can invalidate older sessions', () => {
  process.env.JWT_SECRET = 'test-secret-for-auth-utils';
  const token = createAccessToken({ _id: '507f1f77bcf86cd799439011', role: 'CUSTOMER', authVersion: 4 });
  const payload = verifyAccessToken(token);
  assert.equal(payload.ver, 4);
});
