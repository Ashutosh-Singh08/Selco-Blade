import mongoose from 'mongoose';

const shipmentItemSchema = new mongoose.Schema(
  {
    orderItem: { type: mongoose.Schema.Types.ObjectId, ref: 'OrderItem', required: true, index: true },
    manufacturingJob: { type: mongoose.Schema.Types.ObjectId, ref: 'ManufacturingJob', required: true, index: true },
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    productSnapshot: {
      name: { type: String, required: true },
      sku: { type: String, default: '' }
    },
    quantity: { type: Number, required: true, min: 1 }
  },
  { _id: true }
);

const historySchema = new mongoose.Schema(
  {
    from: { type: String, default: null },
    to: { type: String, required: true },
    note: { type: String, trim: true, maxlength: 1600, default: '' },
    byUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    byRole: { type: String, default: 'SYSTEM' },
    at: { type: Date, default: Date.now }
  },
  { _id: false }
);

const addressSnapshotSchema = new mongoose.Schema(
  {
    recipientName: { type: String, required: true },
    companyName: { type: String, default: '' },
    phone: { type: String, required: true },
    line1: { type: String, required: true },
    line2: { type: String, default: '' },
    city: { type: String, required: true },
    state: { type: String, required: true },
    postalCode: { type: String, required: true },
    country: { type: String, required: true }
  },
  { _id: false }
);

const shipmentSchema = new mongoose.Schema(
  {
    shipmentNumber: { type: String, required: true, unique: true, index: true, uppercase: true, trim: true, maxlength: 52 },
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    status: {
      type: String,
      enum: ['READY_TO_SHIP', 'SHIPPED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED', 'FAILED', 'RETURNED', 'CANCELLED'],
      default: 'READY_TO_SHIP',
      index: true
    },
    items: { type: [shipmentItemSchema], default: [] },
    shippingAddressSnapshot: { type: addressSnapshotSchema, required: true },
    courier: { type: String, trim: true, maxlength: 120, default: '' },
    trackingNumber: { type: String, trim: true, maxlength: 160, default: '' },
    shippingCost: { type: Number, min: 0, default: 0 },
    publicNote: { type: String, trim: true, maxlength: 1600, default: '' },
    internalNote: { type: String, trim: true, maxlength: 2400, default: '' },
    dispatchDate: { type: Date, default: null },
    deliveryDate: { type: Date, default: null },
    failedAt: { type: Date, default: null },
    returnedAt: { type: Date, default: null },
    cancelledAt: { type: Date, default: null },
    history: { type: [historySchema], default: [] }
  },
  { timestamps: true }
);

shipmentSchema.index({ order: 1, createdAt: 1 });
shipmentSchema.index({ customer: 1, createdAt: -1 });
shipmentSchema.index({ status: 1, createdAt: -1 });
shipmentSchema.index({ courier: 1, trackingNumber: 1 });

export const Shipment = mongoose.model('Shipment', shipmentSchema);
