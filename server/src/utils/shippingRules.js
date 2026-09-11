export const SHIPMENT_STATUSES = [
  'READY_TO_SHIP',
  'SHIPPED',
  'IN_TRANSIT',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'FAILED',
  'RETURNED',
  'CANCELLED'
];

const TRANSITIONS = {
  READY_TO_SHIP: ['SHIPPED', 'CANCELLED'],
  SHIPPED: ['IN_TRANSIT', 'FAILED', 'RETURNED'],
  IN_TRANSIT: ['OUT_FOR_DELIVERY', 'FAILED', 'RETURNED'],
  OUT_FOR_DELIVERY: ['DELIVERED', 'FAILED', 'RETURNED'],
  FAILED: ['IN_TRANSIT', 'RETURNED'],
  DELIVERED: [],
  RETURNED: [],
  CANCELLED: []
};

export function canTransitionShipment(current, next) {
  return Boolean(TRANSITIONS[current]?.includes(next));
}

export function availableToShip(qualityPassed = 0, allocated = 0) {
  return Math.max(Number(qualityPassed || 0) - Number(allocated || 0), 0);
}

export function shipmentAllocationCounts(status) {
  return !['RETURNED', 'CANCELLED'].includes(status);
}

export function shipmentDispatched(status) {
  return ['SHIPPED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED', 'FAILED', 'RETURNED'].includes(status);
}

export function aggregateOrderShippingStatus(shipments = [], { availableQuantity = 0, orderedQuantity = 0, deliveredQuantity = 0 } = {}) {
  const active = shipments.filter((shipment) => shipment.status !== 'CANCELLED');
  if (Number(orderedQuantity) > 0 && Number(deliveredQuantity) >= Number(orderedQuantity)) return 'DELIVERED';
  if (!active.length) return Number(availableQuantity) > 0 ? 'READY_TO_SHIP' : 'NOT_READY';
  if (active.every((shipment) => shipment.status === 'RETURNED')) return Number(availableQuantity) > 0 ? 'READY_TO_SHIP' : 'RETURNED';
  if (active.some((shipment) => shipment.status === 'OUT_FOR_DELIVERY')) return 'OUT_FOR_DELIVERY';
  if (active.some((shipment) => shipment.status === 'IN_TRANSIT')) return 'IN_TRANSIT';
  if (active.some((shipment) => ['SHIPPED', 'DELIVERED'].includes(shipment.status))) return 'SHIPPED';
  if (active.some((shipment) => shipment.status === 'FAILED')) return 'FAILED';
  if (active.some((shipment) => shipment.status === 'READY_TO_SHIP') || Number(availableQuantity) > 0) return 'READY_TO_SHIP';
  return 'NOT_READY';
}
