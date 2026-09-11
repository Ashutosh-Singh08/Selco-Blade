import test from 'node:test';
import assert from 'node:assert/strict';
import { createCompletionToken, generateOtpCode, hashCompletionToken, hashOtp, verifyOtpHash } from '../utils/otp.js';

process.env.OTP_SECRET = 'm12-test-otp-secret-that-is-long-enough-12345';

test('OTP codes are six numeric digits', () => {
  const code = generateOtpCode();
  assert.match(code, /^\d{6}$/);
});

test('OTP is stored as an HMAC and validates without storing plaintext', () => {
  const code = '481902';
  const hash = hashOtp('customer@example.test', 'REGISTER', code);
  assert.notEqual(hash, code);
  assert.equal(verifyOtpHash('customer@example.test', 'REGISTER', code, hash), true);
  assert.equal(verifyOtpHash('customer@example.test', 'REGISTER', '000000', hash), false);
  assert.equal(verifyOtpHash('customer@example.test', 'PASSWORD_RESET', code, hash), false);
});

test('verification completion tokens are random and hashed before persistence', () => {
  const first = createCompletionToken();
  const second = createCompletionToken();
  assert.notEqual(first, second);
  assert.ok(first.length >= 40);
  assert.notEqual(hashCompletionToken(first), first);
  assert.notEqual(hashCompletionToken(first), hashCompletionToken(second));
});
