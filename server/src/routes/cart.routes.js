import { Router } from 'express';
import {
  acceptCartPrices,
  addCartItem,
  clearCart,
  getCart,
  mergeGuestCart,
  removeCartItem,
  updateCartItem
} from '../controllers/cart.controller.js';
import { requireAuth, requireRoles } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth, requireRoles('CUSTOMER'));
router.get('/', getCart);
router.post('/items', addCartItem);
router.patch('/items/:productId', updateCartItem);
router.delete('/items/:productId', removeCartItem);
router.delete('/', clearCart);
router.post('/merge', mergeGuestCart);
router.post('/accept-prices', acceptCartPrices);
export default router;
