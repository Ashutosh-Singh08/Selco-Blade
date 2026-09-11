import 'dotenv/config';
import mongoose from 'mongoose';
import { createApp } from './app.js';
import { connectDatabase } from './config/db.js';
import { assertStartupEnvironment, deploymentStage } from './config/env.js';

const port = Number(process.env.PORT ?? 5000);

if (!process.env.JWT_SECRET && process.env.NODE_ENV !== 'production') {
  console.warn('[auth] JWT_SECRET is not set; using a local development fallback. Set JWT_SECRET before deployment.');
}
if (!process.env.OTP_SECRET && process.env.NODE_ENV !== 'production') {
  console.warn('[auth] OTP_SECRET is not set; development will fall back to JWT_SECRET/local OTP secret. Set a separate OTP_SECRET before deployment.');
}

try {
  assertStartupEnvironment();
} catch (error) {
  console.error('[config]', error.message);
  process.exit(1);
}

const connected = await connectDatabase(process.env.MONGODB_URI);
if (!connected) {
  console.error('[api] MongoDB connection failed. Server will not start.');
  process.exit(1);
}

const app = createApp();
const server = app.listen(port, () => {
  console.log(`[api] listening on http://localhost:${port} (${deploymentStage()})`);
});

let shuttingDown = false;
async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[api] ${signal} received; shutting down gracefully.`);
  server.close(async () => {
    try { await mongoose.connection.close(false); } catch (error) { console.error('[db] shutdown error:', error.message); }
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('unhandledRejection', (error) => console.error('[process] unhandled rejection:', error));
process.on('uncaughtException', (error) => { console.error('[process] uncaught exception:', error); shutdown('uncaughtException'); });
