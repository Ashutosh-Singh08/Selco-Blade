export const QUOTE_STATUSES = [
  'QUOTE_REQUESTED',
  'UNDER_REVIEW',
  'QUOTE_SENT',
  'CUSTOMER_ACCEPTED',
  'DECLINED',
  'EXPIRED',
  'CANCELLED'
];

const transitions = {
  QUOTE_REQUESTED: new Set(['UNDER_REVIEW', 'DECLINED', 'CANCELLED']),
  UNDER_REVIEW: new Set(['QUOTE_SENT', 'DECLINED', 'CANCELLED']),
  QUOTE_SENT: new Set(['QUOTE_SENT', 'CUSTOMER_ACCEPTED', 'DECLINED', 'EXPIRED']),
  CUSTOMER_ACCEPTED: new Set(),
  DECLINED: new Set(),
  EXPIRED: new Set(),
  CANCELLED: new Set()
};

export function canQuoteTransition(from, to) {
  return Boolean(transitions[from]?.has(to));
}

export function quoteIsExpired(quote, now = new Date()) {
  return quote?.status === 'QUOTE_SENT' && quote?.validUntil && new Date(quote.validUntil).getTime() <= now.getTime();
}

export function isQuoteLocked(quote) {
  return Boolean(quote?.lockedAt) || ['CUSTOMER_ACCEPTED', 'DECLINED', 'EXPIRED', 'CANCELLED'].includes(quote?.status);
}
