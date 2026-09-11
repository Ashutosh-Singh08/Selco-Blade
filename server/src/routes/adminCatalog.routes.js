import { Router } from 'express';
import { requireAuth, requireRoles } from '../middleware/auth.js';
import {
  adminListCatalogProducts, adminGetCatalogProduct, adminCreateCatalogProduct, adminUpdateCatalogProduct, adminDeactivateCatalogProduct, adminSetCatalogProductStatus,
  adminListCategories, adminCreateCategory, adminUpdateCategory,
  adminListApplications, adminCreateApplication, adminUpdateApplication,
  adminListSpecifications, adminCreateSpecification, adminUpdateSpecification
} from '../controllers/adminCatalog.controller.js';

const router = Router();
router.use(requireAuth, requireRoles('SALES','SUPER_ADMIN'));
router.get('/products', adminListCatalogProducts);
router.get('/products/:identifier', adminGetCatalogProduct);
router.post('/products', adminCreateCatalogProduct);
router.patch('/products/:id', adminUpdateCatalogProduct);
router.patch('/products/:id/status', adminSetCatalogProductStatus);
router.delete('/products/:id', adminDeactivateCatalogProduct);
router.get('/categories', adminListCategories);
router.post('/categories', adminCreateCategory);
router.patch('/categories/:id', adminUpdateCategory);
router.get('/applications', adminListApplications);
router.post('/applications', adminCreateApplication);
router.patch('/applications/:id', adminUpdateApplication);
router.get('/specifications', adminListSpecifications);
router.post('/specifications', adminCreateSpecification);
router.patch('/specifications/:id', adminUpdateSpecification);
export default router;
