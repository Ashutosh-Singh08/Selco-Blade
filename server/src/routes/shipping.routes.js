import { Router } from 'express';
import {
  adminCreateShipment,
  adminGetShipment,
  adminGetShippingOrder,
  adminListShipments,
  adminListShippingOrders,
  adminTransitionShipment,
  adminUpdateShipment
} from '../controllers/shipping.controller.js';
import { requireAuth, requireRoles } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth, requireRoles('SHIPPING', 'SUPER_ADMIN'));
router.get('/', adminListShipments);
router.get('/orders', adminListShippingOrders);
router.get('/orders/:identifier', adminGetShippingOrder);
router.post('/orders/:identifier/shipments', adminCreateShipment);
router.get('/:identifier', adminGetShipment);
router.patch('/:id', adminUpdateShipment);
router.patch('/:id/status', adminTransitionShipment);
export default router;
