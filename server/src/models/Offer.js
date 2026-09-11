import mongoose from 'mongoose';

const offerSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 160 },
  code: { type: String, trim: true, uppercase: true, unique: true, sparse: true, maxlength: 80 },
  description: { type: String, trim: true, default: '', maxlength: 1200 },
  status: { type: String, enum: ['DRAFT', 'ACTIVE', 'INACTIVE'], default: 'DRAFT', index: true },
  startsAt: { type: Date, default: null },
  endsAt: { type: Date, default: null },
  internalNote: { type: String, trim: true, default: '', maxlength: 1200 },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }
}, { timestamps: true });

offerSchema.index({ status: 1, startsAt: 1, endsAt: 1 });

export const Offer = mongoose.model('Offer', offerSchema);
