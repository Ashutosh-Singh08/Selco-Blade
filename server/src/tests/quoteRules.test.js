import test from 'node:test';
import assert from 'node:assert/strict';
import { canQuoteTransition, isQuoteLocked, quoteIsExpired } from '../utils/quoteRules.js';

test('quote follows requested -> review -> sent -> accepted', () => {
  assert.equal(canQuoteTransition('QUOTE_REQUESTED', 'UNDER_REVIEW'), true);
  assert.equal(canQuoteTransition('UNDER_REVIEW', 'QUOTE_SENT'), true);
  assert.equal(canQuoteTransition('QUOTE_SENT', 'CUSTOMER_ACCEPTED'), true);
});

test('accepted quote cannot transition again', () => {
  assert.equal(canQuoteTransition('CUSTOMER_ACCEPTED', 'QUOTE_SENT'), false);
  assert.equal(isQuoteLocked({ status: 'CUSTOMER_ACCEPTED' }), true);
});

test('sent quote is expired after validUntil', () => {
  assert.equal(quoteIsExpired({ status: 'QUOTE_SENT', validUntil: '2026-09-01T00:00:00Z' }, new Date('2026-09-02T00:00:00Z')), true);
  assert.equal(quoteIsExpired({ status: 'QUOTE_SENT', validUntil: '2026-09-03T00:00:00Z' }, new Date('2026-09-02T00:00:00Z')), false);
});
