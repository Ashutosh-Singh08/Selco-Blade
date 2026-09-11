import { Router } from 'express';
import {
  adminDeclineQuote,
  adminGetQuote,
  adminListQuotes,
  adminPatchNotes,
  adminReviewQuote,
  adminSendQuote
} from '../controllers/quote.controller.js';
import { requireAuth, requireRoles } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth, requireRoles('SALES', 'SUPER_ADMIN'));
router.get('/', adminListQuotes);
router.get('/:identifier', adminGetQuote);
router.patch('/:id/review', adminReviewQuote);
router.patch('/:id/send', adminSendQuote);
router.patch('/:id/decline', adminDeclineQuote);
router.patch('/:id/notes', adminPatchNotes);
export default router;
