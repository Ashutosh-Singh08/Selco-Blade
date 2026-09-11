import mongoose from 'mongoose';

const bankSchema = new mongoose.Schema({
  bankName: { type: String, trim: true, default: '' },
  accountNumber: { type: String, trim: true, default: '' },
  branch: { type: String, trim: true, default: '' },
  ifsc: { type: String, trim: true, uppercase: true, default: '' }
}, { _id: false });

const invoiceSettingsSchema = new mongoose.Schema({
  key: { type: String, default: 'GLOBAL', unique: true, index: true },
  companyName: { type: String, trim: true, required: true },
  logoUrl: { type: String, trim: true, default: '/selco-logo.jpeg' },
  addressLines: { type: [String], default: [] },
  city: { type: String, trim: true, default: '' },
  state: { type: String, trim: true, required: true },
  postalCode: { type: String, trim: true, default: '' },
  stateCode: { type: String, trim: true, default: '' },
  gstin: { type: String, trim: true, uppercase: true, default: '' },
  udyamNumber: { type: String, trim: true, uppercase: true, default: '' },
  website: { type: String, trim: true, default: '' },
  email: { type: String, trim: true, lowercase: true, default: '' },
  phoneNumbers: { type: [String], default: [] },
  bank: { type: bankSchema, default: () => ({}) },
  defaultTerms: { type: [String], default: [] },
  jurisdiction: { type: String, trim: true, default: '' },
  defaultPaymentTerm: { type: String, trim: true, default: 'Immediate' },
  defaultGstRate: { type: Number, min: 0, max: 100, default: 18 },
  gstOnShipping: { type: Boolean, default: false },
  industrialUseText: { type: String, trim: true, default: 'FOR INDUSTRIAL USE ONLY' },
  certificationText: { type: String, trim: true, default: 'Certified that the particulars given above are true and correct.' },
  authorizedSignatoryLabel: { type: String, trim: true, default: 'Manager / Partner' },
  numbering: {
    taxInvoicePrefix: { type: String, trim: true, uppercase: true, default: 'SEL-INV' },
    proformaPrefix: { type: String, trim: true, uppercase: true, default: 'SEL-PI' }
  },
  templateVersion: { type: Number, min: 1, default: 1 },
  onlineInvoiceTrigger: { type: String, enum: ['PAYMENT_CAPTURED'], default: 'PAYMENT_CAPTURED' }
}, { timestamps: true });

export const InvoiceSettings = mongoose.model('InvoiceSettings', invoiceSettingsSchema);
