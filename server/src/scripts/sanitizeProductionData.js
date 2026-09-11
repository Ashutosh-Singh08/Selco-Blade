import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDatabase } from '../config/db.js';
import { Product } from '../models/Product.js';
import { InvoiceSettings } from '../models/InvoiceSettings.js';
import { User } from '../models/User.js';
import { isPlaceholder } from '../config/env.js';

const apply = process.argv.includes('--apply');
const connected = await connectDatabase(process.env.MONGODB_URI);
if (!connected) process.exit(1);
try {
  const demoProducts = await Product.find({ sku: /^DEMO-/i }).select('_id sku name status');
  const invoice = await InvoiceSettings.findOne({ key: 'GLOBAL' });
  const suspiciousUsers = await User.find({ email: { $regex: /(@test\.|@example\.|\+test@|test@)/i } }).select('email role status');

  console.log(`[sanitize] Mode: ${apply ? 'APPLY' : 'DRY RUN'}`);
  console.log(`[sanitize] DEMO products: ${demoProducts.length}`);
  demoProducts.forEach((p) => console.log(`  - ${p.sku}: ${p.name} (${p.status})`));
  console.log(`[sanitize] Test-like users to REVIEW manually: ${suspiciousUsers.length}`);
  suspiciousUsers.forEach((u) => console.log(`  - ${u.email} (${u.role}/${u.status})`));

  const invoiceChanges = {};
  if (invoice && isPlaceholder(invoice.website)) invoiceChanges.website = '';
  if (invoice && isPlaceholder(invoice.email)) invoiceChanges.email = '';
  if (Object.keys(invoiceChanges).length) console.log(`[sanitize] Placeholder invoice settings: ${Object.keys(invoiceChanges).join(', ')}`);

  if (!apply) {
    console.log('\nNothing changed. Re-run with --apply to deactivate DEMO products and blank known placeholder invoice fields.');
    console.log('User accounts are NEVER deleted by this script. Review them in Admin → Settings & Staff / Customers.');
  } else {
    if (demoProducts.length) await Product.updateMany({ _id: { $in: demoProducts.map((p) => p._id) } }, { $set: { status: 'INACTIVE' } });
    if (invoice && Object.keys(invoiceChanges).length) { Object.assign(invoice, invoiceChanges); await invoice.save(); }
    console.log('[sanitize] Applied safe cleanup. No users, orders, quotes, invoices or payment records were deleted.');
  }
} finally {
  await mongoose.connection.close(false);
}
