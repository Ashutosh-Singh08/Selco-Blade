import { logAudit } from '../services/audit.service.js';
import {
  acceptCustomerQuote,
  cancelCustomerQuote,
  createQuoteRequest,
  declineCustomerQuote,
  declineQuoteByAdmin,
  getAdminQuote,
  getCustomerQuote,
  listAdminQuotes,
  listCustomerQuotes,
  markQuoteUnderReview,
  sendQuote,
  updateAdminNotes
} from '../services/quote.service.js';

export async function postQuote(req, res) {
  const quote = await createQuoteRequest(req.user, req.body);
  res.status(201).json({ success: true, data: quote });
}

export async function getMyQuotes(req, res) {
  const quotes = await listCustomerQuotes(req.auth.userId);
  res.json({ success: true, data: quotes });
}

export async function getMyQuote(req, res) {
  const quote = await getCustomerQuote(req.auth.userId, req.params.identifier);
  res.json({ success: true, data: quote });
}

export async function acceptQuote(req, res) {
  const quote = await acceptCustomerQuote(req.auth.userId, req.params.identifier);
  res.json({ success: true, data: quote });
}

export async function declineQuote(req, res) {
  const quote = await declineCustomerQuote(req.auth.userId, req.params.identifier, req.body.note);
  res.json({ success: true, data: quote });
}

export async function cancelQuote(req, res) {
  const quote = await cancelCustomerQuote(req.auth.userId, req.params.identifier, req.body.note);
  res.json({ success: true, data: quote });
}

export async function adminListQuotes(req, res) {
  const result = await listAdminQuotes(req.query);
  res.json({ success: true, data: result.items, pagination: result.pagination });
}

export async function adminGetQuote(req, res) {
  const quote = await getAdminQuote(req.params.identifier);
  res.json({ success: true, data: quote });
}

export async function adminReviewQuote(req, res) {
  const quote = await markQuoteUnderReview(req.params.id, req.user, req.body.note);
  await logAudit(req, { action: 'QUOTE_UNDER_REVIEW', entityType: 'QUOTE', entityId: quote._id, entityLabel: quote.quoteNumber, newValue: { status: quote.status }, note: req.body.note || '' });
  res.json({ success: true, data: quote });
}

export async function adminSendQuote(req, res) {
  const quote = await sendQuote(req.params.id, req.user, req.body);
  await logAudit(req, { action: 'QUOTE_SENT', entityType: 'QUOTE', entityId: quote._id, entityLabel: quote.quoteNumber, newValue: { status: quote.status, commercial: quote.commercial, validUntil: quote.validUntil } });
  res.json({ success: true, data: quote });
}

export async function adminDeclineQuote(req, res) {
  const quote = await declineQuoteByAdmin(req.params.id, req.user, req.body.note);
  await logAudit(req, { action: 'QUOTE_DECLINED', entityType: 'QUOTE', entityId: quote._id, entityLabel: quote.quoteNumber, newValue: { status: quote.status }, note: req.body.note || '' });
  res.json({ success: true, data: quote });
}

export async function adminPatchNotes(req, res) {
  const quote = await updateAdminNotes(req.params.id, req.user, req.body.adminNotes);
  res.json({ success: true, data: quote });
}
