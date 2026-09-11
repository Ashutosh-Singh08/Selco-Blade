import mongoose from 'mongoose';

const paymentSchema = new mongoose.Schema(
  {
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    attempt: { type: mongoose.Schema.Types.ObjectId, ref: 'PaymentAttempt', default: null },
    provider: { type: String, enum: ['RAZORPAY'], default: 'RAZORPAY' },
    razorpayOrderId: { type: String, required: true, trim: true, index: true },
    razorpayPaymentId: { type: String, required: true, trim: true, unique: true, index: true },
    amountSubunits: { type: Number, min: 1, required: true },
    currency: { type: String, default: 'INR', uppercase: true, trim: true },
    status: { type: String, enum: ['CAPTURED', 'PARTIALLY_REFUNDED', 'REFUNDED'], default: 'CAPTURED', index: true },
    amountRefundedSubunits: { type: Number, min: 0, default: 0 },
    method: { type: String, trim: true, default: '' },
    capturedAt: { type: Date, default: null },
    isDuplicateForOrder: { type: Boolean, default: false, index: true },
    requiresReview: { type: Boolean, default: false, index: true },
    reviewReason: { type: String, trim: true, maxlength: 1000, default: '' },
    lastSyncedAt: { type: Date, default: null }
  },
  { timestamps: true }
);

paymentSchema.index({ order: 1, createdAt: -1 });

export const Payment = mongoose.model('Payment', paymentSchema);
