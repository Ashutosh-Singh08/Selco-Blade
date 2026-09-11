import { Router } from 'express';
import { cancelMyOrder, getMyOrder, getMyOrders, postCheckoutPreview, postOrder } from '../controllers/order.controller.js';
import { requireAuth, requireRoles } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth, requireRoles('CUSTOMER'));
router.post('/checkout/preview', postCheckoutPreview);
router.post('/', postOrder);
router.get('/my', getMyOrders);
router.get('/my/:identifier', getMyOrder);
router.post('/my/:identifier/cancel', cancelMyOrder);
export default router;
