import mongoose from 'mongoose';

const companySnapshotSchema = new mongoose.Schema({
  companyName: { type: String, required: true },
  logoUrl: { type: String, default: '/selco-logo.jpeg' },
  addressLines: { type: [String], default: [] },
  city: { type: String, default: '' },
  state: { type: String, required: true },
  postalCode: { type: String, default: '' },
  stateCode: { type: String, default: '' },
  gstin: { type: String, default: '' },
  udyamNumber: { type: String, default: '' },
  website: { type: String, default: '' },
  email: { type: String, default: '' },
  phoneNumbers: { type: [String], default: [] },
  bank: {
    bankName: { type: String, default: '' },
    accountNumber: { type: String, default: '' },
    branch: { type: String, default: '' },
    ifsc: { type: String, default: '' }
  },
  defaultTerms: { type: [String], default: [] },
  jurisdiction: { type: String, default: '' },
  industrialUseText: { type: String, default: '' },
  certificationText: { type: String, default: '' },
  authorizedSignatoryLabel: { type: String, default: '' },
  templateVersion: { type: Number, default: 1 }
}, { _id: false });

const partySnapshotSchema = new mongoose.Schema({
  name: { type: String, required: true },
  companyName: { type: String, default: '' },
  email: { type: String, default: '' },
  phone: { type: String, default: '' },
  gstin: { type: String, default: '' },
  pan: { type: String, default: '' },
  billingAddress: { type: String, default: '' },
  shippingAddress: { type: String, default: '' },
  city: { type: String, default: '' },
  state: { type: String, required: true },
  postalCode: { type: String, default: '' },
  stateCode: { type: String, default: '' }
}, { _id: false });

const invoiceItemSchema = new mongoose.Schema({
  productId: { type: mongoose.Schema.Types.ObjectId, default: null },
  productSku: { type: String, default: '' },
  description: { type: String, required: true, trim: true },
  detail: { type: String, default: '', trim: true },
  hsnSac: { type: String, default: '', trim: true },
  quantity: { type: Number, required: true, min: 0.0001 },
  unit: { type: String, default: 'pcs', trim: true },
  rate: { type: Number, required: true, min: 0 },
  amount: { type: Number, required: true, min: 0 }
}, { _id: false });

const totalsSchema = new mongoose.Schema({
  currency: { type: String, default: 'INR' },
  subtotal: { type: Number, required: true, min: 0 },
  discount: { type: Number, default: 0, min: 0 },
  shippingCharge: { type: Number, default: 0, min: 0 },
  taxableAmount: { type: Number, required: true, min: 0 },
  gstRate: { type: Number, required: true, min: 0 },
  structure: { type: String, enum: ['CGST_SGST', 'IGST'], required: true },
  cgst: { type: Number, default: 0, min: 0 },
  sgst: { type: Number, default: 0, min: 0 },
  igst: { type: Number, default: 0, min: 0 },
  taxTotal: { type: Number, required: true, min: 0 },
  rounding: { type: Number, default: 0 },
  grandTotal: { type: Number, required: true, min: 0 },
  amountInWords: { type: String, required: true }
}, { _id: false });

const invoiceSchema = new mongoose.Schema({
  invoiceNumber: { type: String, trim: true, uppercase: true, unique: true, sparse: true, index: true },
  source: { type: String, enum: ['ONLINE_ORDER', 'MANUAL'], required: true, index: true },
  documentType: { type: String, enum: ['TAX_INVOICE', 'PROFORMA_INVOICE'], required: true, index: true },
  status: { type: String, enum: ['DRAFT', 'FINALIZED', 'CANCELLED'], default: 'DRAFT', index: true },
  order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', default: null, index: true },
  orderNumber: { type: String, trim: true, uppercase: true, default: '', index: true },
  billingCustomer: { type: mongoose.Schema.Types.ObjectId, ref: 'BillingCustomer', default: null },
  companySnapshot: { type: companySnapshotSchema, default: null },
  customerSnapshot: { type: partySnapshotSchema, required: true },
  items: { type: [invoiceItemSchema], default: [] },
  totals: { type: totalsSchema, required: true },
  invoiceDate: { type: Date, default: Date.now },
  orderDate: { type: Date, default: null },
  dueDate: { type: Date, default: null },
  paymentTerm: { type: String, trim: true, default: '' },
  paymentReference: { type: String, trim: true, default: '' },
  challanNumber: { type: String, trim: true, default: '' },
  lrNumber: { type: String, trim: true, default: '' },
  transporter: { type: String, trim: true, default: '' },
  vehicleNumber: { type: String, trim: true, default: '' },
  placeOfSupply: { type: String, trim: true, default: '' },
  publicNote: { type: String, trim: true, default: '', maxlength: 1600 },
  termsSnapshot: { type: [String], default: [] },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  finalizedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  finalizedAt: { type: Date, default: null },
  cancelledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  cancelledAt: { type: Date, default: null },
  cancellationReason: { type: String, trim: true, default: '' },
  pdfGeneratedAt: { type: Date, default: null }
}, { timestamps: true });

invoiceSchema.index({ source: 1, createdAt: -1 });
invoiceSchema.index({ status: 1, invoiceDate: -1 });
invoiceSchema.index({ 'customerSnapshot.companyName': 1, invoiceDate: -1 });
invoiceSchema.index({ order: 1, documentType: 1 }, { unique: true, sparse: true, partialFilterExpression: { source: 'ONLINE_ORDER' } });

export const Invoice = mongoose.model('Invoice', invoiceSchema);
