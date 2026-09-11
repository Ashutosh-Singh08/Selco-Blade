export const shipmentStatusLabel = {
  READY_TO_SHIP: 'Ready to ship',
  SHIPPED: 'Shipped',
  IN_TRANSIT: 'In transit',
  OUT_FOR_DELIVERY: 'Out for delivery',
  DELIVERED: 'Delivered',
  FAILED: 'Delivery failed',
  RETURNED: 'Returned',
  CANCELLED: 'Cancelled'
};

export const shipmentNextStatuses = {
  READY_TO_SHIP: ['SHIPPED'],
  SHIPPED: ['IN_TRANSIT', 'FAILED', 'RETURNED'],
  IN_TRANSIT: ['OUT_FOR_DELIVERY', 'FAILED', 'RETURNED'],
  OUT_FOR_DELIVERY: ['DELIVERED', 'FAILED', 'RETURNED'],
  FAILED: ['IN_TRANSIT', 'RETURNED'],
  DELIVERED: [],
  RETURNED: [],
  CANCELLED: []
};

export function shipmentStatusClass(status) {
  return `shipment-status shipment-${String(status || '').toLowerCase().replaceAll('_', '-')}`;
}

export function customerShippingLabel(order) {
  const totals = order?.fulfillment?.totals;
  if (!totals) return null;
  if (totals.deliveredQuantity >= totals.orderedQuantity && totals.orderedQuantity > 0) return 'Delivered';
  if ((order.shipments || []).length > 0 && totals.deliveredQuantity < totals.orderedQuantity) {
    const dispatched = (order.shipments || []).some((shipment) => ['SHIPPED','IN_TRANSIT','OUT_FOR_DELIVERY','DELIVERED','FAILED','RETURNED'].includes(shipment.status));
    if (dispatched) return 'Partially shipped / in progress';
  }
  return null;
}
