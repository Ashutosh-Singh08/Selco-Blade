import mongoose from 'mongoose';

const paymentAttemptSchema = new mongoose.Schema(
  {
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    attemptNumber: { type: Number, min: 1, required: true },
    clientRequestKey: { type: String, trim: true, maxlength: 120 },
    provider: { type: String, enum: ['RAZORPAY'], default: 'RAZORPAY' },
    razorpayOrderId: { type: String, required: true, trim: true, index: true },
    razorpayPaymentId: { type: String, trim: true, index: true, sparse: true, unique: true },
    amountSubunits: { type: Number, min: 1, required: true },
    currency: { type: String, default: 'INR', uppercase: true, trim: true },
    status: {
      type: String,
      enum: ['CREATED', 'PROCESSING', 'AUTHORIZED', 'CAPTURED', 'FAILED'],
      default: 'CREATED',
      index: true
    },
    providerStatus: { type: String, trim: true, default: '' },
    signatureVerified: { type: Boolean, default: false },
    method: { type: String, trim: true, default: '' },
    captured: { type: Boolean, default: false },
    feeSubunits: { type: Number, min: 0, default: 0 },
    taxSubunits: { type: Number, min: 0, default: 0 },
    errorCode: { type: String, trim: true, default: '' },
    errorDescription: { type: String, trim: true, default: '' },
    errorReason: { type: String, trim: true, default: '' },
    source: { type: String, enum: ['CHECKOUT', 'WEBHOOK', 'RECONCILIATION'], default: 'CHECKOUT' },
    providerCreatedAt: { type: Date, default: null },
    lastSyncedAt: { type: Date, default: null }
  },
  { timestamps: true }
);

paymentAttemptSchema.index({ order: 1, createdAt: -1 });
paymentAttemptSchema.index({ order: 1, clientRequestKey: 1 }, { unique: true, partialFilterExpression: { clientRequestKey: { $type: 'string' } } });
paymentAttemptSchema.index({ razorpayOrderId: 1, createdAt: -1 });

export const PaymentAttempt = mongoose.model('PaymentAttempt', paymentAttemptSchema);
