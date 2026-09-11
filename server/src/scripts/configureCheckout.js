import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDatabase } from '../config/db.js';
import { Setting } from '../models/Setting.js';
import { ShippingRule } from '../models/ShippingRule.js';

const args = Object.fromEntries(process.argv.slice(2).map((arg) => {
  const clean = arg.replace(/^--/, '');
  const index = clean.indexOf('=');
  return index >= 0 ? [clean.slice(0, index), clean.slice(index + 1)] : [clean, 'true'];
}));

const sellerState = String(args['seller-state'] || '').trim();
const shipping = Number(args.shipping);
const gst = args.gst === undefined ? 18 : Number(args.gst);
const shippingTaxableRaw = String(args['gst-on-shipping'] ?? '').trim().toLowerCase();
const shippingTaxable = shippingTaxableRaw === 'true' ? true : shippingTaxableRaw === 'false' ? false : null;
const freeAbove = args['free-above'] === undefined ? null : Number(args['free-above']);
const freeQuantity = args['free-quantity'] === undefined ? null : Number(args['free-quantity']);

if (!sellerState || !Number.isFinite(shipping) || shipping < 0 || !Number.isFinite(gst) || gst < 0 || shippingTaxable === null) {
  console.error('Usage: npm run configure:checkout --workspace server -- --seller-state="Your State" --shipping=250 --gst-on-shipping=false [--gst=18] [--free-above=10000] [--free-quantity=50]');
  console.error('Use Selco-approved values. The script intentionally does not guess seller state or shipping policy.');
  process.exit(1);
}
if (freeAbove !== null && (!Number.isFinite(freeAbove) || freeAbove < 0)) {
  console.error('--free-above must be a non-negative number.');
  process.exit(1);
}
if (freeQuantity !== null && (!Number.isInteger(freeQuantity) || freeQuantity < 1)) {
  console.error('--free-quantity must be a whole number of at least 1.');
  process.exit(1);
}

const connected = await connectDatabase(process.env.MONGODB_URI);
if (!connected) process.exit(1);

try {
  await Setting.findOneAndUpdate(
    { key: 'commerce' },
    {
      $set: {
        value: {
          sellerState,
          gstRate: gst,
          shippingTaxable,
          currency: 'INR'
        }
      }
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  await ShippingRule.findOneAndUpdate(
    { code: 'DEFAULT_FLAT_RATE' },
    {
      $set: {
        name: 'Default paid shipping',
        type: 'FLAT_RATE',
        amount: shipping,
        currency: 'INR',
        priority: 100,
        status: 'ACTIVE',
        note: 'Configured default paid shipping charge.'
      }
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  if (freeAbove !== null) {
    await ShippingRule.findOneAndUpdate(
      { code: 'FREE_ABOVE_ORDER_VALUE' },
      { $set: { name: 'Free shipping by order value', type: 'FREE_ABOVE_ORDER_VALUE', minOrderValue: freeAbove, amount: null, currency: 'INR', priority: 10, status: 'ACTIVE', note: 'Configured free-shipping threshold by order value.' } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
  } else {
    await ShippingRule.updateOne({ code: 'FREE_ABOVE_ORDER_VALUE' }, { $set: { status: 'INACTIVE' } });
  }

  if (freeQuantity !== null) {
    await ShippingRule.findOneAndUpdate(
      { code: 'FREE_ABOVE_QUANTITY' },
      { $set: { name: 'Free shipping by quantity', type: 'FREE_ABOVE_QUANTITY', minQuantity: freeQuantity, amount: null, currency: 'INR', priority: 20, status: 'ACTIVE', note: 'Configured free-shipping threshold by total order quantity.' } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
  } else {
    await ShippingRule.updateOne({ code: 'FREE_ABOVE_QUANTITY' }, { $set: { status: 'INACTIVE' } });
  }

  console.log('[checkout] Milestone 6 checkout configuration saved.');
  console.log(`[checkout] Seller state: ${sellerState}`);
  console.log(`[checkout] GST: ${gst}%`);
  console.log(`[checkout] GST on shipping: ${shippingTaxable}`);
  console.log(`[checkout] Default shipping: INR ${shipping}`);
  if (freeAbove !== null) console.log(`[checkout] Free shipping above order value: INR ${freeAbove}`);
  if (freeQuantity !== null) console.log(`[checkout] Free shipping at total quantity: ${freeQuantity}`);
} catch (error) {
  console.error(`[checkout] ${error.message}`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
