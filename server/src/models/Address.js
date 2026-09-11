import mongoose from 'mongoose';

const addressSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    label: {
      type: String,
      trim: true,
      maxlength: 50,
      default: 'Address'
    },
    recipientName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120
    },
    companyName: {
      type: String,
      trim: true,
      maxlength: 180,
      default: ''
    },
    phone: {
      type: String,
      required: true,
      trim: true,
      maxlength: 30
    },
    line1: {
      type: String,
      required: true,
      trim: true,
      maxlength: 220
    },
    line2: {
      type: String,
      trim: true,
      maxlength: 220,
      default: ''
    },
    city: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100
    },
    state: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100
    },
    postalCode: {
      type: String,
      required: true,
      trim: true,
      maxlength: 20
    },
    country: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
      default: 'India'
    },
    isDefaultBilling: {
      type: Boolean,
      default: false
    },
    isDefaultShipping: {
      type: Boolean,
      default: false
    }
  },
  { timestamps: true }
);

addressSchema.index({ user: 1, createdAt: -1 });
addressSchema.index({ user: 1, isDefaultBilling: 1 });
addressSchema.index({ user: 1, isDefaultShipping: 1 });

export const Address = mongoose.model('Address', addressSchema);
