export const invoiceStatusLabel = { DRAFT: 'Draft', FINALIZED: 'Finalized', CANCELLED: 'Cancelled' };
export const invoiceTypeLabel = { TAX_INVOICE: 'Tax Invoice', PROFORMA_INVOICE: 'Proforma Invoice' };
export const invoiceSourceLabel = { ONLINE_ORDER: 'Online order', MANUAL: 'Manual / offline' };
export function invoiceStatusClass(status) { return `invoice-status invoice-${String(status || '').toLowerCase().replaceAll('_','-')}`; }
