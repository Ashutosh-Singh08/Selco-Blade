import 'dotenv/config';
import { connectDatabase } from '../config/db.js';
import { syncPaidOrderInvoices } from '../services/invoice.service.js';

const connected = await connectDatabase(process.env.MONGODB_URI);
if (!connected) process.exit(1);
const result = await syncPaidOrderInvoices();
console.log(`[invoice-sync] scanned ${result.scanned} paid order(s); created ${result.created} missing invoice(s).`);
process.exit(0);
