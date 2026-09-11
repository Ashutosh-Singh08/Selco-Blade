import { Router } from 'express';
import { requireAuth, requireRoles } from '../middleware/auth.js';
import { adminGetHomepageSettings, adminUpdateHomepageSettings } from '../controllers/homepage.controller.js';
const router = Router();
router.use(requireAuth, requireRoles('SALES', 'SUPER_ADMIN'));
router.get('/', adminGetHomepageSettings);
router.patch('/', adminUpdateHomepageSettings);
export default router;
