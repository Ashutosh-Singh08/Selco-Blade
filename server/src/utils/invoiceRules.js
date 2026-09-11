export const INVOICE_DOCUMENT_TYPES = ['TAX_INVOICE', 'PROFORMA_INVOICE'];
export const INVOICE_STATUSES = ['DRAFT', 'FINALIZED', 'CANCELLED'];
export const INVOICE_SOURCES = ['ONLINE_ORDER', 'MANUAL'];

export function cleanMoney(value) {
  const number = Number(value || 0);
  if (!Number.isFinite(number)) return 0;
  return Math.round((number + Number.EPSILON) * 100) / 100;
}

export function normalizeState(value = '') {
  return String(value || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

export function taxStructure(sellerState, placeOfSupplyState) {
  return normalizeState(sellerState) === normalizeState(placeOfSupplyState) ? 'CGST_SGST' : 'IGST';
}

export function calculateInvoiceTotals({ items = [], discount = 0, shippingCharge = 0, gstRate = 18, sellerState = '', placeOfSupplyState = '', gstOnShipping = false } = {}) {
  const normalizedItems = (items || []).map((item) => {
    const quantity = Math.max(Number(item.quantity || 0), 0);
    const rate = Math.max(Number(item.rate ?? item.unitPrice ?? 0), 0);
    return { ...item, quantity, rate, amount: cleanMoney(quantity * rate) };
  });
  const subtotal = cleanMoney(normalizedItems.reduce((sum, item) => sum + item.amount, 0));
  const safeDiscount = Math.min(Math.max(cleanMoney(discount), 0), subtotal);
  const safeShipping = Math.max(cleanMoney(shippingCharge), 0);
  const taxableAmount = cleanMoney(Math.max(subtotal - safeDiscount, 0) + (gstOnShipping ? safeShipping : 0));
  const rate = Math.max(Number(gstRate || 0), 0);
  const taxTotal = cleanMoney(taxableAmount * rate / 100);
  const structure = taxStructure(sellerState, placeOfSupplyState);
  const cgst = structure === 'CGST_SGST' ? cleanMoney(taxTotal / 2) : 0;
  const sgst = structure === 'CGST_SGST' ? cleanMoney(taxTotal - cgst) : 0;
  const igst = structure === 'IGST' ? taxTotal : 0;
  const grandTotalBeforeRounding = cleanMoney(subtotal - safeDiscount + safeShipping + taxTotal);
  const roundedGrandTotal = Math.round(grandTotalBeforeRounding);
  const rounding = cleanMoney(roundedGrandTotal - grandTotalBeforeRounding);
  return {
    items: normalizedItems,
    subtotal,
    discount: safeDiscount,
    shippingCharge: safeShipping,
    taxableAmount,
    gstRate: rate,
    structure,
    cgst,
    sgst,
    igst,
    taxTotal,
    rounding,
    grandTotal: cleanMoney(roundedGrandTotal)
  };
}

const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
function underHundred(n) {
  if (n < 20) return ones[n];
  return `${tens[Math.floor(n / 10)]}${n % 10 ? ` ${ones[n % 10]}` : ''}`;
}
function underThousand(n) {
  if (n < 100) return underHundred(n);
  return `${ones[Math.floor(n / 100)]} Hundred${n % 100 ? ` ${underHundred(n % 100)}` : ''}`;
}
export function amountInWordsINR(value) {
  let n = Math.round(Math.abs(Number(value || 0)));
  if (!Number.isFinite(n)) n = 0;
  if (n === 0) return 'Zero Rupees Only';
  const parts = [];
  const crore = Math.floor(n / 10000000); n %= 10000000;
  const lakh = Math.floor(n / 100000); n %= 100000;
  const thousand = Math.floor(n / 1000); n %= 1000;
  if (crore) parts.push(`${underThousand(crore)} Crore`);
  if (lakh) parts.push(`${underHundred(lakh)} Lakh`);
  if (thousand) parts.push(`${underHundred(thousand)} Thousand`);
  if (n) parts.push(underThousand(n));
  return `${parts.join(' ')} Rupees Only`;
}

export function invoicePrefix(documentType, settings) {
  return documentType === 'PROFORMA_INVOICE'
    ? String(settings?.numbering?.proformaPrefix || 'SEL-PI').trim().toUpperCase()
    : String(settings?.numbering?.taxInvoicePrefix || 'SEL-INV').trim().toUpperCase();
}

export function sanitizeInvoiceItem(item = {}) {
  return {
    description: String(item.description || '').trim(),
    detail: String(item.detail || '').trim(),
    hsnSac: String(item.hsnSac || '').trim(),
    quantity: Number(item.quantity || 0),
    unit: String(item.unit || 'pcs').trim() || 'pcs',
    rate: Number(item.rate ?? item.unitPrice ?? 0),
    productId: item.productId || null,
    productSku: String(item.productSku || '').trim()
  };
}
