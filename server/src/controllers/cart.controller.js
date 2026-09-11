import mongoose from 'mongoose';
import { Cart } from '../models/Cart.js';
import { Product } from '../models/Product.js';
import { ApiError } from '../utils/ApiError.js';

function isPurchasable(product) {
  return Boolean(
    product &&
    product.status === 'ACTIVE' &&
    (product.sellingMode === 'STANDARD' || product.sellingMode === 'BOTH') &&
    product.listedPrice?.amount !== null &&
    product.listedPrice?.amount !== undefined
  );
}

function primaryImage(product) {
  return product.images?.find((image) => image.isPrimary)?.url || product.images?.[0]?.url || null;
}

function normalizeRequestedQuantity(value, moq = 1) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || !Number.isInteger(numeric)) {
    throw new ApiError(400, 'Quantity must be a whole number.');
  }
  if (numeric < 1) throw new ApiError(400, 'Quantity must be at least 1.');
  return Math.max(numeric, Math.max(Number(moq) || 1, 1));
}

async function findPurchasableProduct(productId) {
  if (!mongoose.isValidObjectId(productId)) throw new ApiError(400, 'Invalid product id.');
  const product = await Product.findById(productId).populate('category', 'name slug status');
  if (!product) throw new ApiError(404, 'Product not found.');
  if (!isPurchasable(product)) throw new ApiError(409, 'This product is not currently available for direct purchase.');
  return product;
}

function snapshotFields(product) {
  return {
    unitPriceSnapshot: Number(product.listedPrice?.amount) || 0,
    currencySnapshot: product.listedPrice?.currency || 'INR',
    productUpdatedAtSnapshot: product.updatedAt || new Date()
  };
}

async function getOrCreateCart(userId) {
  return Cart.findOneAndUpdate(
    { user: userId },
    { $setOnInsert: { user: userId, items: [] } },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );
}

async function populatedCart(userId) {
  const cart = await Cart.findOne({ user: userId }).populate({
    path: 'items.product',
    populate: { path: 'category', select: 'name slug status' }
  });

  if (!cart) return { cart: null, items: [], invalidIds: [] };

  const validItems = [];
  const invalidIds = [];
  let needsMigrationSave = false;

  for (const item of cart.items) {
    if (!isPurchasable(item.product)) {
      if (item.product?._id) invalidIds.push(String(item.product._id));
      continue;
    }
    if (item.unitPriceSnapshot === null || item.unitPriceSnapshot === undefined) {
      Object.assign(item, snapshotFields(item.product));
      needsMigrationSave = true;
    }
    validItems.push(item);
  }

  if (validItems.length !== cart.items.length || needsMigrationSave) {
    cart.items = validItems.map((item) => ({
      product: item.product._id,
      quantity: item.quantity,
      unitPriceSnapshot: item.unitPriceSnapshot,
      currencySnapshot: item.currencySnapshot,
      productUpdatedAtSnapshot: item.productUpdatedAtSnapshot
    }));
    await cart.save();
  }

  return { cart, items: validItems, invalidIds };
}

function serializeItems(items) {
  return items.map((item) => {
    const product = item.product;
    const moq = Math.max(Number(product.moq) || 1, 1);
    const unitPrice = Number(product.listedPrice?.amount) || 0;
    const previousUnitPrice = Number(item.unitPriceSnapshot);
    const priceChanged = Number.isFinite(previousUnitPrice) && Math.abs(previousUnitPrice - unitPrice) > 0.0001;
    const productChanged = item.productUpdatedAtSnapshot && product.updatedAt
      ? new Date(product.updatedAt).getTime() !== new Date(item.productUpdatedAtSnapshot).getTime()
      : false;

    return {
      productId: String(product._id),
      slug: product.slug || String(product._id),
      name: product.name,
      category: product.category?.name || 'Industrial cutting product',
      categorySlug: product.category?.slug || '',
      sellingMode: product.sellingMode,
      unitPrice,
      previousUnitPrice: Number.isFinite(previousUnitPrice) ? previousUnitPrice : unitPrice,
      priceChanged,
      productChanged,
      currency: product.listedPrice?.currency || 'INR',
      moq,
      quantity: Math.max(Number(item.quantity) || moq, moq),
      image: primaryImage(product)
    };
  });
}

