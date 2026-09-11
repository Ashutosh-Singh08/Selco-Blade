import mongoose from 'mongoose';

export async function connectDatabase(uri) {
  if (!uri) {
    console.warn('[db] MONGODB_URI is not set. Database connection cannot be established.');
    return false;
  }

  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
    console.log(`[db] connected to ${mongoose.connection.name}`);
    return true;
  } catch (error) {
    console.error('[db] connection failed:', error.message);
    return false;
  }
}

export function getDatabaseState() {
  const labels = ['disconnected', 'connected', 'connecting', 'disconnecting'];
  return labels[mongoose.connection.readyState] ?? 'unknown';
}
