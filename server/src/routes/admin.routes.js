import { Router } from 'express';
import { requireAuth, requireRoles } from '../middleware/auth.js';
import {
  adminDashboard, adminSearch, adminListCustomers, adminGetCustomer, adminUpdateCustomer,
  adminListStaff, adminUpdateStaff,
  adminGetSettings, adminProductionReadiness, adminUpdateCommerceSettings, adminCreateShippingRule, adminUpdateShippingRule,
  adminListOffers, adminCreateOffer, adminUpdateOffer, adminListAudit
} from '../controllers/admin.controller.js';

const router = Router();
router.use(requireAuth);
router.get('/dashboard', requireRoles('SALES','PRODUCTION','ACCOUNTS','SHIPPING','SUPER_ADMIN'), adminDashboard);
router.get('/search', requireRoles('SALES','PRODUCTION','ACCOUNTS','SHIPPING','SUPER_ADMIN'), adminSearch);
router.get('/customers', requireRoles('SALES','SUPER_ADMIN'), adminListCustomers);
router.get('/customers/:id', requireRoles('SALES','SUPER_ADMIN'), adminGetCustomer);
router.patch('/customers/:id', requireRoles('SALES','SUPER_ADMIN'), adminUpdateCustomer);
router.get('/staff', requireRoles('SUPER_ADMIN'), adminListStaff);
router.patch('/staff/:id', requireRoles('SUPER_ADMIN'), adminUpdateStaff);
router.get('/settings', requireRoles('SUPER_ADMIN'), adminGetSettings);
router.get('/readiness', requireRoles('SUPER_ADMIN'), adminProductionReadiness);
router.patch('/settings/commerce', requireRoles('SUPER_ADMIN'), adminUpdateCommerceSettings);
router.post('/settings/shipping-rules', requireRoles('SUPER_ADMIN'), adminCreateShippingRule);
router.patch('/settings/shipping-rules/:id', requireRoles('SUPER_ADMIN'), adminUpdateShippingRule);
router.get('/offers', requireRoles('SALES','SUPER_ADMIN'), adminListOffers);
router.post('/offers', requireRoles('SALES','SUPER_ADMIN'), adminCreateOffer);
router.patch('/offers/:id', requireRoles('SALES','SUPER_ADMIN'), adminUpdateOffer);
router.get('/audit', requireRoles('SUPER_ADMIN'), adminListAudit);
export default router;
