export const quoteStatusLabel = {
  QUOTE_REQUESTED: 'Requested',
  UNDER_REVIEW: 'Under review',
  QUOTE_SENT: 'Quote sent',
  CUSTOMER_ACCEPTED: 'Accepted',
  DECLINED: 'Declined',
  EXPIRED: 'Expired',
  CANCELLED: 'Cancelled'
};

export function quoteRequestTypeLabel(type) {
  return type === 'BULK_PRICE' ? 'Bulk pricing' : 'Custom configuration';
}

export function quoteStatusClass(status) {
  return `quote-status status-${String(status || '').toLowerCase().replaceAll('_', '-')}`;
}

export function formatQuoteValue(spec) {
  if (!spec) return '—';
  if (spec.valueType === 'MEASUREMENT') {
    if (spec.value?.amount === undefined || spec.value?.amount === null) return '—';
    return `${spec.value.amount} ${spec.value.unit || spec.unit || ''}`.trim();
  }
  if (spec.valueType === 'BOOLEAN') return spec.value ? 'Yes' : 'No';
  return spec.value === undefined || spec.value === null || spec.value === '' ? '—' : String(spec.value);
}

export function formatQuoteDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}
