import test from 'node:test';
import assert from 'node:assert/strict';
import { isPlaceholder } from '../config/env.js';

test('production readiness recognises obvious placeholder secrets and URLs', () => {
  assert.equal(isPlaceholder('https://example.com'), true);
  assert.equal(isPlaceholder('replace-me-with-secret'), true);
  assert.equal(isPlaceholder('selco-real-domain.invalid'), false);
  assert.equal(isPlaceholder('rzp_test_ABC123XYZ'), false);
});
