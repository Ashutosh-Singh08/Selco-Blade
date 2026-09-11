import test from 'node:test';
import assert from 'node:assert/strict';
import { generateInvoicePdf } from '../services/invoicePdf.service.js';

const sample = {
  invoiceNumber: 'SEL-INV-2026-00001', documentType: 'TAX_INVOICE', invoiceDate: new Date('2026-09-07'),
  orderNumber: 'SEL-O-TEST', paymentTerm: 'Paid online', placeOfSupply: 'Delhi',
  companySnapshot: { companyName: 'Selco Blade Industries', addressLines: ['New Delhi'], state: 'Delhi', gstin: '07FMAPS6430K1ZQ', udyamNumber: 'UDYAM-DL-10-0030955', website: 'www.example.com', email: 'billing@example.com', phoneNumbers: [], bank: {}, defaultTerms: [], industrialUseText: 'FOR INDUSTRIAL USE ONLY', certificationText: 'Certified.', authorizedSignatoryLabel: 'Manager / Partner' },
  customerSnapshot: { name: 'Test Customer', companyName: '', billingAddress: 'Delhi', shippingAddress: 'Delhi', state: 'Delhi', gstin: '' },
  items: [{ description: 'Band Knife Blade', detail: 'Test specification', hsnSac: '8208', quantity: 1, unit: 'pcs', rate: 1000, amount: 1000 }],
  totals: { subtotal: 1000, discount: 0, shippingCharge: 0, taxableAmount: 1000, gstRate: 18, structure: 'CGST_SGST', cgst: 90, sgst: 90, igst: 0, taxTotal: 180, rounding: 0, grandTotal: 1180, amountInWords: 'One Thousand One Hundred Eighty Rupees Only' },
  termsSnapshot: []
};

test('server-side invoice renderer emits a valid PDF header with non-trivial content', () => {
  const pdf = generateInvoicePdf(sample);
  assert.equal(pdf.subarray(0, 8).toString(), '%PDF-1.4');
  assert.ok(pdf.length > 10000);
  assert.ok(pdf.includes(Buffer.from('SEL-INV-2026-00001')));
});
