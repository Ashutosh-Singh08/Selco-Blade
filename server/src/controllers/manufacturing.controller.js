import { logAudit } from '../services/audit.service.js';
import {
  advanceManufacturingStage,
  getManufacturingJob,
  listManufacturingJobs,
  recordProductionBatch,
  recordQualityCheck,
  updateManufacturingNote
} from '../services/manufacturing.service.js';

export async function adminListManufacturing(req, res) {
  const result = await listManufacturingJobs(req.query);
  res.json({ success: true, data: result.items, pagination: result.pagination });
}

export async function adminGetManufacturing(req, res) {
  const job = await getManufacturingJob(req.params.identifier);
  res.json({ success: true, data: job });
}

export async function adminAdvanceManufacturing(req, res) {
  const job = await advanceManufacturingStage(req.params.id, req.user, req.body.stage, req.body.note);
  await logAudit(req, { action: 'MANUFACTURING_STATUS_CHANGED', entityType: 'MANUFACTURING_JOB', entityId: job._id, entityLabel: job.jobNumber, newValue: { status: job.status }, note: req.body.note || '' });
  res.json({ success: true, data: job });
}

export async function adminRecordProduction(req, res) {
  const job = await recordProductionBatch(req.params.id, req.user, req.body.quantity, req.body.note);
  await logAudit(req, { action: 'PRODUCTION_BATCH_RECORDED', entityType: 'MANUFACTURING_JOB', entityId: job._id, entityLabel: job.jobNumber, newValue: { producedQuantity: job.producedQuantity }, note: req.body.note || '' });
  res.json({ success: true, data: job });
}

export async function adminRecordQuality(req, res) {
  const job = await recordQualityCheck(req.params.id, req.user, req.body.passedQuantity, req.body.rejectedQuantity, req.body.note);
  await logAudit(req, { action: 'QUALITY_CHECK_RECORDED', entityType: 'MANUFACTURING_JOB', entityId: job._id, entityLabel: job.jobNumber, newValue: { qualityPassedQuantity: job.qualityPassedQuantity, qualityRejectedQuantity: job.qualityRejectedQuantity }, note: req.body.note || '' });
  res.json({ success: true, data: job });
}

export async function adminUpdateManufacturingNote(req, res) {
  const job = await updateManufacturingNote(req.params.id, req.user, req.body.internalNote);
  res.json({ success: true, data: job });
}
