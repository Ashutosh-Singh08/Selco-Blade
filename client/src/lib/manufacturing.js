export const manufacturingJobStatusLabel = {
  AWAITING_APPROVAL: 'Awaiting approval',
  NOT_STARTED: 'Not started',
  MATERIAL_PREPARATION: 'Material preparation',
  IN_PRODUCTION: 'In production',
  PROCESSING_JOINING: 'Processing / jointing',
  SHARPENING: 'Sharpening',
  QUALITY_CHECK: 'Quality check',
  READY: 'Ready',
  CANCELLED: 'Cancelled'
};

export const manufacturingFlow = [
  'MATERIAL_PREPARATION',
  'IN_PRODUCTION',
  'PROCESSING_JOINING',
  'SHARPENING',
  'QUALITY_CHECK',
  'READY'
];

export function resolvedManufacturingFlow(workflow) {
  const filtered = Array.isArray(workflow) && workflow.length ? workflow.filter((stage) => manufacturingFlow.includes(stage)) : [...manufacturingFlow];
  for (const required of ['IN_PRODUCTION', 'QUALITY_CHECK', 'READY']) if (!filtered.includes(required)) filtered.push(required);
  return [...new Set(filtered)].sort((a, b) => manufacturingFlow.indexOf(a) - manufacturingFlow.indexOf(b));
}

export function nextManufacturingStage(status, workflow) {
  if (status === 'AWAITING_APPROVAL' || status === 'CANCELLED' || status === 'READY') return null;
  const flow = resolvedManufacturingFlow(workflow);
  if (status === 'NOT_STARTED') return flow[0] || null;
  const index = flow.indexOf(status);
  return index >= 0 && index < flow.length - 1 ? flow[index + 1] : null;
}

export function manufacturingProgress(status, workflow) {
  if (status === 'AWAITING_APPROVAL' || status === 'NOT_STARTED' || status === 'CANCELLED') return 0;
  const flow = resolvedManufacturingFlow(workflow);
  const index = flow.indexOf(status);
  return index < 0 ? 0 : Math.round(((index + 1) / flow.length) * 100);
}
