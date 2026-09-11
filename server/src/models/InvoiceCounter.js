import mongoose from 'mongoose';
const invoiceCounterSchema = new mongoose.Schema({
  key: { type: String, unique: true, required: true },
  sequence: { type: Number, default: 0, min: 0 }
}, { timestamps: true });
export const InvoiceCounter = mongoose.model('InvoiceCounter', invoiceCounterSchema);
