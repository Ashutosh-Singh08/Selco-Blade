import mongoose from 'mongoose';

const specificationSnapshotSchema = new mongoose.Schema(
  {
    definition: { type: mongoose.Schema.Types.ObjectId, ref: 'SpecificationDefinition', default: null },
    name: { type: String, required: true },
    key: { type: String, required: true },
    valueType: { type: String, required: true },
    unit: { type: String, default: null },
    numberValue: { type: Number, default: null },
    textValue: { type: String, default: null },
    booleanValue: { type: Boolean, default: null },
    measurementValue: {
      amount: { type: Number, default: null },
      unit: { type: String, default: null }
    }
  },
  { _id: false }
);

const orderItemSchema = new mongoose.Schema(
  {
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
    productSnapshot: {
      name: { type: String, required: true },
      sku: { type: String, default: '' },
      slug: { type: String, required: true },
      sellingMode: { type: String, required: true },
      categoryName: { type: String, required: true },
      categorySlug: { type: String, required: true }
    },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'INR' },
    lineSubtotal: { type: Number, required: true, min: 0 },
    moqSnapshot: { type: Number, required: true, min: 1 },
    manufacturingWorkflowSnapshot: {
      type: [String],
      default: ['MATERIAL_PREPARATION', 'IN_PRODUCTION', 'PROCESSING_JOINING', 'SHARPENING', 'QUALITY_CHECK', 'READY']
    },
    specifications: { type: [specificationSnapshotSchema], default: [] }
  },
  { timestamps: true }
);

orderItemSchema.index({ order: 1, createdAt: 1 });

export const OrderItem = mongoose.model('OrderItem', orderItemSchema);