async function respondWithCart(req, res, status = 200) {
  const { items, invalidIds } = await populatedCart(req.auth.userId);
  res.status(status).json({
    success: true,
    data: {
      items: serializeItems(items),
      ...(invalidIds?.length ? { removedUnavailableProductIds: invalidIds } : {})
    }
  });
}

export async function getCart(req, res) {
  await respondWithCart(req, res);
}

export async function addCartItem(req, res) {
  const product = await findPurchasableProduct(req.body.productId);
  const quantity = normalizeRequestedQuantity(req.body.quantity, product.moq);
  const cart = await getOrCreateCart(req.auth.userId);

  const existing = cart.items.find((item) => String(item.product) === String(product._id));
  if (existing) {
    existing.quantity = Math.max(existing.quantity + quantity, product.moq);
    if (existing.unitPriceSnapshot === null || existing.unitPriceSnapshot === undefined) Object.assign(existing, snapshotFields(product));
  } else {
    cart.items.push({ product: product._id, quantity, ...snapshotFields(product) });
  }

  await cart.save();
  await respondWithCart(req, res, 201);
}

export async function updateCartItem(req, res) {
  const product = await findPurchasableProduct(req.params.productId);
  const quantity = normalizeRequestedQuantity(req.body.quantity, product.moq);
  const cart = await Cart.findOne({ user: req.auth.userId });
  if (!cart) throw new ApiError(404, 'Cart item not found.');

  const item = cart.items.find((entry) => String(entry.product) === String(product._id));
  if (!item) throw new ApiError(404, 'Cart item not found.');
  item.quantity = quantity;
  if (item.unitPriceSnapshot === null || item.unitPriceSnapshot === undefined) Object.assign(item, snapshotFields(product));
  await cart.save();
  await respondWithCart(req, res);
}

export async function removeCartItem(req, res) {
  if (!mongoose.isValidObjectId(req.params.productId)) throw new ApiError(400, 'Invalid product id.');
  const cart = await Cart.findOne({ user: req.auth.userId });
  if (!cart) {
    res.json({ success: true, data: { items: [] } });
    return;
  }

  cart.items = cart.items.filter((item) => String(item.product) !== String(req.params.productId));
  await cart.save();
  await respondWithCart(req, res);
}

export async function clearCart(req, res) {
  const cart = await Cart.findOne({ user: req.auth.userId });
  if (cart) {
    cart.items = [];
    await cart.save();
  }
  res.json({ success: true, data: { items: [] } });
}

export async function acceptCartPrices(req, res) {
  const { cart, items } = await populatedCart(req.auth.userId);
  if (!cart) {
    res.json({ success: true, data: { items: [] } });
    return;
  }
  cart.items = items.map((item) => ({
    product: item.product._id,
    quantity: item.quantity,
    ...snapshotFields(item.product)
  }));
  await cart.save();
  await respondWithCart(req, res);
}

export async function mergeGuestCart(req, res) {
  const guestItems = Array.isArray(req.body.items) ? req.body.items : [];
  if (guestItems.length > 100) throw new ApiError(400, 'Guest cart contains too many items.');

  const requestedByProduct = new Map();
  for (const item of guestItems) {
    const productId = String(item?.productId || '');
    if (!mongoose.isValidObjectId(productId)) continue;
    const quantity = Number(item?.quantity);
    if (!Number.isFinite(quantity) || !Number.isInteger(quantity) || quantity < 1) continue;
    requestedByProduct.set(productId, (requestedByProduct.get(productId) || 0) + quantity);
  }

  if (!requestedByProduct.size) {
    await respondWithCart(req, res);
    return;
  }

  const products = await Product.find({
    _id: { $in: [...requestedByProduct.keys()] },
    status: 'ACTIVE',
    sellingMode: { $in: ['STANDARD', 'BOTH'] },
    'listedPrice.amount': { $ne: null }
  });

  const cart = await getOrCreateCart(req.auth.userId);

  for (const product of products) {
    const incoming = Math.max(requestedByProduct.get(String(product._id)) || 0, product.moq || 1);
    const existing = cart.items.find((entry) => String(entry.product) === String(product._id));
    if (existing) {
      existing.quantity = Math.max(existing.quantity + incoming, product.moq || 1);
      if (existing.unitPriceSnapshot === null || existing.unitPriceSnapshot === undefined) Object.assign(existing, snapshotFields(product));
    } else {
      cart.items.push({ product: product._id, quantity: incoming, ...snapshotFields(product) });
    }
  }

  await cart.save();
  await respondWithCart(req, res);
}
