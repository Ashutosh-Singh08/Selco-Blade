import mongoose from 'mongoose';

const validationSchema = new mongoose.Schema(
  {
    min: Number,
    max: Number,
    minLength: Number,
    maxLength: Number,
    pattern: String
  },
  { _id: false }
);

const specificationDefinitionSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120
    },
    key: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 80
    },
    scope: {
      type: String,
      enum: ['COMMON', 'CATEGORY'],
      required: true,
      index: true
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      default: null,
      index: true
    },
    valueType: {
      type: String,
      enum: ['NUMBER', 'TEXT', 'SELECT', 'BOOLEAN', 'MEASUREMENT'],
      required: true
    },
    unit: {
      type: String,
      trim: true,
      maxlength: 30,
      default: null
    },
    required: {
      type: Boolean,
      default: false
    },
    allowedValues: {
      type: [String],
      default: []
    },
    validation: {
      type: validationSchema,
      default: () => ({})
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

specificationDefinitionSchema.pre('validate', function validateScope(next) {
  if (this.scope === 'COMMON') this.category = null;
  if (this.scope === 'CATEGORY' && !this.category) {
    this.invalidate('category', 'Category is required for CATEGORY-scoped specifications.');
  }
  if (this.valueType === 'MEASUREMENT' && !this.unit) {
    this.invalidate('unit', 'Unit is required for MEASUREMENT specifications.');
  }
  if (this.valueType === 'SELECT' && (!this.allowedValues || this.allowedValues.length === 0)) {
    this.invalidate('allowedValues', 'SELECT specifications require at least one allowed value.');
  }
  next();
});

specificationDefinitionSchema.index(
  { scope: 1, category: 1, key: 1 },
  { unique: true }
);
specificationDefinitionSchema.index({ category: 1, status: 1, sortOrder: 1 });

export const SpecificationDefinition = mongoose.model(
  'SpecificationDefinition',
  specificationDefinitionSchema
);
