import mongoose from 'mongoose';

const addressSnapshotSchema = new mongoose.Schema(
  {
    sourceAddressId: { type: mongoose.Schema.Types.ObjectId, default: null },
    label: { type: String, default: '' },
    recipientName: { type: String, required: true },
    companyName: { type: String, default: '' },
    phone: { type: String, required: true },
    line1: { type: String, required: true },
    line2: { type: String, default: '' },
    city: { type: String, required: true },
    state: { type: String, required: true },
    postalCode: { type: String, required: true },
    country: { type: String, required: true }
  },
  { _id: false }
);

const customerSnapshotSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true },
    phone: { type: String, default: '' },
    accountType: { type: String, enum: ['INDIVIDUAL', 'BUSINESS'], required: true },
    companyName: { type: String, default: '' },
    gstin: { type: String, default: '' }
  },
  { _id: false }
);

const totalsSchema = new mongoose.Schema(
  {
    currency: { type: String, default: 'INR' },
    subtotal: { type: Number, min: 0, required: true },
    discount: { type: Number, min: 0, default: 0 },
    shippingCharge: { type: Number, min: 0, required: true },
    taxableAmount: { type: Number, min: 0, required: true },
    gstRate: { type: Number, min: 0, required: true },
    cgst: { type: Number, min: 0, default: 0 },
    sgst: { type: Number, min: 0, default: 0 },
    igst: { type: Number, min: 0, default: 0 },
    taxTotal: { type: Number, min: 0, required: true },
    grandTotal: { type: Number, min: 0, required: true }
  },
  { _id: false }
);

const historySchema = new mongoose.Schema(
  {
    kind: { type: String, required: true, trim: true },
    from: { type: String, default: null },
    to: { type: String, required: true },
    note: { type: String, trim: true, maxlength: 1200, default: '' },
    byUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    byRole: { type: String, trim: true, default: 'SYSTEM' },
    at: { type: Date, default: Date.now }
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, required: true, unique: true, index: true, trim: true, uppercase: true, maxlength: 40 },
    checkoutToken: { type: String, required: true, unique: true, index: true, maxlength: 160 },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    source: { type: String, enum: ['CART'], default: 'CART', index: true },
    customerSnapshot: { type: customerSnapshotSchema, required: true },
    billingAddressSnapshot: { type: addressSnapshotSchema, required: true },
    shippingAddressSnapshot: { type: addressSnapshotSchema, required: true },
    status: {
      type: String,
      enum: ['PENDING', 'AWAITING_VERIFICATION', 'CONFIRMED', 'CANCELLED', 'COMPLETED'],
      default: 'PENDING',
      index: true
    },
    paymentStatus: {
      type: String,
      enum: ['PENDING', 'PROCESSING', 'PAID', 'FAILED', 'REFUNDED', 'PARTIALLY_REFUNDED'],
      default: 'PENDING',
      index: true
    },
    manufacturingStatus: {
      type: String,
      enum: ['NOT_STARTED', 'AWAITING_APPROVAL', 'MATERIAL_PREPARATION', 'IN_PRODUCTION', 'QUALITY_CHECK', 'READY', 'CANCELLED'],
      default: 'NOT_STARTED',
      index: true
    },
    shippingStatus: {
      type: String,
      enum: ['NOT_READY', 'READY_TO_SHIP', 'SHIPPED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED', 'FAILED', 'RETURNED'],
      default: 'NOT_READY',
      index: true
    },
    totals: { type: totalsSchema, required: true },
    taxSnapshot: {
      sellerState: { type: String, required: true },
      placeOfSupplyState: { type: String, required: true },
      structure: { type: String, enum: ['CGST_SGST', 'IGST'], required: true },
      shippingTaxable: { type: Boolean, required: true }
    },
    shippingRuleSnapshot: {
      ruleId: { type: mongoose.Schema.Types.ObjectId, default: null },
      code: { type: String, default: '' },
      name: { type: String, default: '' },
      type: { type: String, default: '' },
      reason: { type: String, default: '' }
    },
    manualVerification: {
      required: { type: Boolean, default: false, index: true },
      status: {
        type: String,
        enum: ['NOT_REQUIRED', 'PENDING_PAYMENT', 'PENDING', 'APPROVED', 'HOLD', 'REJECTED'],
        default: 'NOT_REQUIRED',
        index: true
      },
      reasons: { type: [String], default: [] },
      reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      reviewedAt: { type: Date, default: null },
      note: { type: String, trim: true, maxlength: 2000, default: '' }
    },
    sellerConfirmation: {
      status: { type: String, enum: ['PENDING', 'CONFIRMED', 'REJECTED'], default: null, index: true },
      decision: { type: String, enum: ['NONE', 'PAYMENT_RECEIVED', 'PAY_LATER', 'REJECTED'], default: 'NONE', index: true },
      reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      reviewedAt: { type: Date, default: null },
      note: { type: String, trim: true, maxlength: 2000, default: '' }
    },
    paymentTerms: {
      mode: { type: String, enum: ['UNDECIDED', 'PREPAID', 'PAY_LATER'], default: 'UNDECIDED', index: true },
      method: { type: String, enum: ['UNSPECIFIED', 'UPI', 'BANK_TRANSFER', 'CASH', 'OTHER'], default: 'UNSPECIFIED' },
      reference: { type: String, trim: true, maxlength: 240, default: '' },
      paidAmount: { type: Number, min: 0, default: 0 },
      paidAt: { type: Date, default: null },
      dueDate: { type: Date, default: null }
    },
    sellerNotification: {
      status: { type: String, enum: ['PENDING', 'SENT', 'FAILED', 'SKIPPED', 'CONSOLE'], default: 'PENDING', index: true },
      recipients: { type: [String], default: [] },
      provider: { type: String, trim: true, default: '' },
      providerMessageId: { type: String, trim: true, default: '' },
      sentAt: { type: Date, default: null },
      error: { type: String, trim: true, maxlength: 1200, default: '' }
    },
    cancellation: {
      status: { type: String, enum: ['NONE', 'REQUESTED', 'APPROVED', 'REJECTED'], default: 'NONE', index: true },
      reason: { type: String, trim: true, maxlength: 2000, default: '' },
      requestedAt: { type: Date, default: null },
      resolvedAt: { type: Date, default: null },
      resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      resolutionNote: { type: String, trim: true, maxlength: 2000, default: '' },
      refundRequired: { type: Boolean, default: false }
    },
    statusHistory: { type: [historySchema], default: [] }
  },
  { timestamps: true }
);

orderSchema.index({ customer: 1, createdAt: -1 });
orderSchema.index({ status: 1, createdAt: -1 });
orderSchema.index({ 'manualVerification.status': 1, createdAt: -1 });
orderSchema.index({ 'cancellation.status': 1, createdAt: -1 });
orderSchema.index({ 'sellerConfirmation.status': 1, createdAt: -1 });
orderSchema.index({ 'paymentTerms.mode': 1, createdAt: -1 });

export const Order = mongoose.model('Order', orderSchema);
