import { Router } from 'express';
import { adminDecideOrder, adminGetOrder, adminListOrders, adminResendOrderNotification, adminResolveOrderCancellation, adminVerifyOrder } from '../controllers/order.controller.js';
import { requireAuth, requireRoles } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth, requireRoles('SALES', 'SUPER_ADMIN'));
router.get('/', adminListOrders);
router.get('/:identifier', adminGetOrder);
router.patch('/:id/decision', adminDecideOrder);
router.post('/:id/resend-notification', adminResendOrderNotification);
router.patch('/:id/verification', adminVerifyOrder);
router.patch('/:id/cancellation', adminResolveOrderCancellation);
export default router;
