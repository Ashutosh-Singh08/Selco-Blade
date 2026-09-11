import test from 'node:test';
import assert from 'node:assert/strict';
import { requireRoles } from '../middleware/auth.js';

function runGuard(allowedRoles, role) {
  return new Promise((resolve) => {
    const req = { user: role ? { role } : null };
    requireRoles(...allowedRoles)(req, {}, (error) => resolve(error || null));
  });
}

test('customer-only guard allows CUSTOMER accounts', async () => {
  const error = await runGuard(['CUSTOMER'], 'CUSTOMER');
  assert.equal(error, null);
});

test('customer-only guard rejects staff accounts', async () => {
  for (const role of ['SALES', 'PRODUCTION', 'ACCOUNTS', 'SHIPPING', 'SUPER_ADMIN']) {
    const error = await runGuard(['CUSTOMER'], role);
    assert.ok(error);
    assert.equal(error.statusCode ?? error.status, 403);
  }
});
