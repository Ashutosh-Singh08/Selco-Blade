import { logAudit } from '../services/audit.service.js';
import {
  createAdminRefund,
  getAdminPaymentOrder,
  getCustomerPaymentSummary,
  handleRazorpayWebhook,
  listAdminPaymentOrders,
  reconcileAdminPaymentOrder,
  reconcileAdminRefund,
  reconcileCustomerPayment,
  retryAdminRefund,
  startCustomerPayment,
  verifyCustomerPayment
} from '../services/payment.service.js';

export async function postPaymentAttempt(req, res) {
  const result = await startCustomerPayment(req.user, req.params.identifier, req.body);
  res.status(201).json({ success: true, data: result });
}

export async function postPaymentVerify(req, res) {
  const result = await verifyCustomerPayment(req.user, req.params.identifier, req.body);
  res.json({ success: true, data: result });
}

export async function getPaymentSummary(req, res) {
  const result = await getCustomerPaymentSummary(req.auth.userId, req.params.identifier);
  res.json({ success: true, data: result });
}

export async function postPaymentReconcile(req, res) {
  const result = await reconcileCustomerPayment(req.auth.userId, req.params.identifier);
  res.json({ success: true, data: result });
}

export async function postWebhook(req, res) {
  const result = await handleRazorpayWebhook(req.body, req.headers);
  res.status(200).json({ success: true, data: result });
}

export async function adminListPayments(req, res) {
  const result = await listAdminPaymentOrders(req.query);
  res.json({ success: true, data: result.items, pagination: result.pagination });
}

export async function adminGetPaymentOrder(req, res) {
  const result = await getAdminPaymentOrder(req.params.identifier);
  res.json({ success: true, data: result });
}

export async function adminReconcilePaymentOrder(req, res) {
  const result = await reconcileAdminPaymentOrder(req.params.identifier);
  res.json({ success: true, data: result });
}

export async function adminCreateRefund(req, res) {
  const result = await createAdminRefund(req.params.identifier, req.user, req.body);
  await logAudit(req, { action: 'REFUND_INITIATED', entityType: 'REFUND', entityId: result.refund?._id || result._id || req.params.identifier, entityLabel: result.refund?.razorpayRefundId || req.params.identifier, newValue: result, note: req.body.reason || '' });
  res.status(201).json({ success: true, data: result });
}

export async function adminReconcileRefund(req, res) {
  const result = await reconcileAdminRefund(req.params.id);
  res.json({ success: true, data: result });
}

export async function adminRetryRefund(req, res) {
  const result = await retryAdminRefund(req.params.id);
  res.json({ success: true, data: result });
}
