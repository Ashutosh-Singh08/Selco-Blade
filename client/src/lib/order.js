export const orderStatusLabel = {
  PENDING: 'Awaiting seller confirmation',
  AWAITING_VERIFICATION: 'Awaiting verification',
  CONFIRMED: 'Confirmed',
  CANCELLED: 'Cancelled',
  COMPLETED: 'Completed'
};

export const paymentStatusLabel = {
  PENDING: 'Payment pending',
  PROCESSING: 'Payment processing',
  PAID: 'Paid',
  FAILED: 'Payment failed',
  REFUNDED: 'Refunded',
  PARTIALLY_REFUNDED: 'Partially refunded'
};

export const manufacturingStatusLabel = {
  NOT_STARTED: 'Not started',
  AWAITING_APPROVAL: 'Awaiting approval',
  MATERIAL_PREPARATION: 'Material preparation',
  IN_PRODUCTION: 'In production',
  QUALITY_CHECK: 'Quality check',
  READY: 'Ready',
  CANCELLED: 'Cancelled'
};

export const shippingStatusLabel = {
  NOT_READY: 'Not ready',
  READY_TO_SHIP: 'Ready to ship',
  SHIPPED: 'Shipped',
  IN_TRANSIT: 'In transit',
  OUT_FOR_DELIVERY: 'Out for delivery',
  DELIVERED: 'Delivered',
  FAILED: 'Delivery failed',
  RETURNED: 'Returned'
};

export function orderPaymentLabel(order) {
  if (order?.paymentStatus === 'PAID') return 'Paid';
  if (order?.status === 'CONFIRMED' && order?.sellerConfirmation?.status === 'CONFIRMED' && order?.paymentTerms?.mode === 'PAY_LATER') return 'Pay later';
  if (order?.paymentStatus === 'PROCESSING') return 'Payment processing';
  if (order?.paymentStatus === 'FAILED') return 'Payment failed';
  if (order?.paymentStatus === 'REFUNDED') return 'Refunded';
  if (order?.paymentStatus === 'PARTIALLY_REFUNDED') return 'Partially refunded';
  return 'Payment pending';
}

export function orderStatusClass(status) {
  return `order-status order-${String(status || '').toLowerCase().replaceAll('_', '-')}`;
}

export function formatOrderDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(date);
}

export function formatOrderSpec(spec) {
  const value = spec?.value;
  if (value === null || value === undefined || value === '') return '—';
  if (spec.valueType === 'BOOLEAN') return value ? 'Yes' : 'No';
  if (spec.valueType === 'MEASUREMENT' && typeof value === 'object') return `${value.amount ?? '—'} ${value.unit || spec.unit || ''}`.trim();
  return String(value);
}
