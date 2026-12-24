import { applicationMedia, publicListing, publicGroups, published } from './catalogue';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');

export class ApiRequestError extends Error {
  constructor(message, status, payload) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.payload = payload;
  }
}

export async function apiFetch(path, options = {}) {
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    credentials: 'include',
    headers: {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...(options.headers || {})
    }
  });

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    throw new ApiRequestError(
      payload?.message || payload?.error || `Request failed with status ${response.status}`,
      response.status,
      payload
    );
  }

  return payload;
}

// Share simultaneous requests from navigation, page metadata and page content.
// Only public catalogue reads belong here. Never cache account or cart data.
const inFlight = new Map();
function readPublic(path) {
  if (!inFlight.has(path)) inFlight.set(path, apiFetch(path).finally(() => inFlight.delete(path)));
  return inFlight.get(path);
}

export function getCategories({ status = 'ACTIVE' } = {}) {
  const params = new URLSearchParams({ status });
  return readPublic(`/categories?${params}`);
}

export function getCategory(identifier) {
  return apiFetch(`/categories/${encodeURIComponent(identifier)}`);
}

export function getSpecifications(category) {
  const params = new URLSearchParams({ category });
  return apiFetch(`/specifications?${params}`);
}

export function getProducts(filters = {}) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') params.set(key, value);
  });
  params.set('storefront', '1');
  return readPublic(`/products?${params}`).then(publicListing);
}

export function getProduct(identifier) {
  return readPublic(`/products/${encodeURIComponent(identifier)}`).then(response => {
    if (!published(response.data)) throw new ApiRequestError('Product not found.', 404);
    return response;
  });
}

export function getApplications({ status = 'ACTIVE' } = {}) {
  const params = new URLSearchParams({ status });
  return readPublic(`/applications?${params}`).then(publicGroups);
}

export function getApplication(identifier) {
  return readPublic(`/applications/${encodeURIComponent(identifier)}`).then(response => {
    if (!response.data?.productCount) throw new ApiRequestError('Application not found.', 404);
    return { ...response, data:applicationMedia(response.data) };
  });
}

export function getCompanyProfile() { return readPublic('/company'); }

export function requestRegistrationOtp(email) { return apiFetch('/auth/register/request-otp', { method: 'POST', body: JSON.stringify({ email }) }); }
export function verifyRegistrationOtp(email, otp) { return apiFetch('/auth/register/verify-otp', { method: 'POST', body: JSON.stringify({ email, otp }) }); }
export function completeRegistration(data) { return apiFetch('/auth/register/complete', { method: 'POST', body: JSON.stringify(data) }); }
export function requestPasswordResetOtp(email) { return apiFetch('/auth/password-reset/request-otp', { method: 'POST', body: JSON.stringify({ email }) }); }
export function verifyPasswordResetOtp(email, otp) { return apiFetch('/auth/password-reset/verify-otp', { method: 'POST', body: JSON.stringify({ email, otp }) }); }
export function completePasswordReset(data) { return apiFetch('/auth/password-reset/complete', { method: 'POST', body: JSON.stringify(data) }); }

export function loginUser(data) {
  return apiFetch('/auth/login', { method: 'POST', body: JSON.stringify(data) });
}

export function logoutUser() {
  return apiFetch('/auth/logout', { method: 'POST' });
}

export function getCurrentUser() {
  return apiFetch('/auth/me');
}

export function updateProfile(data) {
  return apiFetch('/auth/profile', { method: 'PATCH', body: JSON.stringify(data) });
}

export function changePassword(data) {
  return apiFetch('/auth/password', { method: 'PATCH', body: JSON.stringify(data) });
}

export function getAddresses() {
  return apiFetch('/addresses');
}

export function createAddress(data) {
  return apiFetch('/addresses', { method: 'POST', body: JSON.stringify(data) });
}

