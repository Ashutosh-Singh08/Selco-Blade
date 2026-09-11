export const MANUFACTURING_STARTED = new Set(['MATERIAL_PREPARATION', 'IN_PRODUCTION', 'QUALITY_CHECK', 'READY']);
export const SHIPPED_STATUSES = new Set(['SHIPPED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED', 'RETURNED']);

export function determineVerification(items, orderSubtotal) {
  const reasons = [];
  for (const item of items) {
    const settings = item.product.largeOrderVerification || {};
    const qtyThreshold = Number(settings.quantityThreshold);
    const valueThreshold = Number(settings.orderValueThreshold);
    if (Number.isFinite(qtyThreshold) && qtyThreshold > 0 && item.quantity >= qtyThreshold) {
      reasons.push(`${item.product.name}: quantity ${item.quantity} reached verification threshold ${qtyThreshold}.`);
    }
    if (Number.isFinite(valueThreshold) && valueThreshold > 0 && orderSubtotal >= valueThreshold) {
      reasons.push(`${item.product.name}: order value reached verification threshold ${valueThreshold}.`);
    }
  }
  return { required: reasons.length > 0, reasons: [...new Set(reasons)] };
}

export function applyPaymentSuccessTransition(order, { byUser = null, byRole = 'SYSTEM', note = 'Payment marked successful.' } = {}) {
  if (order.status === 'CANCELLED') throw new Error('Cancelled orders cannot be marked paid.');
  const previousPayment = order.paymentStatus;
  order.paymentStatus = 'PAID';
  order.statusHistory.push({ kind: 'PAYMENT', from: previousPayment, to: 'PAID', note, byUser, byRole, at: new Date() });

  if (order.manualVerification?.required) {
    const previousOrder = order.status;
    order.status = 'AWAITING_VERIFICATION';
    order.manualVerification.status = 'PENDING';
    order.manufacturingStatus = 'AWAITING_APPROVAL';
    order.statusHistory.push({ kind: 'ORDER', from: previousOrder, to: 'AWAITING_VERIFICATION', note: 'Paid order requires Selco verification before manufacturing.', byUser, byRole, at: new Date() });
  } else {
    const previousOrder = order.status;
    order.status = 'CONFIRMED';
    order.manualVerification.status = 'NOT_REQUIRED';
    order.manufacturingStatus = 'NOT_STARTED';
    order.statusHistory.push({ kind: 'ORDER', from: previousOrder, to: 'CONFIRMED', note: 'Payment received; no manual large-order verification required.', byUser, byRole, at: new Date() });
  }
  return order;
}


export function orderProductionAuthorized(order) {
  if (!order || order.status !== 'CONFIRMED' || order.status === 'CANCELLED') return false;
  if (order.paymentStatus === 'PAID') return true;
  return order.sellerConfirmation?.status === 'CONFIRMED' && order.paymentTerms?.mode === 'PAY_LATER';
}

export function customerPaymentDisplay(order) {
  if (order?.paymentStatus === 'PAID') return 'PAID';
  if (order?.status === 'CONFIRMED' && order?.sellerConfirmation?.status === 'CONFIRMED' && order?.paymentTerms?.mode === 'PAY_LATER') return 'PAY_LATER';
  return order?.paymentStatus || 'PENDING';
}

export function customerCancellationOutcome(order) {
  if (SHIPPED_STATUSES.has(order.shippingStatus)) return { mode: 'BLOCKED_SHIPPED' };
  if (order.paymentStatus === 'PROCESSING') return { mode: 'BLOCKED_PAYMENT_PROCESSING' };
  if (order.status === 'CONFIRMED' && order.paymentTerms?.mode === 'PAY_LATER') {
    return { mode: 'ADMIN_REVIEW', refundRequired: false };
  }
  if (order.paymentStatus === 'PENDING' || order.paymentStatus === 'FAILED') {
    return { mode: 'IMMEDIATE', refundRequired: false };
  }
  if (order.paymentStatus === 'PAID') {
    if (MANUFACTURING_STARTED.has(order.manufacturingStatus)) return { mode: 'ADMIN_REVIEW', refundRequired: true };
    return { mode: 'IMMEDIATE', refundRequired: true };
  }
  if (['REFUNDED', 'PARTIALLY_REFUNDED'].includes(order.paymentStatus)) return { mode: 'BLOCKED_ALREADY_REFUNDED' };
  return { mode: 'ADMIN_REVIEW', refundRequired: order.paymentStatus === 'PAID' };
}
