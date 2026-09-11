import mongoose from 'mongoose';

const refundSchema = new mongoose.Schema(
  {
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    payment: { type: mongoose.Schema.Types.ObjectId, ref: 'Payment', required: true, index: true },
    requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    amountSubunits: { type: Number, min: 1, required: true },
    currency: { type: String, default: 'INR', uppercase: true, trim: true },
    reason: { type: String, trim: true, maxlength: 1500, required: true },
    status: { type: String, enum: ['REQUESTED', 'PROCESSING', 'COMPLETED', 'FAILED'], default: 'REQUESTED', index: true },
    razorpayRefundId: { type: String, trim: true, index: true, sparse: true, unique: true },
    razorpayStatus: { type: String, trim: true, default: '' },
    idempotencyKey: { type: String, trim: true, unique: true, required: true },
    providerReceipt: { type: String, trim: true, maxlength: 80, default: '' },
    failureReason: { type: String, trim: true, maxlength: 1500, default: '' },
    requestedAt: { type: Date, default: Date.now },
    completedAt: { type: Date, default: null },
    lastSyncedAt: { type: Date, default: null }
  },
  { timestamps: true }
);

refundSchema.index({ order: 1, createdAt: -1 });

export const Refund = mongoose.model('Refund', refundSchema);
