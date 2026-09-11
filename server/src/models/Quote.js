import mongoose from 'mongoose';

const contactSnapshotSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
    phone: { type: String, trim: true, maxlength: 30, default: '' },
    companyName: { type: String, trim: true, maxlength: 180, default: '' },
    gstin: { type: String, trim: true, uppercase: true, maxlength: 15, default: '' },
    accountType: { type: String, enum: ['INDIVIDUAL', 'BUSINESS'], required: true }
  },
  { _id: false }
);

const commercialSchema = new mongoose.Schema(
  {
    amount: { type: Number, min: 0, default: null },
    currency: { type: String, trim: true, uppercase: true, default: 'INR', maxlength: 8 },
    pricingNotes: { type: String, trim: true, maxlength: 2000, default: '' }
  },
  { _id: false }
);

const historySchema = new mongoose.Schema(
  {
    from: { type: String, default: null },
    to: { type: String, required: true },
    note: { type: String, trim: true, maxlength: 1200, default: '' },
    byUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    byRole: { type: String, trim: true, default: 'SYSTEM' },
    at: { type: Date, default: Date.now }
  },
  { _id: false }
);

const quoteSchema = new mongoose.Schema(
  {
    quoteNumber: {
      type: String,
      required: true,
      unique: true,
      index: true,
      trim: true,
      uppercase: true,
      maxlength: 40
    },
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    contactSnapshot: {
      type: contactSnapshotSchema,
      required: true
    },
    requestType: {
      type: String,
      enum: ['CUSTOM_CONFIGURATION', 'BULK_PRICE'],
      required: true,
      index: true
    },
    status: {
      type: String,
      enum: [
        'QUOTE_REQUESTED',
        'UNDER_REVIEW',
        'QUOTE_SENT',
        'CUSTOMER_ACCEPTED',
        'DECLINED',
        'EXPIRED',
        'CANCELLED'
      ],
      default: 'QUOTE_REQUESTED',
      index: true
    },
    commercial: {
      type: commercialSchema,
      default: () => ({ amount: null, currency: 'INR', pricingNotes: '' })
    },
    validUntil: { type: Date, default: null, index: true },
    adminNotes: { type: String, trim: true, maxlength: 4000, default: '' },
    sentAt: { type: Date, default: null },
    acceptedAt: { type: Date, default: null },
    declinedAt: { type: Date, default: null },
    cancelledAt: { type: Date, default: null },
    expiredAt: { type: Date, default: null },
    lockedAt: { type: Date, default: null },
    statusHistory: { type: [historySchema], default: [] }
  },
  { timestamps: true }
);

quoteSchema.index({ customer: 1, createdAt: -1 });
quoteSchema.index({ status: 1, createdAt: -1 });
quoteSchema.index({ requestType: 1, status: 1, createdAt: -1 });

export const Quote = mongoose.model('Quote', quoteSchema);