export function updateAddress(id, data) {
  return apiFetch(`/addresses/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(data) });
}

export function deleteAddress(id) {
  return apiFetch(`/addresses/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function getCart() {
  return apiFetch('/cart');
}

export function addCartItem(productId, quantity) {
  return apiFetch('/cart/items', {
    method: 'POST',
    body: JSON.stringify({ productId, quantity })
  });
}

export function updateCartItem(productId, quantity) {
  return apiFetch(`/cart/items/${encodeURIComponent(productId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ quantity })
  });
}

export function removeCartItem(productId) {
  return apiFetch(`/cart/items/${encodeURIComponent(productId)}`, { method: 'DELETE' });
}

export function clearAccountCart() {
  return apiFetch('/cart', { method: 'DELETE' });
}

export function mergeGuestCart(items) {
  return apiFetch('/cart/merge', {
    method: 'POST',
    body: JSON.stringify({
      items: (items || []).map((item) => ({ productId: item.productId, quantity: item.quantity }))
    })
  });
}

export function createQuote(data) {
  return apiFetch('/quotes', { method: 'POST', body: JSON.stringify(data) });
}

export function getMyQuotes() {
  return apiFetch('/quotes/my');
}

export function getMyQuote(identifier) {
  return apiFetch(`/quotes/my/${encodeURIComponent(identifier)}`);
}

export function acceptMyQuote(identifier) {
  return apiFetch(`/quotes/my/${encodeURIComponent(identifier)}/accept`, { method: 'POST', body: JSON.stringify({}) });
}

export function declineMyQuote(identifier, note = '') {
  return apiFetch(`/quotes/my/${encodeURIComponent(identifier)}/decline`, { method: 'POST', body: JSON.stringify({ note }) });
}

export function cancelMyQuote(identifier, note = '') {
  return apiFetch(`/quotes/my/${encodeURIComponent(identifier)}/cancel`, { method: 'POST', body: JSON.stringify({ note }) });
}

export function getAdminQuotes(filters = {}) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') params.set(key, value);
  });
  return apiFetch(`/admin/quotes${params.size ? `?${params}` : ''}`);
}

export function getAdminQuote(identifier) {
  return apiFetch(`/admin/quotes/${encodeURIComponent(identifier)}`);
}

export function reviewAdminQuote(id, note = '') {
  return apiFetch(`/admin/quotes/${encodeURIComponent(id)}/review`, { method: 'PATCH', body: JSON.stringify({ note }) });
}

export function sendAdminQuote(id, data) {
  return apiFetch(`/admin/quotes/${encodeURIComponent(id)}/send`, { method: 'PATCH', body: JSON.stringify(data) });
}

export function declineAdminQuote(id, note = '') {
  return apiFetch(`/admin/quotes/${encodeURIComponent(id)}/decline`, { method: 'PATCH', body: JSON.stringify({ note }) });
}

export function updateAdminQuoteNotes(id, adminNotes) {
  return apiFetch(`/admin/quotes/${encodeURIComponent(id)}/notes`, { method: 'PATCH', body: JSON.stringify({ adminNotes }) });
}

export function acceptCurrentCartPrices() {
  return apiFetch('/cart/accept-prices', { method: 'POST', body: JSON.stringify({}) });
}

export function previewOrderCheckout(data) {
  return apiFetch('/orders/checkout/preview', { method: 'POST', body: JSON.stringify(data) });
}

export function createOrder(data) {
  return apiFetch('/orders', { method: 'POST', body: JSON.stringify(data) });
}

export function getMyOrders() {
  return apiFetch('/orders/my');
}

export function getMyOrder(identifier) {
  return apiFetch(`/orders/my/${encodeURIComponent(identifier)}`);
}

export function cancelMyOrder(identifier, reason = '') {
  return apiFetch(`/orders/my/${encodeURIComponent(identifier)}/cancel`, { method: 'POST', body: JSON.stringify({ reason }) });
}

export function getAdminOrders(filters = {}) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') params.set(key, value);
  });
  return apiFetch(`/admin/orders${params.size ? `?${params}` : ''}`);
}

export function getAdminOrder(identifier) {
  return apiFetch(`/admin/orders/${encodeURIComponent(identifier)}`);
}

export function verifyAdminOrder(id, action, note = '') {
  return apiFetch(`/admin/orders/${encodeURIComponent(id)}/verification`, { method: 'PATCH', body: JSON.stringify({ action, note }) });
}

export function resolveAdminOrderCancellation(id, decision, note = '') {
  return apiFetch(`/admin/orders/${encodeURIComponent(id)}/cancellation`, { method: 'PATCH', body: JSON.stringify({ decision, note }) });
}

export function decideAdminOrder(id, data) {
  return apiFetch(`/admin/orders/${encodeURIComponent(id)}/decision`, { method: 'PATCH', body: JSON.stringify(data) });
}

export function resendAdminOrderNotification(id) {
  return apiFetch(`/admin/orders/${encodeURIComponent(id)}/resend-notification`, { method: 'POST', body: JSON.stringify({}) });
}

export function getOrderPaymentSummary(identifier) {
  return apiFetch(`/payments/orders/${encodeURIComponent(identifier)}`);
}

export function startOrderPayment(identifier, clientRequestKey) {
  return apiFetch(`/payments/orders/${encodeURIComponent(identifier)}/attempts`, {
    method: 'POST',
    body: JSON.stringify({ clientRequestKey })
  });
}

export function verifyOrderPayment(identifier, response) {
  return apiFetch(`/payments/orders/${encodeURIComponent(identifier)}/verify`, {
    method: 'POST',
    body: JSON.stringify(response)
  });
}

export function reconcileOrderPayment(identifier) {
  return apiFetch(`/payments/orders/${encodeURIComponent(identifier)}/reconcile`, {
    method: 'POST',
    body: JSON.stringify({})
  });
}

export function getAdminPayments(filters = {}) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') params.set(key, value);
  });
  return apiFetch(`/admin/payments${params.size ? `?${params}` : ''}`);
}

export function getAdminPaymentOrder(identifier) {
  return apiFetch(`/admin/payments/orders/${encodeURIComponent(identifier)}`);
}

export function reconcileAdminOrderPayment(identifier) {
  return apiFetch(`/admin/payments/orders/${encodeURIComponent(identifier)}/reconcile`, {
    method: 'POST',
    body: JSON.stringify({})
  });
}

export function createAdminOrderRefund(identifier, data) {
  return apiFetch(`/admin/payments/orders/${encodeURIComponent(identifier)}/refunds`, {
    method: 'POST',
    body: JSON.stringify(data)
  });
}

export function reconcileAdminRefund(id) {
  return apiFetch(`/admin/payments/refunds/${encodeURIComponent(id)}/reconcile`, {
    method: 'POST',
    body: JSON.stringify({})
  });
}

export function retryAdminRefund(id) {
  return apiFetch(`/admin/payments/refunds/${encodeURIComponent(id)}/retry`, {
    method: 'POST',
    body: JSON.stringify({})
  });
}


export function getAdminManufacturing(filters = {}) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') params.set(key, value);
  });
  return apiFetch(`/admin/manufacturing${params.size ? `?${params}` : ''}`);
}

export function getAdminManufacturingJob(identifier) {
  return apiFetch(`/admin/manufacturing/${encodeURIComponent(identifier)}`);
}

export function advanceAdminManufacturingJob(id, stage, note = '') {
  return apiFetch(`/admin/manufacturing/${encodeURIComponent(id)}/stage`, { method: 'PATCH', body: JSON.stringify({ stage, note }) });
}

export function recordAdminProductionBatch(id, quantity, note = '') {
  return apiFetch(`/admin/manufacturing/${encodeURIComponent(id)}/production-batches`, { method: 'POST', body: JSON.stringify({ quantity, note }) });
}

export function recordAdminQualityCheck(id, passedQuantity, rejectedQuantity, note = '') {
  return apiFetch(`/admin/manufacturing/${encodeURIComponent(id)}/quality-checks`, { method: 'POST', body: JSON.stringify({ passedQuantity, rejectedQuantity, note }) });
}

export function updateAdminManufacturingNote(id, internalNote) {
  return apiFetch(`/admin/manufacturing/${encodeURIComponent(id)}/note`, { method: 'PATCH', body: JSON.stringify({ internalNote }) });
}

export function getAdminShippingOrders(filters = {}) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') params.set(key, value);
  });
  return apiFetch(`/admin/shipping/orders${params.size ? `?${params}` : ''}`);
}

export function getAdminShippingOrder(identifier) {
  return apiFetch(`/admin/shipping/orders/${encodeURIComponent(identifier)}`);
}

export function getAdminShipments(filters = {}) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') params.set(key, value);
  });
  return apiFetch(`/admin/shipping${params.size ? `?${params}` : ''}`);
}

export function getAdminShipment(identifier) {
  return apiFetch(`/admin/shipping/${encodeURIComponent(identifier)}`);
}

export function createAdminShipment(orderIdentifier, data) {
  return apiFetch(`/admin/shipping/orders/${encodeURIComponent(orderIdentifier)}/shipments`, {
    method: 'POST', body: JSON.stringify(data)
  });
}

export function updateAdminShipment(id, data) {
  return apiFetch(`/admin/shipping/${encodeURIComponent(id)}`, {
    method: 'PATCH', body: JSON.stringify(data)
  });
}

export function transitionAdminShipment(id, status, note = '') {
  return apiFetch(`/admin/shipping/${encodeURIComponent(id)}/status`, {
    method: 'PATCH', body: JSON.stringify({ status, note })
  });
}

async function apiBlob(path) {
  const response = await fetch(`${API_BASE}${path}`, { credentials: 'include' });
  if (!response.ok) {
    let payload = null;
    try { payload = await response.json(); } catch { payload = null; }
    throw new ApiRequestError(payload?.message || payload?.error || `Request failed with status ${response.status}`, response.status, payload);
  }
  return response.blob();
}

export function getAdminInvoiceSettings() { return apiFetch('/admin/invoices/settings'); }
export function updateAdminInvoiceSettings(data) { return apiFetch('/admin/invoices/settings', { method: 'PATCH', body: JSON.stringify(data) }); }
export function getAdminInvoices(filters = {}) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => { if (value !== undefined && value !== null && value !== '') params.set(key, value); });
  return apiFetch(`/admin/invoices${params.size ? `?${params}` : ''}`);
}
export function getAdminInvoice(identifier) { return apiFetch(`/admin/invoices/${encodeURIComponent(identifier)}`); }
export function createAdminManualInvoice(data) { return apiFetch('/admin/invoices/manual', { method: 'POST', body: JSON.stringify(data) }); }
export function updateAdminManualInvoice(id, data) { return apiFetch(`/admin/invoices/${encodeURIComponent(id)}/manual`, { method: 'PATCH', body: JSON.stringify(data) }); }
export function finalizeAdminInvoice(id) { return apiFetch(`/admin/invoices/${encodeURIComponent(id)}/finalize`, { method: 'POST', body: JSON.stringify({}) }); }
export function cancelAdminInvoice(id, reason) { return apiFetch(`/admin/invoices/${encodeURIComponent(id)}/cancel`, { method: 'POST', body: JSON.stringify({ reason }) }); }
export function getAdminBillingCustomers(q = '') { const p = new URLSearchParams(); if (q) p.set('q', q); return apiFetch(`/admin/invoices/customers${p.size ? `?${p}` : ''}`); }
export function createAdminBillingCustomer(data) { return apiFetch('/admin/invoices/customers', { method: 'POST', body: JSON.stringify(data) }); }
export function updateAdminBillingCustomer(id, data) { return apiFetch(`/admin/invoices/customers/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(data) }); }
export function getMyInvoices(filters = {}) {
  const params = new URLSearchParams(); Object.entries(filters).forEach(([k,v]) => { if (v !== undefined && v !== null && v !== '') params.set(k,v); });
  return apiFetch(`/invoices/my${params.size ? `?${params}` : ''}`);
}
export function getMyInvoiceForOrder(orderIdentifier) { return apiFetch(`/invoices/my/order/${encodeURIComponent(orderIdentifier)}`); }
export function getMyInvoice(identifier) { return apiFetch(`/invoices/my/${encodeURIComponent(identifier)}`); }
export function downloadAdminInvoicePdf(identifier) { return apiBlob(`/admin/invoices/${encodeURIComponent(identifier)}/pdf`); }
export function downloadMyInvoicePdf(identifier) { return apiBlob(`/invoices/my/${encodeURIComponent(identifier)}/pdf`); }
export async function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Milestone 11 — Admin Console
export function getAdminDashboard() { return apiFetch('/admin/dashboard'); }
export function searchAdmin(q) { const p = new URLSearchParams(); p.set('q', q); return apiFetch(`/admin/search?${p}`); }
export function getAdminCustomers(filters = {}) {
  const p = new URLSearchParams(); Object.entries(filters).forEach(([k,v]) => { if (v !== undefined && v !== null && v !== '') p.set(k,v); });
  return apiFetch(`/admin/customers${p.size ? `?${p}` : ''}`);
}
export function getAdminCustomer(id) { return apiFetch(`/admin/customers/${encodeURIComponent(id)}`); }
export function updateAdminCustomer(id, data) { return apiFetch(`/admin/customers/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(data) }); }
export function getAdminStaff() { return apiFetch('/admin/staff'); }
export function updateAdminStaff(id, data) { return apiFetch(`/admin/staff/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(data) }); }
export function getAdminCoreSettings() { return apiFetch('/admin/settings'); }
export function getAdminProductionReadiness(launch = false) { return apiFetch(`/admin/readiness${launch ? '?launch=true' : ''}`); }
export function updateAdminCommerceSettings(data) { return apiFetch('/admin/settings/commerce', { method: 'PATCH', body: JSON.stringify(data) }); }
export function createAdminShippingRule(data) { return apiFetch('/admin/settings/shipping-rules', { method: 'POST', body: JSON.stringify(data) }); }
export function updateAdminShippingRule(id, data) { return apiFetch(`/admin/settings/shipping-rules/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(data) }); }
export function getAdminOffers(filters = {}) { const p = new URLSearchParams(); Object.entries(filters).forEach(([k,v]) => { if (v !== undefined && v !== null && v !== '') p.set(k,v); }); return apiFetch(`/admin/offers${p.size ? `?${p}` : ''}`); }
export function createAdminOffer(data) { return apiFetch('/admin/offers', { method: 'POST', body: JSON.stringify(data) }); }
export function updateAdminOffer(id, data) { return apiFetch(`/admin/offers/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(data) }); }
export function getAdminAudit(filters = {}) { const p = new URLSearchParams(); Object.entries(filters).forEach(([k,v]) => { if (v !== undefined && v !== null && v !== '') p.set(k,v); }); return apiFetch(`/admin/audit${p.size ? `?${p}` : ''}`); }

