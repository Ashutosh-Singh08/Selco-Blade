import mongoose from 'mongoose';

const emailOtpChallengeSchema = new mongoose.Schema({
  email: { type: String, required: true, trim: true, lowercase: true, index: true },
  purpose: { type: String, enum: ['REGISTER', 'PASSWORD_RESET'], required: true, index: true },
  otpHash: { type: String, required: true, select: false },
  otpExpiresAt: { type: Date, required: true },
  attempts: { type: Number, default: 0, min: 0 },
  maxAttempts: { type: Number, default: 5, min: 1, max: 10 },
  resendAvailableAt: { type: Date, required: true },
  verifiedAt: { type: Date, default: null },
  completionTokenHash: { type: String, default: undefined, select: false },
  completionExpiresAt: { type: Date, default: null },
  completedAt: { type: Date, default: null },
  requestedIpHash: { type: String, default: '' },
  deleteAt: { type: Date, required: true, index: { expires: 0 } }
}, { timestamps: true });

emailOtpChallengeSchema.index({ email: 1, purpose: 1, createdAt: -1 });
emailOtpChallengeSchema.index({ completionTokenHash: 1 }, { sparse: true });

export const EmailOtpChallenge = mongoose.model('EmailOtpChallenge', emailOtpChallengeSchema);
