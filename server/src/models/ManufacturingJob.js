import mongoose from 'mongoose';

const historySchema = new mongoose.Schema(
  {
    kind: { type: String, required: true, trim: true },
    from: { type: String, default: null },
    to: { type: String, required: true, trim: true },
    quantity: { type: Number, default: null },
    note: { type: String, trim: true, maxlength: 2000, default: '' },
    byUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    byRole: { type: String, trim: true, default: 'SYSTEM' },
    at: { type: Date, default: Date.now }
  },
  { _id: false }
);

const productionBatchSchema = new mongoose.Schema(
  {
    quantity: { type: Number, required: true, min: 1 },
    note: { type: String, trim: true, maxlength: 1200, default: '' },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    recordedAt: { type: Date, default: Date.now }
  },
  { _id: true }
);

const qualityCheckSchema = new mongoose.Schema(
  {
    passedQuantity: { type: Number, required: true, min: 0 },
    rejectedQuantity: { type: Number, required: true, min: 0 },
    note: { type: String, trim: true, maxlength: 1200, default: '' },
    checkedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    checkedAt: { type: Date, default: Date.now }
  },
  { _id: true }
);

const manufacturingJobSchema = new mongoose.Schema(
  {
    jobNumber: { type: String, required: true, unique: true, index: true, uppercase: true, trim: true, maxlength: 48 },
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    orderItem: { type: mongoose.Schema.Types.ObjectId, ref: 'OrderItem', required: true, unique: true, index: true },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
    productSnapshot: {
      name: { type: String, required: true },
      sku: { type: String, default: '' },
      categoryName: { type: String, default: '' }
    },
    orderedQuantity: { type: Number, required: true, min: 1 },
    producedQuantity: { type: Number, default: 0, min: 0 },
    qualityPassedQuantity: { type: Number, default: 0, min: 0 },
    qualityRejectedQuantity: { type: Number, default: 0, min: 0 },
    status: {
      type: String,
      enum: [
        'AWAITING_APPROVAL',
        'NOT_STARTED',
        'MATERIAL_PREPARATION',
        'IN_PRODUCTION',
        'PROCESSING_JOINING',
        'SHARPENING',
        'QUALITY_CHECK',
        'READY',
        'CANCELLED'
      ],
      default: 'NOT_STARTED',
      index: true
    },
    workflowSnapshot: {
      type: [String],
      default: ['MATERIAL_PREPARATION', 'IN_PRODUCTION', 'PROCESSING_JOINING', 'SHARPENING', 'QUALITY_CHECK', 'READY']
    },
    productionBatches: { type: [productionBatchSchema], default: [] },
    qualityChecks: { type: [qualityCheckSchema], default: [] },
    internalNote: { type: String, trim: true, maxlength: 3000, default: '' },
    startedAt: { type: Date, default: null },
    readyAt: { type: Date, default: null },
    cancelledAt: { type: Date, default: null },
    history: { type: [historySchema], default: [] }
  },
  { timestamps: true }
);

manufacturingJobSchema.index({ status: 1, createdAt: -1 });
manufacturingJobSchema.index({ order: 1, createdAt: 1 });
manufacturingJobSchema.index({ customer: 1, createdAt: -1 });

export const ManufacturingJob = mongoose.model('ManufacturingJob', manufacturingJobSchema);
