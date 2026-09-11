import { Router } from 'express';
import {
  adminAdvanceManufacturing,
  adminGetManufacturing,
  adminListManufacturing,
  adminRecordProduction,
  adminRecordQuality,
  adminUpdateManufacturingNote
} from '../controllers/manufacturing.controller.js';
import { requireAuth, requireRoles } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth, requireRoles('PRODUCTION', 'SUPER_ADMIN'));
router.get('/', adminListManufacturing);
router.get('/:identifier', adminGetManufacturing);
router.patch('/:id/stage', adminAdvanceManufacturing);
router.post('/:id/production-batches', adminRecordProduction);
router.post('/:id/quality-checks', adminRecordQuality);
router.patch('/:id/note', adminUpdateManufacturingNote);
export default router;
