import mongoose from 'mongoose';

const cartItemSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isInteger,
        message: 'Cart quantity must be a whole number.'
      }
    },
    unitPriceSnapshot: { type: Number, min: 0, default: null },
    currencySnapshot: { type: String, trim: true, uppercase: true, default: 'INR' },
    productUpdatedAtSnapshot: { type: Date, default: null }
  },
  { _id: false }
);

const cartSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true
    },
    items: {
      type: [cartItemSchema],
      default: []
    }
  },
  { timestamps: true }
);

cartSchema.pre('validate', function validateUniqueProducts(next) {
  const ids = (this.items ?? []).map((item) => String(item.product));
  if (new Set(ids).size !== ids.length) {
    this.invalidate('items', 'A product can appear only once in a cart.');
  }
  next();
});

export const Cart = mongoose.model('Cart', cartSchema);
