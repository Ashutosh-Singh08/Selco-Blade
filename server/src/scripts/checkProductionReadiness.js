import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDatabase } from '../config/db.js';
import { getProductionReadiness } from '../services/readiness.service.js';

const launch = process.argv.includes('--launch');
const connected = await connectDatabase(process.env.MONGODB_URI);
if (!connected) process.exit(1);
try {
  const result = await getProductionReadiness({ launch });
  console.log(`\nSELCO production readiness${launch ? ' (launch mode)' : ''}`);
  console.log('='.repeat(58));
  for (const check of result.checks) {
    const mark = check.ok ? 'PASS' : check.severity === 'error' ? 'FAIL' : 'WARN';
    console.log(`${mark.padEnd(5)} ${check.name}: ${check.ok ? 'Configured' : check.message}`);
    if (!check.ok && check.details) console.log(`      ${JSON.stringify(check.details)}`);
  }
  console.log('='.repeat(58));
  console.log(`Errors: ${result.summary.errors} | Warnings: ${result.summary.warnings}`);
  console.log(result.ready ? 'Core production checks passed.' : 'Production is not ready. Fix FAIL items first.');
  if (launch && !result.launchReady) console.log('Launch mode requires all WARN items to be reviewed/resolved as well.');
  process.exitCode = result.ready && (!launch || result.launchReady) ? 0 : 1;
} finally {
  await mongoose.connection.close(false);
}
