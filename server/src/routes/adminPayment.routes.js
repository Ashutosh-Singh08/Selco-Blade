import { Router } from 'express';
import {
  adminCreateRefund,
  adminGetPaymentOrder,
  adminListPayments,
  adminReconcilePaymentOrder,
  adminReconcileRefund,
  adminRetryRefund
} from '../controllers/payment.controller.js';
import { requireAuth, requireRoles } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth, requireRoles('ACCOUNTS', 'SUPER_ADMIN'));
router.get('/', adminListPayments);
router.get('/orders/:identifier', adminGetPaymentOrder);
router.post('/orders/:identifier/reconcile', adminReconcilePaymentOrder);
router.post('/orders/:identifier/refunds', adminCreateRefund);
router.post('/refunds/:id/reconcile', adminReconcileRefund);
router.post('/refunds/:id/retry', adminRetryRefund);
export default router;
