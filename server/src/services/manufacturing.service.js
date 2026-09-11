import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { ManufacturingJob } from '../models/ManufacturingJob.js';
import { Order } from '../models/Order.js';
import { OrderItem } from '../models/OrderItem.js';
import { ApiError } from '../utils/ApiError.js';
import { aggregateManufacturingStatus, allowedProductionTotal, canEnterStage, normalizedWorkflow, remainingQuantity, uninspectedQuantity } from '../utils/manufacturingRules.js';
import { orderProductionAuthorized } from '../utils/orderRules.js';

function jobNumber(orderNumber) {
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `SEL-MFG-${String(orderNumber).replace(/^SEL-O-/, '')}-${suffix}`.slice(0, 48);
}

function addHistory(job, kind, from, to, staff = null, note = '', quantity = null) {
  job.history.push({
    kind,
    from,
    to,
    quantity,
    note: String(note || '').trim(),
    byUser: staff?._id || null,
    byRole: staff?.role || 'SYSTEM',
    at: new Date()
  });
}

async function orderForJob(job) {
  const order = await Order.findById(job.order);
  if (!order) throw new ApiError(404, 'Linked order not found.');
  return order;
}

function productionAllowed(order) {
  if (order.status === 'CANCELLED') throw new ApiError(409, 'Cancelled orders cannot enter production.');
  if (!orderProductionAuthorized(order)) throw new ApiError(409, 'Production is locked until Selco confirms the order as paid or approved for pay later.');
  if (order.manualVerification?.required && order.manualVerification?.status !== 'APPROVED') {
    throw new ApiError(409, 'This order still requires Selco approval.');
  }
  if (order.cancellation?.status === 'REQUESTED') throw new ApiError(409, 'Production changes are blocked while cancellation is under review.');
}

async function syncOrderAggregate(orderId) {
  const order = await Order.findById(orderId);
  if (!order) return null;
  const jobs = await ManufacturingJob.find({ order: orderId });
  const previous = order.manufacturingStatus;
  const next = aggregateManufacturingStatus(jobs);
  order.manufacturingStatus = next;
  const hasQualityPassedUnits = jobs.some((job) => Number(job.qualityPassedQuantity || 0) > 0);
  if ((next === 'READY' || hasQualityPassedUnits) && order.shippingStatus === 'NOT_READY') order.shippingStatus = 'READY_TO_SHIP';
  if (previous !== next) {
    order.statusHistory.push({
      kind: 'MANUFACTURING',
      from: previous,
      to: next,
      note: next === 'READY' ? 'All manufacturing jobs passed quality checks and are ready for shipping.' : 'Manufacturing progress updated from the Production Desk.',
      byUser: null,
      byRole: 'PRODUCTION',
      at: new Date()
    });
  }
  await order.save();
  return order;
}

export async function syncManufacturingJobsForOrder(orderId) {
  const order = await Order.findById(orderId);
  if (!order) return [];

  if (order.status === 'CANCELLED') {
    const jobs = await ManufacturingJob.find({ order: order._id, status: { $ne: 'CANCELLED' } });
    for (const job of jobs) {
      const previous = job.status;
      job.status = 'CANCELLED';
      job.cancelledAt = new Date();
      addHistory(job, 'STAGE', previous, 'CANCELLED', null, 'Linked order was cancelled.');
      await job.save();
    }
    await syncOrderAggregate(order._id);
    return ManufacturingJob.find({ order: order._id }).sort({ createdAt: 1 });
  }

  if (!orderProductionAuthorized(order)) return ManufacturingJob.find({ order: order._id }).sort({ createdAt: 1 });

  const itemDocs = await OrderItem.find({ order: order._id }).sort({ createdAt: 1 });
  const requiresApproval = Boolean(order.manualVerification?.required && order.manualVerification?.status !== 'APPROVED');
  for (const item of itemDocs) {
    let job = await ManufacturingJob.findOne({ orderItem: item._id });
    if (!job) {
      const initialStatus = requiresApproval ? 'AWAITING_APPROVAL' : 'NOT_STARTED';
      job = await ManufacturingJob.create({
        jobNumber: jobNumber(order.orderNumber),
        order: order._id,
        orderItem: item._id,
        customer: order.customer,
        product: item.product,
        category: item.category,
        productSnapshot: {
          name: item.productSnapshot.name,
          sku: item.productSnapshot.sku || '',
          categoryName: item.productSnapshot.categoryName || ''
        },
        orderedQuantity: item.quantity,
        status: initialStatus,
        workflowSnapshot: normalizedWorkflow(item.manufacturingWorkflowSnapshot),
        history: [{ kind: 'JOB', from: null, to: initialStatus, note: requiresApproval ? 'Job created but held for Selco order approval.' : 'Manufacturing job created after seller confirmation (paid or pay later).', byRole: 'SYSTEM', at: new Date() }]
      });
    } else if (job.status === 'AWAITING_APPROVAL' && !requiresApproval && order.status === 'CONFIRMED') {
      const previous = job.status;
      job.status = 'NOT_STARTED';
      addHistory(job, 'STAGE', previous, 'NOT_STARTED', null, 'Manual order verification approved; production may be started by Production staff.');
      await job.save();
    }
  }
  await syncOrderAggregate(order._id);
  return ManufacturingJob.find({ order: order._id }).sort({ createdAt: 1 });
}

