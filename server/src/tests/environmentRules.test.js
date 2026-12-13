import test from 'node:test';
import assert from 'node:assert/strict';
import { emailProvider, isPlaceholder } from '../config/env.js';

test('production readiness recognises obvious placeholder secrets and URLs', () => {
  assert.equal(isPlaceholder('https://example.com'), true);
  assert.equal(isPlaceholder('replace-me-with-secret'), true);
  assert.equal(isPlaceholder('selco-real-domain.invalid'), false);
  assert.equal(isPlaceholder('rzp_test_ABC123XYZ'), false);
});

test('emailProvider defaults to resend when NODE_ENV is production even if DEPLOYMENT_STAGE is unset', () => {
  const prevNodeEnv = process.env.NODE_ENV;
  const prevStage = process.env.DEPLOYMENT_STAGE;
  const prevProvider = process.env.EMAIL_PROVIDER;
  try {
    process.env.NODE_ENV = 'production';
    delete process.env.DEPLOYMENT_STAGE;
    delete process.env.EMAIL_PROVIDER;
    assert.equal(emailProvider(), 'resend');
  } finally {
    if (prevNodeEnv === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = prevNodeEnv;
    if (prevStage === undefined) delete process.env.DEPLOYMENT_STAGE; else process.env.DEPLOYMENT_STAGE = prevStage;
    if (prevProvider === undefined) delete process.env.EMAIL_PROVIDER; else process.env.EMAIL_PROVIDER = prevProvider;
  }
});