export function getAdminCatalogProducts(filters = {}) { const p = new URLSearchParams(); Object.entries(filters).forEach(([k,v]) => { if (v !== undefined && v !== null && v !== '') p.set(k,v); }); return apiFetch(`/admin/catalog/products${p.size ? `?${p}` : ''}`); }
export function getAdminCatalogProduct(identifier) { return apiFetch(`/admin/catalog/products/${encodeURIComponent(identifier)}`); }
export function createAdminCatalogProduct(data) { return apiFetch('/admin/catalog/products', { method: 'POST', body: JSON.stringify(data) }); }
export function updateAdminCatalogProduct(id, data) { return apiFetch(`/admin/catalog/products/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(data) }); }
export function deactivateAdminCatalogProduct(id) { return apiFetch(`/admin/catalog/products/${encodeURIComponent(id)}`, { method: 'DELETE' }); }
export function setAdminCatalogProductStatus(id, status) { return apiFetch(`/admin/catalog/products/${encodeURIComponent(id)}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }); }
export function getAdminCatalogApplications(filters = {}) { const p = new URLSearchParams(); Object.entries(filters).forEach(([k,v]) => { if (v !== undefined && v !== null && v !== '') p.set(k,v); }); return apiFetch(`/admin/catalog/applications${p.size ? `?${p}` : ''}`); }
export function createAdminCatalogApplication(data) { return apiFetch('/admin/catalog/applications', { method: 'POST', body: JSON.stringify(data) }); }
export function updateAdminCatalogApplication(id, data) { return apiFetch(`/admin/catalog/applications/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(data) }); }
export function getAdminCatalogCategories(filters = {}) { const p = new URLSearchParams(); Object.entries(filters).forEach(([k,v]) => { if (v !== undefined && v !== null && v !== '') p.set(k,v); }); return apiFetch(`/admin/catalog/categories${p.size ? `?${p}` : ''}`); }
export function createAdminCatalogCategory(data) { return apiFetch('/admin/catalog/categories', { method: 'POST', body: JSON.stringify(data) }); }
export function updateAdminCatalogCategory(id, data) { return apiFetch(`/admin/catalog/categories/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(data) }); }
export function getAdminCatalogSpecifications(filters = {}) { const p = new URLSearchParams(); Object.entries(filters).forEach(([k,v]) => { if (v !== undefined && v !== null && v !== '') p.set(k,v); }); return apiFetch(`/admin/catalog/specifications${p.size ? `?${p}` : ''}`); }
export function createAdminCatalogSpecification(data) { return apiFetch('/admin/catalog/specifications', { method: 'POST', body: JSON.stringify(data) }); }
export function updateAdminCatalogSpecification(id, data) { return apiFetch(`/admin/catalog/specifications/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(data) }); }


// Milestone 11.3 — storefront content and media
export function getHomepageSettings() { return apiFetch('/homepage'); }
export function getAdminHomepageSettings() { return apiFetch('/admin/homepage'); }
export function updateAdminHomepageSettings(data) { return apiFetch('/admin/homepage', { method: 'PATCH', body: JSON.stringify(data) }); }
export function uploadAdminMedia(file, kind = 'product-image') {
  const body = new FormData(); body.append('file', file); body.append('kind', kind);
  return apiFetch('/admin/media/upload', { method: 'POST', body });
}
export function deleteAdminMedia(publicId, resourceType = 'image') {
  return apiFetch('/admin/media', { method: 'DELETE', body: JSON.stringify({ publicId, resourceType }) });
}
