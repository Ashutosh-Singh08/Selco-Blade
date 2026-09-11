import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDatabase } from '../config/db.js';
import { Order } from '../models/Order.js';
import { syncManufacturingJobsForOrder } from '../services/manufacturing.service.js';

const connected = await connectDatabase(process.env.MONGODB_URI);
if (!connected) process.exit(1);

try {
  const orders = await Order.find({ paymentStatus: 'PAID', status: { $ne: 'CANCELLED' } }).select('_id orderNumber');
  let jobs = 0;
  for (const order of orders) {
    const synced = await syncManufacturingJobsForOrder(order._id);
    jobs += synced.length;
    console.log(`[manufacturing] synced ${order.orderNumber}: ${synced.length} job(s)`);
  }
  console.log(`[manufacturing] complete. ${orders.length} paid order(s), ${jobs} linked job record(s).`);
} catch (error) {
  console.error(`[manufacturing] ${error.message}`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
