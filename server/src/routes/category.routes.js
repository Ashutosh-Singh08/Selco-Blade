import { Router } from 'express';
import { getCategory, listCategories } from '../controllers/category.controller.js';
const router = Router();
router.get('/', listCategories);
router.get('/:identifier', getCategory);
export default router;
