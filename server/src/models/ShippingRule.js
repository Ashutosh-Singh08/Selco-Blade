import mongoose from 'mongoose';

const shippingRuleSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 160 },
    code: { type: String, required: true, unique: true, index: true, trim: true, uppercase: true, maxlength: 80 },
    type: {
      type: String,
      enum: ['FLAT_RATE', 'FREE_ABOVE_ORDER_VALUE', 'FREE_ABOVE_QUANTITY'],
      required: true,
      index: true
    },
    amount: { type: Number, min: 0, default: null },
    minOrderValue: { type: Number, min: 0, default: null },
    minQuantity: { type: Number, min: 1, default: null },
    currency: { type: String, trim: true, uppercase: true, default: 'INR' },
    priority: { type: Number, default: 100 },
    status: { type: String, enum: ['ACTIVE', 'INACTIVE'], default: 'ACTIVE', index: true },
    note: { type: String, trim: true, maxlength: 500, default: '' }
  },
  { timestamps: true }
);

shippingRuleSchema.pre('validate', function validateRule(next) {
  if (this.type === 'FLAT_RATE' && (this.amount === null || this.amount === undefined)) {
    this.invalidate('amount', 'A flat-rate shipping rule requires an amount.');
  }
  if (this.type === 'FREE_ABOVE_ORDER_VALUE' && (this.minOrderValue === null || this.minOrderValue === undefined)) {
    this.invalidate('minOrderValue', 'An order-value free-shipping rule requires minOrderValue.');
  }
  if (this.type === 'FREE_ABOVE_QUANTITY' && (this.minQuantity === null || this.minQuantity === undefined)) {
    this.invalidate('minQuantity', 'A quantity free-shipping rule requires minQuantity.');
  }
  next();
});

shippingRuleSchema.index({ status: 1, priority: 1 });

export const ShippingRule = mongoose.model('ShippingRule', shippingRuleSchema);
