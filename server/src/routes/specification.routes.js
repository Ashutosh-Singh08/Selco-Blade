import { Router } from 'express';
import { getSpecification, listSpecifications } from '../controllers/specification.controller.js';
const router = Router();
router.get('/', listSpecifications);
router.get('/:id', getSpecification);
export default router;
