// Quarantine the imported demo record until the merchant corrects or archives it.
// Do not hide a real circular blade using the same URL after it has been edited.
export function published(product) {
  return product && product.status !== 'INACTIVE' && !(product.slug === 'circular-blade' && product.description === 'sdfasf');
}

export function publicListing(response) {
  const data = response.data.filter(published);
  if (data.length === response.data.length) return response;
  const { pagination } = response;
  const total = pagination.total - (response.data.length - data.length);
  return { data, pagination: { ...pagination, total, pages: Math.ceil(total / pagination.limit) } };
}

export function applicationMedia(item) {
  // These local-only paths were imported before persistent media hosting.
  if (/^\/uploads\/application-image-178893(6806148|6821443|6836008)-/.test(item.imageUrl)) {
    return { ...item, imageUrl:'' };
  }
  return item;
}

export function publicGroups(response) {
  return { ...response, data: response.data.filter(item => item.productCount > 0 && item.status !== 'INACTIVE').map(applicationMedia) };
}
