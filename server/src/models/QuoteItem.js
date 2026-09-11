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

const quoteItemSchema = new mongoose.Schema(
  {
    quote: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Quote',
      required: true,
      index: true
    },
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      default: null,
      index: true
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: true,
      index: true
    },
    productSnapshot: {
      name: { type: String, default: '' },
      sku: { type: String, default: '' },
      slug: { type: String, default: '' },
      sellingMode: { type: String, default: '' },
      listedPrice: {
        amount: { type: Number, default: null },
        currency: { type: String, default: 'INR' }
      }
    },
    categorySnapshot: {
      name: { type: String, required: true },
      slug: { type: String, required: true }
    },
    quantity: { type: Number, required: true, min: 1 },
    specifications: { type: [specificationSnapshotSchema], default: [] },
    application: { type: String, trim: true, maxlength: 3000, default: '' },
    machineDetails: { type: String, trim: true, maxlength: 1000, default: '' },
    additionalRequirements: { type: String, trim: true, maxlength: 4000, default: '' }
  },
  { timestamps: true }
);

quoteItemSchema.index({ quote: 1, createdAt: 1 });

export const QuoteItem = mongoose.model('QuoteItem', quoteItemSchema);
