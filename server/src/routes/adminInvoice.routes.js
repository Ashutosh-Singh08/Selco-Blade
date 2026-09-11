import { Router } from 'express';
import {
  adminCancelInvoice,
  adminCreateBillingCustomer,
  adminCreateManualInvoice,
  adminFinalizeInvoice,
  adminGetInvoice,
  adminGetInvoiceSettings,
  adminInvoicePdf,
  adminListBillingCustomers,
  adminListInvoices,
  adminUpdateBillingCustomer,
  adminUpdateInvoiceSettings,
  adminUpdateManualInvoice
} from '../controllers/invoice.controller.js';
import { requireAuth, requireRoles } from '../middleware/auth.js';
const router = Router();
router.use(requireAuth, requireRoles('ACCOUNTS', 'SUPER_ADMIN'));
router.get('/settings', adminGetInvoiceSettings);
router.patch('/settings', adminUpdateInvoiceSettings);
router.get('/customers', adminListBillingCustomers);
router.post('/customers', adminCreateBillingCustomer);
router.patch('/customers/:id', adminUpdateBillingCustomer);
router.get('/', adminListInvoices);
router.post('/manual', adminCreateManualInvoice);
router.get('/:identifier/pdf', adminInvoicePdf);
router.get('/:identifier', adminGetInvoice);
router.patch('/:id/manual', adminUpdateManualInvoice);
router.post('/:id/finalize', adminFinalizeInvoice);
router.post('/:id/cancel', adminCancelInvoice);
export default router;
