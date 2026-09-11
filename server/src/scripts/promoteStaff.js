import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDatabase } from '../config/db.js';
import { User } from '../models/User.js';

const args = Object.fromEntries(process.argv.slice(2).map((arg) => {
  const clean = arg.replace(/^--/, '');
  const index = clean.indexOf('=');
  return index >= 0 ? [clean.slice(0, index), clean.slice(index + 1)] : [clean, 'true'];
}));

const email = String(args.email || '').trim().toLowerCase();
const role = String(args.role || 'SALES').trim().toUpperCase();
const allowed = ['SALES', 'PRODUCTION', 'ACCOUNTS', 'SHIPPING', 'SUPER_ADMIN'];

if (!email) {
  console.error('Usage: npm run promote:staff -- --email=user@example.com --role=SALES|PRODUCTION|ACCOUNTS|SHIPPING|SUPER_ADMIN');
  process.exit(1);
}
if (!allowed.includes(role)) {
  console.error(`Role must be one of: ${allowed.join(', ')}`);
  process.exit(1);
}

const connected = await connectDatabase(process.env.MONGODB_URI);
if (!connected) process.exit(1);

try {
  const user = await User.findOne({ email });
  if (!user) throw new Error(`No user found for ${email}. Register that account first.`);
  user.role = role;
  await user.save();
  console.log(`[staff] ${email} promoted to ${role}.`);
  console.log('[staff] Refresh the browser (or sign out/in) so the frontend reloads the role.');
} catch (error) {
  console.error(`[staff] ${error.message}`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
