import { logAudit } from '../services/audit.service.js';
import {
  cancelCustomerOrder,
  createOrderFromCart,
  getAdminOrder,
  getCustomerOrder,
  listAdminOrders,
  listCustomerOrders,
  previewCheckout,
  resolveCancellation,
  reviewManualVerification,
  applySellerOrderDecision,
  resendSellerOrderNotification
} from '../services/order.service.js';

export async function postCheckoutPreview(req, res) {
  const preview = await previewCheckout(req.user, req.body);
  res.json({ success: true, data: preview });
}

export async function postOrder(req, res) {
  const result = await createOrderFromCart(req.user, req.body);
  res.status(result.reused ? 200 : 201).json({ success: true, data: result.order, reused: result.reused });
}

export async function getMyOrders(req, res) {
  const orders = await listCustomerOrders(req.auth.userId);
  res.json({ success: true, data: orders });
}

export async function getMyOrder(req, res) {
  const order = await getCustomerOrder(req.auth.userId, req.params.identifier);
  res.json({ success: true, data: order });
}

export async function cancelMyOrder(req, res) {
  const order = await cancelCustomerOrder(req.auth.userId, req.params.identifier, req.body.reason);
  res.json({ success: true, data: order });
}

export async function adminListOrders(req, res) {
  const result = await listAdminOrders(req.query);
  res.json({ success: true, data: result.items, pagination: result.pagination });
}

export async function adminGetOrder(req, res) {
  const order = await getAdminOrder(req.params.identifier);
  res.json({ success: true, data: order });
}

export async function adminVerifyOrder(req, res) {
  const order = await reviewManualVerification(req.params.id, req.user, req.body.action, req.body.note);
  await logAudit(req, { action: `ORDER_VERIFICATION_${String(req.body.action || '').toUpperCase()}`, entityType: 'ORDER', entityId: order._id, entityLabel: order.orderNumber, newValue: { status: order.status, manualVerification: order.manualVerification }, note: req.body.note || '' });
  res.json({ success: true, data: order });
}

export async function adminResolveOrderCancellation(req, res) {
  const order = await resolveCancellation(req.params.id, req.user, req.body.decision, req.body.note);
  await logAudit(req, { action: `ORDER_CANCELLATION_${String(req.body.decision || '').toUpperCase()}`, entityType: 'ORDER', entityId: order._id, entityLabel: order.orderNumber, newValue: { status: order.status, cancellation: order.cancellation }, note: req.body.note || '' });
  res.json({ success: true, data: order });
}


export async function adminDecideOrder(req, res) {
  const order = await applySellerOrderDecision(req.params.id, req.user, req.body);
  await logAudit(req, {
    action: `ORDER_SELLER_${String(req.body.action || '').toUpperCase()}`,
    entityType: 'ORDER',
    entityId: order._id,
    entityLabel: order.orderNumber,
    newValue: { status: order.status, paymentStatus: order.paymentStatus, sellerConfirmation: order.sellerConfirmation, paymentTerms: order.paymentTerms },
    note: req.body.note || ''
  });
  res.json({ success: true, data: order });
}

export async function adminResendOrderNotification(req, res) {
  const result = await resendSellerOrderNotification(req.params.id);
  await logAudit(req, {
    action: 'ORDER_NOTIFICATION_RESENT',
    entityType: 'ORDER',
    entityId: result.order._id,
    entityLabel: result.order.orderNumber,
    newValue: { sellerNotification: result.order.sellerNotification }
  });
  res.json({ success: true, data: result.order, delivery: result.delivery });
}
