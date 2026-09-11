import mongoose from 'mongoose';
import { Address } from '../models/Address.js';
import { ApiError } from '../utils/ApiError.js';

const allowedFields = [
  'label', 'recipientName', 'companyName', 'phone', 'line1', 'line2',
  'city', 'state', 'postalCode', 'country', 'isDefaultBilling', 'isDefaultShipping'
];

function cleanInput(body) {
  const result = {};
  for (const field of allowedFields) {
    if (body[field] !== undefined) result[field] = typeof body[field] === 'string' ? body[field].trim() : body[field];
  }
  return result;
}

async function clearCompetingDefaults(userId, input, excludeId = null, session = null) {
  const filter = { user: userId };
  if (excludeId) filter._id = { $ne: excludeId };
  const options = session ? { session } : undefined;

  if (input.isDefaultBilling === true) {
    await Address.updateMany(filter, { $set: { isDefaultBilling: false } }, options);
  }
  if (input.isDefaultShipping === true) {
    await Address.updateMany(filter, { $set: { isDefaultShipping: false } }, options);
  }
}

export async function listAddresses(req, res) {
  const addresses = await Address.find({ user: req.auth.userId }).sort({ isDefaultShipping: -1, isDefaultBilling: -1, createdAt: -1 });
  res.json({ success: true, data: addresses });
}

export async function createAddress(req, res) {
  const input = cleanInput(req.body);
  await clearCompetingDefaults(req.auth.userId, input);
  const address = await Address.create({ ...input, user: req.auth.userId });
  res.status(201).json({ success: true, data: address });
}

export async function updateAddress(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError(400, 'Invalid address id.');
  const address = await Address.findOne({ _id: req.params.id, user: req.auth.userId });
  if (!address) throw new ApiError(404, 'Address not found.');

  const input = cleanInput(req.body);
  await clearCompetingDefaults(req.auth.userId, input, address._id);
  Object.assign(address, input);
  await address.save();
  res.json({ success: true, data: address });
}

export async function deleteAddress(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError(400, 'Invalid address id.');
  const deleted = await Address.findOneAndDelete({ _id: req.params.id, user: req.auth.userId });
  if (!deleted) throw new ApiError(404, 'Address not found.');
  res.json({ success: true });
}
