import mongoose from 'mongoose';

const categorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 120
    },
    slug: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      unique: true,
      index: true
    },
    description: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: ''
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'INACTIVE'],
      default: 'ACTIVE',
      index: true
    },
    sortOrder: {
      type: Number,
      default: 0,
      min: 0
    }
  },
  { timestamps: true }
);

categorySchema.index({ status: 1, sortOrder: 1, name: 1 });

export const Category = mongoose.model('Category', categorySchema);