function serializePublic(job) {
  return {
    _id: job._id,
    jobNumber: job.jobNumber,
    productSnapshot: job.productSnapshot,
    orderedQuantity: job.orderedQuantity,
    producedQuantity: job.producedQuantity,
    qualityPassedQuantity: job.qualityPassedQuantity,
    status: job.status,
    workflowSnapshot: job.workflowSnapshot,
    startedAt: job.startedAt,
    readyAt: job.readyAt,
    updatedAt: job.updatedAt,
    remainingQuantity: remainingQuantity(job)
  };
}

export async function publicManufacturingForOrder(orderId) {
  const jobs = await ManufacturingJob.find({ order: orderId }).sort({ createdAt: 1 });
  return jobs.map(serializePublic);
}

export async function listManufacturingJobs(params = {}) {
  const page = Math.max(Number(params.page) || 1, 1);
  const limit = Math.min(Math.max(Number(params.limit) || 30, 1), 100);
  const query = {};
  if (params.status && params.status !== 'ALL') query.status = params.status;
  if (params.q) {
    const pattern = new RegExp(String(params.q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const orders = await Order.find({ $or: [{ orderNumber: pattern }, { 'customerSnapshot.name': pattern }, { 'customerSnapshot.companyName': pattern }] }).select('_id');
    query.$or = [{ jobNumber: pattern }, { 'productSnapshot.name': pattern }, { order: { $in: orders.map((item) => item._id) } }];
  }
  const [jobs, total] = await Promise.all([
    ManufacturingJob.find(query).populate('order', 'orderNumber status paymentStatus manufacturingStatus customerSnapshot manualVerification cancellation').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    ManufacturingJob.countDocuments(query)
  ]);
  return { items: jobs, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
}

export async function getManufacturingJob(identifier) {
  const query = mongoose.isValidObjectId(identifier) ? { _id: identifier } : { jobNumber: String(identifier || '').trim().toUpperCase() };
  const job = await ManufacturingJob.findOne(query)
    .populate('order', 'orderNumber status paymentStatus manufacturingStatus shippingStatus customerSnapshot manualVerification cancellation')
    .populate('orderItem');
  if (!job) throw new ApiError(404, 'Manufacturing job not found.');
  return job;
}

export async function advanceManufacturingStage(identifier, staff, nextStage, note = '') {
  const job = await ManufacturingJob.findById(identifier);
  if (!job) throw new ApiError(404, 'Manufacturing job not found.');
  const order = await orderForJob(job);
  productionAllowed(order);
  const next = String(nextStage || '').trim().toUpperCase();
  if (!canEnterStage(job.status, next, job.workflowSnapshot)) throw new ApiError(409, `Stage must advance one step from ${job.status}.`);
  if (next === 'QUALITY_CHECK' && Number(job.producedQuantity) <= 0) throw new ApiError(409, 'Record produced quantity before entering quality check.');
  if (next === 'READY' && Number(job.qualityPassedQuantity) < Number(job.orderedQuantity)) {
    throw new ApiError(409, `Quality-passed quantity must reach ordered quantity (${job.orderedQuantity}) before marking READY.`);
  }
  const previous = job.status;
  job.status = next;
  if (!job.startedAt && next !== 'NOT_STARTED') job.startedAt = new Date();
  if (next === 'READY') job.readyAt = new Date();
  addHistory(job, 'STAGE', previous, next, staff, note || `Moved to ${next.replaceAll('_', ' ')}.`);
  await job.save();
  await syncOrderAggregate(order._id);
  return getManufacturingJob(job._id);
}

export async function recordProductionBatch(identifier, staff, quantity, note = '') {
  const job = await ManufacturingJob.findById(identifier);
  if (!job) throw new ApiError(404, 'Manufacturing job not found.');
  const order = await orderForJob(job);
  productionAllowed(order);
  if (!['IN_PRODUCTION', 'PROCESSING_JOINING', 'SHARPENING', 'QUALITY_CHECK'].includes(job.status)) {
    throw new ApiError(409, 'Production quantities can be recorded only after the job enters production.');
  }
  const amount = Number(quantity);
  if (!Number.isInteger(amount) || amount <= 0) throw new ApiError(400, 'Production batch quantity must be a positive whole number.');
  const maxTotal = allowedProductionTotal(job);
  if (job.producedQuantity + amount > maxTotal) {
    throw new ApiError(409, `This batch would exceed the currently required production total (${maxTotal}, including replacements for rejected pieces).`);
  }
  job.productionBatches.push({ quantity: amount, note, recordedBy: staff._id, recordedAt: new Date() });
  job.producedQuantity += amount;
  addHistory(job, 'PRODUCTION', String(job.producedQuantity - amount), String(job.producedQuantity), staff, note || 'Production batch recorded.', amount);
  await job.save();
  await syncOrderAggregate(order._id);
  return getManufacturingJob(job._id);
}

export async function recordQualityCheck(identifier, staff, passedQuantity, rejectedQuantity, note = '') {
  const job = await ManufacturingJob.findById(identifier);
  if (!job) throw new ApiError(404, 'Manufacturing job not found.');
  const order = await orderForJob(job);
  productionAllowed(order);
  if (job.status !== 'QUALITY_CHECK') throw new ApiError(409, 'Quality results can only be recorded during QUALITY CHECK.');
  const passed = Number(passedQuantity || 0);
  const rejected = Number(rejectedQuantity || 0);
  if (!Number.isInteger(passed) || !Number.isInteger(rejected) || passed < 0 || rejected < 0 || passed + rejected <= 0) {
    throw new ApiError(400, 'Passed/rejected quantities must be non-negative whole numbers and at least one must be recorded.');
  }
  if (passed + rejected > uninspectedQuantity(job)) throw new ApiError(409, 'Quality result exceeds the produced quantity waiting for inspection.');
  if (job.qualityPassedQuantity + passed > job.orderedQuantity) throw new ApiError(409, 'Passed quantity cannot exceed the ordered quantity.');
  job.qualityChecks.push({ passedQuantity: passed, rejectedQuantity: rejected, note, checkedBy: staff._id, checkedAt: new Date() });
  job.qualityPassedQuantity += passed;
  job.qualityRejectedQuantity += rejected;
  addHistory(job, 'QUALITY', null, 'CHECKED', staff, note || 'Quality check recorded.', passed + rejected);
  await job.save();
  await syncOrderAggregate(order._id);
  return getManufacturingJob(job._id);
}

export async function updateManufacturingNote(identifier, staff, internalNote = '') {
  const job = await ManufacturingJob.findById(identifier);
  if (!job) throw new ApiError(404, 'Manufacturing job not found.');
  job.internalNote = String(internalNote || '').trim();
  addHistory(job, 'NOTE', null, 'UPDATED', staff, 'Internal production note updated.');
  await job.save();
  return getManufacturingJob(job._id);
}
