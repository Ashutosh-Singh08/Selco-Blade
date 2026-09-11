import { Router } from 'express';
import { createAddress, deleteAddress, listAddresses, updateAddress } from '../controllers/address.controller.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);
router.get('/', listAddresses);
router.post('/', createAddress);
router.patch('/:id', updateAddress);
router.delete('/:id', deleteAddress);
export default router;
