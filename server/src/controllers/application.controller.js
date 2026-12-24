import { storefrontFilter } from '../models/catalogueFields.js';
import mongoose from 'mongoose';
import { Application } from '../models/Application.js';
import { Product } from '../models/Product.js';
import { ApiError } from '../utils/ApiError.js';

export async function listApplications(req, res) {
  const query = {};
  const status = req.query.status ?? 'ACTIVE';
  if (status !== 'ALL') query.status = status;

  const applications = await Application.find(query).sort({ sortOrder: 1, name: 1 }).lean();
  const ids = applications.map((item) => item._id);
  const counts = await Product.aggregate([
    { $match: { status: 'ACTIVE', applications: { $in: ids }, ...storefrontFilter() } },
    { $unwind: '$applications' },
    { $match: { applications: { $in: ids } } },
    { $group: { _id: '$applications', count: { $sum: 1 } } }
  ]);
  const byId = new Map(counts.map((item) => [String(item._id), item.count]));

  res.json({
    success: true,
    data: applications.map((item) => ({ ...item, productCount: byId.get(String(item._id)) ?? 0 }))
  });
}

export async function getApplication(req, res) {
  const identifier = req.params.identifier;
  const query = mongoose.isValidObjectId(identifier)
    ? { _id: identifier }
    : { slug: String(identifier).toLowerCase() };
  query.status = 'ACTIVE';

  const application = await Application.findOne(query).lean();
  if (!application) throw new ApiError(404, 'Application not found.');
  const productCount = await Product.countDocuments({ status: 'ACTIVE', applications: application._id, ...storefrontFilter() });
  res.json({ success: true, data: { ...application, productCount } });
}
