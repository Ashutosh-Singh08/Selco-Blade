export function productPrice(product) {
  return product?.listedPrice?.amount ?? null;
}

export function productCategoryName(product) {
  return product?.category?.name || 'Industrial cutting';
}

export function productCategorySlug(product) {
  return product?.category?.slug || '';
}

export function canPurchase(product) {
  return Boolean(
    product &&
    ['STANDARD', 'BOTH'].includes(product.sellingMode) &&
    Number.isFinite(productPrice(product))
  );
}

export function canRequestQuote(product) {
  return Boolean(product && ['CUSTOM', 'BOTH'].includes(product.sellingMode));
}

export function primaryImage(product) {
  const images = product?.images || [];
  return images.find((image) => image.isPrimary) || images[0] || null;
}

export function visualTypeForProduct(product) {
  const haystack = `${product?.name || ''} ${productCategoryName(product)}`.toLowerCase();
  if (haystack.includes('hardware')) return 'hardware';
  if (haystack.includes('round') || haystack.includes('circular')) return 'hardware';
  if (product?.sellingMode === 'CUSTOM') return 'loop';
  if (haystack.includes('edge')) return 'edge';
  return 'band';
}

export function formatSpecificationValue(spec) {
  if (!spec) return '—';
  const value = spec.value;

  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'object' && 'amount' in value) {
    return `${value.amount}${value.unit ? ` ${value.unit}` : ''}`;
  }
  return String(value);
}

export function firstBulkQuantity(product) {
  const values = product?.bulkPricing?.quantityThresholds || [];
  return values.length ? Math.min(...values) : null;
}
