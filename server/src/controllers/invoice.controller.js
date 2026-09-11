import { logAudit } from '../services/audit.service.js';
import {
  cancelInvoice,
  createManualInvoiceDraft,
  finalizeInvoice,
  getCustomerInvoice,
  getCustomerInvoiceForOrder,
  getInvoice,
  getInvoiceSettings,
  listBillingCustomers,
  listInvoices,
  saveBillingCustomer,
  updateInvoiceSettings,
  updateManualInvoiceDraft
} from '../services/invoice.service.js';
import { generateInvoicePdf } from '../services/invoicePdf.service.js';

function sendPdf(res, invoice) {
  const pdf = generateInvoicePdf(invoice.toObject ? invoice.toObject() : invoice);
  const safeName = (invoice.invoiceNumber || 'invoice-draft').replace(/[^A-Z0-9_-]/gi, '-');
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${safeName}.pdf"`);
  res.setHeader('Content-Length', String(pdf.length));
  res.end(pdf);
}

export async function adminGetInvoiceSettings(req, res) {
  res.json({ success: true, data: await getInvoiceSettings() });
}
export async function adminUpdateInvoiceSettings(req, res) {
  const data = await updateInvoiceSettings(req.user, req.body);
  await logAudit(req, { action: 'INVOICE_SETTINGS_UPDATED', entityType: 'SETTING', entityId: 'invoice-settings', entityLabel: 'Invoice Settings', newValue: data });
  res.json({ success: true, data });
}
export async function adminListInvoices(req, res) {
  const result = await listInvoices(req.query);
  res.json({ success: true, data: result.items, pagination: result.pagination });
}
export async function adminGetInvoice(req, res) {
  res.json({ success: true, data: await getInvoice(req.params.identifier) });
}
export async function adminCreateManualInvoice(req, res) {
  const invoice = await createManualInvoiceDraft(req.user, req.body);
  await logAudit(req, { action: 'INVOICE_DRAFT_CREATED', entityType: 'INVOICE', entityId: invoice._id, entityLabel: invoice.invoiceNumber || 'Draft invoice', newValue: { source: invoice.source, documentType: invoice.documentType, status: invoice.status, totals: invoice.totals } });
  res.status(201).json({ success: true, data: invoice });
}
export async function adminUpdateManualInvoice(req, res) {
  res.json({ success: true, data: await updateManualInvoiceDraft(req.params.id, req.user, req.body) });
}
export async function adminFinalizeInvoice(req, res) {
  const data = await finalizeInvoice(req.params.id, req.user);
  await logAudit(req, { action: 'INVOICE_FINALIZED', entityType: 'INVOICE', entityId: data._id, entityLabel: data.invoiceNumber, newValue: { status: data.status, invoiceNumber: data.invoiceNumber, totals: data.totals } });
  res.json({ success: true, data });
}
export async function adminCancelInvoice(req, res) {
  const data = await cancelInvoice(req.params.id, req.user, req.body.reason);
  await logAudit(req, { action: 'INVOICE_CANCELLED', entityType: 'INVOICE', entityId: data._id, entityLabel: data.invoiceNumber, newValue: { status: data.status }, note: req.body.reason || '' });
  res.json({ success: true, data });
}
export async function adminInvoicePdf(req, res) {
  sendPdf(res, await getInvoice(req.params.identifier));
}
export async function adminListBillingCustomers(req, res) {
  res.json({ success: true, data: await listBillingCustomers(req.query) });
}
export async function adminCreateBillingCustomer(req, res) {
  res.status(201).json({ success: true, data: await saveBillingCustomer(req.user, req.body) });
}
export async function adminUpdateBillingCustomer(req, res) {
  res.json({ success: true, data: await saveBillingCustomer(req.user, req.body, req.params.id) });
}
export async function myInvoices(req, res) {
  const result = await listInvoices(req.query, { customerId: req.user._id });
  res.json({ success: true, data: result.items, pagination: result.pagination });
}
export async function myInvoice(req, res) {
  res.json({ success: true, data: await getCustomerInvoice(req.user._id, req.params.identifier) });
}
export async function myInvoiceForOrder(req, res) {
  res.json({ success: true, data: await getCustomerInvoiceForOrder(req.user._id, req.params.orderIdentifier) });
}
export async function myInvoicePdf(req, res) {
  sendPdf(res, await getCustomerInvoice(req.user._id, req.params.identifier));
}
