import mongoose from 'mongoose';

const webhookEventSchema = new mongoose.Schema(
  {
    provider: { type: String, enum: ['RAZORPAY'], default: 'RAZORPAY' },
    eventId: { type: String, required: true, unique: true, index: true, trim: true },
    eventType: { type: String, required: true, index: true, trim: true },
    bodySha256: { type: String, required: true, trim: true },
    signatureVerified: { type: Boolean, default: true },
    status: { type: String, enum: ['RECEIVED', 'PROCESSED', 'IGNORED', 'FAILED'], default: 'RECEIVED', index: true },
    processingError: { type: String, trim: true, maxlength: 1500, default: '' },
    processedAt: { type: Date, default: null }
  },
  { timestamps: true }
);

export const WebhookEvent = mongoose.model('WebhookEvent', webhookEventSchema);
