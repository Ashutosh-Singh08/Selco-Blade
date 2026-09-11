export function roundMoney(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

function normalizeState(value) {
  return String(value || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

export function calculateGst({ subtotal, discount = 0, shippingCharge, shippingState, configuration }) {
  const productTaxable = Math.max(Number(subtotal) - Number(discount || 0), 0);
  const shippingTaxableAmount = configuration.shippingTaxable ? Number(shippingCharge || 0) : 0;
  const taxableAmount = roundMoney(productTaxable + shippingTaxableAmount);
  const taxTotal = roundMoney(taxableAmount * (configuration.gstRate / 100));
  const intraState = normalizeState(configuration.sellerState) === normalizeState(shippingState);

  let cgst = 0;
  let sgst = 0;
  let igst = 0;
  if (intraState) {
    cgst = roundMoney(taxTotal / 2);
    sgst = roundMoney(taxTotal - cgst);
  } else {
    igst = taxTotal;
  }

  return {
    taxableAmount,
    gstRate: configuration.gstRate,
    cgst,
    sgst,
    igst,
    taxTotal,
    structure: intraState ? 'CGST_SGST' : 'IGST',
    sellerState: configuration.sellerState,
    placeOfSupplyState: String(shippingState || '').trim(),
    shippingTaxable: configuration.shippingTaxable
  };
}
