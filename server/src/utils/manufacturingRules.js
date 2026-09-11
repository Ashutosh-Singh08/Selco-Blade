export const PRODUCTION_STAGES = [
  'MATERIAL_PREPARATION',
  'IN_PRODUCTION',
  'PROCESSING_JOINING',
  'SHARPENING',
  'QUALITY_CHECK',
  'READY'
];

export function normalizedWorkflow(workflow = PRODUCTION_STAGES) {
  const requested = Array.isArray(workflow) && workflow.length ? workflow : PRODUCTION_STAGES;
  const unique = requested.filter((stage, index) => PRODUCTION_STAGES.includes(stage) && requested.indexOf(stage) === index);
  if (!unique.includes('IN_PRODUCTION')) unique.push('IN_PRODUCTION');
  if (!unique.includes('QUALITY_CHECK')) unique.push('QUALITY_CHECK');
  if (!unique.includes('READY')) unique.push('READY');
  return unique.sort((a, b) => PRODUCTION_STAGES.indexOf(a) - PRODUCTION_STAGES.indexOf(b));
}

export function nextConfiguredStage(current, workflow = PRODUCTION_STAGES) {
  if (current === 'AWAITING_APPROVAL' || current === 'CANCELLED' || current === 'READY') return null;
  const sequence = ['NOT_STARTED', ...normalizedWorkflow(workflow)];
  const index = sequence.indexOf(current);
  return index >= 0 && index < sequence.length - 1 ? sequence[index + 1] : null;
}

export function canEnterStage(current, next, workflow = PRODUCTION_STAGES) {
  return nextConfiguredStage(current, workflow) === next;
}

export function remainingQuantity(job) {
  return Math.max(Number(job.orderedQuantity || 0) - Number(job.qualityPassedQuantity || 0), 0);
}

export function uninspectedQuantity(job) {
  const inspected = Number(job.qualityPassedQuantity || 0) + Number(job.qualityRejectedQuantity || 0);
  return Math.max(Number(job.producedQuantity || 0) - inspected, 0);
}

export function allowedProductionTotal(job) {
  return Number(job.orderedQuantity || 0) + Number(job.qualityRejectedQuantity || 0);
}

export function aggregateManufacturingStatus(jobs = []) {
  if (!jobs.length) return 'NOT_STARTED';
  if (jobs.every((job) => job.status === 'CANCELLED')) return 'CANCELLED';
  if (jobs.every((job) => job.status === 'READY')) return 'READY';
  if (jobs.some((job) => job.status === 'QUALITY_CHECK')) return 'QUALITY_CHECK';
  if (jobs.some((job) => ['IN_PRODUCTION', 'PROCESSING_JOINING', 'SHARPENING'].includes(job.status))) return 'IN_PRODUCTION';
  if (jobs.some((job) => job.status === 'MATERIAL_PREPARATION')) return 'MATERIAL_PREPARATION';
  if (jobs.some((job) => job.status === 'READY')) return 'IN_PRODUCTION';
  if (jobs.some((job) => job.status === 'AWAITING_APPROVAL')) return 'AWAITING_APPROVAL';
  return 'NOT_STARTED';
}
