import { searchFields } from './catalogueFields.js';
import mongoose from 'mongoose';

const moneySchema = new mongoose.Schema(
  {
    amount: { type: Number, min: 0, default: null },
    currency: { type: String, trim: true, uppercase: true, default: 'INR' }
  },
  { _id: false }
);

const imageSchema = new mongoose.Schema(
  {
    url: { type: String, required: true, trim: true },
    publicId: { type: String, trim: true, default: null },
    alt: { type: String, trim: true, default: '' },
    isPrimary: { type: Boolean, default: false },
    sortOrder: { type: Number, default: 0, min: 0 }
  },
  { _id: false }
);

const productSchema = new mongoose.Schema(
  {
    seo: searchFields,
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 180
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      index: true,
      lowercase: true,
      trim: true
    },
    sku: {
      type: String,
      trim: true,
      uppercase: true,
      maxlength: 80,
      sparse: true,
      unique: true
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: true,
      index: true
    },
    applications: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Application',
      index: true
    }],
    shortDescription: {
      type: String,
      trim: true,
      maxlength: 400,
      default: ''
    },
    description: {
      type: String,
      trim: true,
      maxlength: 6000,
      default: ''
    },
    sellingMode: {
      type: String,
      enum: ['STANDARD', 'CUSTOM', 'BOTH'],
      required: true,
      index: true
    },
    listedPrice: {
      type: moneySchema,
      default: () => ({ amount: null, currency: 'INR' })
    },
    moq: {
      type: Number,
      required: true,
      min: 1,
      default: 1
    },
    bulkPricing: {
      quantityThresholds: { type: [Number], default: [] },
      orderValueThresholds: { type: [Number], default: [] }
    },
    largeOrderVerification: {
      quantityThreshold: { type: Number, min: 1, default: null },
      orderValueThreshold: { type: Number, min: 0, default: null }
    },
    manufacturingWorkflow: {
      type: [{
        type: String,
        enum: ['MATERIAL_PREPARATION', 'IN_PRODUCTION', 'PROCESSING_JOINING', 'SHARPENING', 'QUALITY_CHECK', 'READY']
      }],
      default: ['MATERIAL_PREPARATION', 'IN_PRODUCTION', 'PROCESSING_JOINING', 'SHARPENING', 'QUALITY_CHECK', 'READY']
    },
    images: {
      type: [imageSchema],
      default: []
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'INACTIVE'],
      default: 'ACTIVE',
      index: true
    }
  },
  { timestamps: true }
);

productSchema.pre('validate', function validateSellingRules(next) {
  const directPurchase = this.sellingMode === 'STANDARD' || this.sellingMode === 'BOTH';
  if (directPurchase && (this.listedPrice?.amount === null || this.listedPrice?.amount === undefined)) {
    this.invalidate('listedPrice.amount', 'Listed price is required for STANDARD and BOTH products.');
  }

  const normalizeThresholds = (values = []) => [...new Set(values.map(Number))].sort((a, b) => a - b);
  this.bulkPricing.quantityThresholds = normalizeThresholds(this.bulkPricing?.quantityThresholds);
  this.bulkPricing.orderValueThresholds = normalizeThresholds(this.bulkPricing?.orderValueThresholds);

  const belowMoq = this.bulkPricing.quantityThresholds.find((value) => value < this.moq);
  if (belowMoq !== undefined) {
    this.invalidate('bulkPricing.quantityThresholds', 'Bulk quantity thresholds cannot be below MOQ.');
  }

  const invalidOrderValue = this.bulkPricing.orderValueThresholds.find((value) => value < 0);
  if (invalidOrderValue !== undefined) {
    this.invalidate('bulkPricing.orderValueThresholds', 'Bulk order-value thresholds cannot be negative.');
  }

  const workflowOrder = ['MATERIAL_PREPARATION', 'IN_PRODUCTION', 'PROCESSING_JOINING', 'SHARPENING', 'QUALITY_CHECK', 'READY'];
  const workflow = [...new Set((this.manufacturingWorkflow || []).filter((stage) => workflowOrder.includes(stage)))];
  for (const required of ['IN_PRODUCTION', 'QUALITY_CHECK', 'READY']) if (!workflow.includes(required)) workflow.push(required);
  this.manufacturingWorkflow = workflow.sort((a, b) => workflowOrder.indexOf(a) - workflowOrder.indexOf(b));

  const primaryCount = (this.images ?? []).filter((image) => image.isPrimary).length;
  if (primaryCount > 1) {
    this.invalidate('images', 'Only one product image can be marked as primary.');
  }

  next();
});

productSchema.index({ status: 1, category: 1, createdAt: -1 });
productSchema.index({ status: 1, applications: 1, createdAt: -1 });
productSchema.index({ name: 'text', shortDescription: 'text', description: 'text' });

export const Product = mongoose.model('Product', productSchema);
