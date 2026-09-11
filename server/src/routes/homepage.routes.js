import { Router } from 'express';
import { getHomepageSettings } from '../controllers/homepage.controller.js';
const router = Router();
router.get('/', getHomepageSettings);
export default router;
