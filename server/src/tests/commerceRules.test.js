import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateGst } from '../utils/commerceRules.js';

const config = { sellerState: 'Haryana', gstRate: 18, shippingTaxable: false, currency: 'INR' };

test('intra-state GST splits tax into CGST and SGST', () => {
  const tax = calculateGst({ subtotal: 1000, shippingCharge: 100, shippingState: 'Haryana', configuration: config });
  assert.equal(tax.taxTotal, 180);
  assert.equal(tax.cgst, 90);
  assert.equal(tax.sgst, 90);
  assert.equal(tax.igst, 0);
  assert.equal(tax.structure, 'CGST_SGST');
});

test('inter-state GST uses IGST', () => {
  const tax = calculateGst({ subtotal: 1000, shippingCharge: 100, shippingState: 'Punjab', configuration: config });
  assert.equal(tax.taxTotal, 180);
  assert.equal(tax.cgst, 0);
  assert.equal(tax.sgst, 0);
  assert.equal(tax.igst, 180);
  assert.equal(tax.structure, 'IGST');
});

test('shipping taxability is configurable', () => {
  const tax = calculateGst({ subtotal: 1000, shippingCharge: 100, shippingState: 'Haryana', configuration: { ...config, shippingTaxable: true } });
  assert.equal(tax.taxableAmount, 1100);
  assert.equal(tax.taxTotal, 198);
});
