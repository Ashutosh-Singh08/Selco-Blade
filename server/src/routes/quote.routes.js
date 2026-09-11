import { Router } from 'express';
import { acceptQuote, cancelQuote, declineQuote, getMyQuote, getMyQuotes, postQuote } from '../controllers/quote.controller.js';
import { requireAuth, requireRoles } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth, requireRoles('CUSTOMER'));
router.post('/', postQuote);
router.get('/my', getMyQuotes);
router.get('/my/:identifier', getMyQuote);
router.post('/my/:identifier/accept', acceptQuote);
router.post('/my/:identifier/decline', declineQuote);
router.post('/my/:identifier/cancel', cancelQuote);
export default router;
