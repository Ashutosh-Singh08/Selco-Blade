import { Router } from 'express';
import { getPaymentSummary, postPaymentAttempt, postPaymentReconcile, postPaymentVerify } from '../controllers/payment.controller.js';
import { requireAuth, requireRoles } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth, requireRoles('CUSTOMER'));
router.get('/orders/:identifier', getPaymentSummary);
router.post('/orders/:identifier/attempts', postPaymentAttempt);
router.post('/orders/:identifier/verify', postPaymentVerify);
router.post('/orders/:identifier/reconcile', postPaymentReconcile);
export default router;
