import test from 'node:test';
import assert from 'node:assert/strict';
import { amountInWordsINR, calculateInvoiceTotals, taxStructure } from '../utils/invoiceRules.js';

test('invoice tax is CGST + SGST for same-state supply', () => {
  const totals = calculateInvoiceTotals({ items: [{ quantity: 5, rate: 4300 }], gstRate: 18, sellerState: 'Delhi', placeOfSupplyState: 'Delhi' });
  assert.equal(totals.subtotal, 21500);
  assert.equal(totals.cgst, 1935);
  assert.equal(totals.sgst, 1935);
  assert.equal(totals.igst, 0);
  assert.equal(totals.grandTotal, 25370);
});

test('invoice tax is IGST for inter-state supply', () => {
  const totals = calculateInvoiceTotals({ items: [{ quantity: 5, rate: 4300 }], gstRate: 18, sellerState: 'Delhi', placeOfSupplyState: 'Gujarat' });
  assert.equal(totals.igst, 3870);
  assert.equal(totals.grandTotal, 25370);
});

test('tax structure normalizes case and whitespace', () => {
  assert.equal(taxStructure(' New Delhi ', 'new delhi'), 'CGST_SGST');
});

test('amount in words uses Indian number system', () => {
  assert.equal(amountInWordsINR(25370), 'Twenty Five Thousand Three Hundred Seventy Rupees Only');
  assert.equal(amountInWordsINR(12500000), 'One Crore Twenty Five Lakh Rupees Only');
});
