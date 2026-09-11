import { Router } from 'express';
import { getApplication, listApplications } from '../controllers/application.controller.js';

const router = Router();
router.get('/', listApplications);
router.get('/:identifier', getApplication);
export default router;
