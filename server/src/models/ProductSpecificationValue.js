import mongoose from 'mongoose';

const productSpecificationValueSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
      index: true
    },
    definition: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'SpecificationDefinition',
      required: true,
      index: true
    },
    definitionSnapshot: {
      name: { type: String, required: true },
      key: { type: String, required: true },
      valueType: { type: String, required: true },
      unit: { type: String, default: null }
    },
    numberValue: { type: Number, default: null },
    textValue: { type: String, default: null },
    booleanValue: { type: Boolean, default: null },
    measurementValue: {
      amount: { type: Number, default: null },
      unit: { type: String, default: null }
    }
  },
  { timestamps: true }
);

productSpecificationValueSchema.index(
  { product: 1, definition: 1 },
  { unique: true }
);
productSpecificationValueSchema.index({ definition: 1, numberValue: 1 });
productSpecificationValueSchema.index({ definition: 1, textValue: 1 });
productSpecificationValueSchema.index({ definition: 1, booleanValue: 1 });
productSpecificationValueSchema.index({ definition: 1, 'measurementValue.amount': 1 });

export const ProductSpecificationValue = mongoose.model(
  'ProductSpecificationValue',
  productSpecificationValueSchema
);
