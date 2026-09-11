import mongoose from 'mongoose';

const billingCustomerSchema = new mongoose.Schema({
  name: { type: String, trim: true, required: true, maxlength: 180, index: true },
  companyName: { type: String, trim: true, default: '', maxlength: 180 },
  email: { type: String, trim: true, lowercase: true, default: '', maxlength: 254 },
  phone: { type: String, trim: true, default: '', maxlength: 30 },
  gstin: { type: String, trim: true, uppercase: true, default: '', maxlength: 15, index: true },
  pan: { type: String, trim: true, uppercase: true, default: '', maxlength: 20 },
  billingAddress: { type: String, trim: true, default: '', maxlength: 1200 },
  shippingAddress: { type: String, trim: true, default: '', maxlength: 1200 },
  city: { type: String, trim: true, default: '' },
  state: { type: String, trim: true, required: true },
  postalCode: { type: String, trim: true, default: '' },
  stateCode: { type: String, trim: true, default: '' },
  active: { type: Boolean, default: true, index: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }
}, { timestamps: true });

billingCustomerSchema.index({ companyName: 'text', name: 'text', gstin: 'text', phone: 'text' });
export const BillingCustomer = mongoose.model('BillingCustomer', billingCustomerSchema);
