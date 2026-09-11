import { ApiError } from '../utils/ApiError.js';
import {
  createProduct,
  deactivateProduct,
  getProductByIdentifier,
  listProducts,
  purgeProductForDevelopment,
  updateProduct
} from '../services/product.service.js';

export async function getProducts(req, res) {
  const result = await listProducts(req.query);
  res.json({ success: true, data: result.items, pagination: result.pagination });
}

export async function getProduct(req, res) {
  const includeInactive = req.query.includeInactive === 'true';
  const product = await getProductByIdentifier(req.params.identifier, { includeInactive });
  res.json({ success: true, data: product });
}

export async function postProduct(req, res) {
  const { name, sellingMode } = req.body;
  if (!name) throw new ApiError(400, 'Product name is required.');
  if (!sellingMode) throw new ApiError(400, 'Product sellingMode is required.');

  const product = await createProduct(req.body);
  res.status(201).json({ success: true, data: product });
}

export async function patchProduct(req, res) {
  const product = await updateProduct(req.params.id, req.body);
  res.json({ success: true, data: product });
}

export async function deleteProduct(req, res) {
  const product = await deactivateProduct(req.params.id);
  res.json({
    success: true,
    message: 'Product deactivated instead of hard-deleted.',
    data: product
  });
}

export async function purgeProduct(req, res) {
  const result = await purgeProductForDevelopment(req.params.id);
  res.json({ success: true, data: result });
}
