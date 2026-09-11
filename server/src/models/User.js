import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 120
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      unique: true,
      index: true,
      maxlength: 254
    },
    phone: {
      type: String,
      trim: true,
      maxlength: 30,
      default: ''
    },
    passwordHash: {
      type: String,
      required: true,
      select: false
    },
    accountType: {
      type: String,
      enum: ['INDIVIDUAL', 'BUSINESS'],
      default: 'INDIVIDUAL',
      index: true
    },
    companyName: {
      type: String,
      trim: true,
      maxlength: 180,
      default: ''
    },
    gstin: {
      type: String,
      trim: true,
      uppercase: true,
      maxlength: 15,
      default: ''
    },
    role: {
      type: String,
      enum: ['CUSTOMER', 'SALES', 'PRODUCTION', 'ACCOUNTS', 'SHIPPING', 'SUPER_ADMIN'],
      default: 'CUSTOMER'
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'DISABLED'],
      default: 'ACTIVE',
      index: true
    },
    emailVerifiedAt: {
      type: Date,
      default: null,
      index: true
    },
    registrationMethod: {
      type: String,
      enum: ['LEGACY_PASSWORD', 'EMAIL_OTP'],
      default: 'LEGACY_PASSWORD'
    },
    authVersion: {
      type: Number,
      default: 0,
      min: 0
    },
    passwordChangedAt: {
      type: Date,
      default: null
    },
    lastLoginAt: {
      type: Date,
      default: null
    }
  },
  { timestamps: true }
);

userSchema.index({ status: 1, accountType: 1 });
userSchema.index({ role: 1, status: 1 });

export const User = mongoose.model('User', userSchema);
