import { searchFields } from './catalogueFields.js';
import mongoose from 'mongoose';

const applicationSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
    slug: { type: String, required: true, unique: true, index: true, lowercase: true, trim: true },
    seo: searchFields,
    shortDescription: { type: String, trim: true, maxlength: 320, default: '' },
    description: { type: String, trim: true, maxlength: 2500, default: '' },
    imageUrl: { type: String, trim: true, default: '' },
    sortOrder: { type: Number, min: 0, default: 0 },
    status: { type: String, enum: ['ACTIVE', 'INACTIVE'], default: 'ACTIVE', index: true }
  },
  { timestamps: true }
);

applicationSchema.index({ status: 1, sortOrder: 1, name: 1 });

export const Application = mongoose.model('Application', applicationSchema);
