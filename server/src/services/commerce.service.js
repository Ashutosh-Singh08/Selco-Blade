import { Setting } from '../models/Setting.js';
import { ShippingRule } from '../models/ShippingRule.js';
import { ApiError } from '../utils/ApiError.js';
import { calculateGst, roundMoney } from '../utils/commerceRules.js';

export { calculateGst, roundMoney };

export async function getCommerceConfiguration() {
  const setting = await Setting.findOne({ key: 'commerce' });
  const value = setting?.value || {};
  const sellerState = String(value.sellerState || '').trim();
  const gstRate = Number(value.gstRate);
  const shippingTaxable = value.shippingTaxable;

  const missing = [];
  if (!sellerState) missing.push('sellerState');
  if (!Number.isFinite(gstRate) || gstRate < 0) missing.push('gstRate');
  if (typeof shippingTaxable !== 'boolean') missing.push('shippingTaxable');

  if (missing.length) {
    throw new ApiError(503, 'Checkout configuration is incomplete.', {
      missing,
      hint: 'Configure seller state, GST and shipping settings in the Admin Console before accepting orders.'
    });
  }

  return {
    sellerState,
    gstRate,
    shippingTaxable,
    currency: String(value.currency || 'INR').toUpperCase(),
    orderNotificationEmail: String(value.orderNotificationEmail || process.env.ORDER_NOTIFICATION_EMAIL || '').trim()
  };
}

export async function calculateShipping({ subtotal, totalQuantity }) {
  const rules = await ShippingRule.find({ status: 'ACTIVE' }).sort({ priority: 1, createdAt: 1 });
  if (!rules.length) {
    throw new ApiError(503, 'Shipping rules are not configured.', {
      hint: 'Configure at least one active FLAT_RATE shipping rule.'
    });
  }

  const freeRules = rules.filter((rule) => rule.type !== 'FLAT_RATE');
  for (const rule of freeRules) {
    if (rule.type === 'FREE_ABOVE_ORDER_VALUE' && subtotal >= Number(rule.minOrderValue ?? Infinity)) {
      return {
        amount: 0,
        currency: rule.currency || 'INR',
        rule,
        reason: `Free shipping: order value reached ${rule.minOrderValue}.`
      };
    }
    if (rule.type === 'FREE_ABOVE_QUANTITY' && totalQuantity >= Number(rule.minQuantity ?? Infinity)) {
      return {
        amount: 0,
        currency: rule.currency || 'INR',
        rule,
        reason: `Free shipping: order quantity reached ${rule.minQuantity}.`
      };
    }
  }

  const flatRule = rules.find((rule) => rule.type === 'FLAT_RATE');
  if (!flatRule) {
    throw new ApiError(503, 'No paid-shipping fallback rule is configured.');
  }

  return {
    amount: roundMoney(flatRule.amount),
    currency: flatRule.currency || 'INR',
    rule: flatRule,
    reason: flatRule.note || 'Configured paid shipping rule applied.'
  };
}
