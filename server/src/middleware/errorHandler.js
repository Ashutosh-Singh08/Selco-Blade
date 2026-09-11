import { ApiError } from '../utils/ApiError.js';

export function notFound(req, res) {
  res.status(404).json({ success: false, error: 'Route not found', requestId: req.requestId });
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  const production = process.env.NODE_ENV === 'production';

  if (error instanceof ApiError) {
    const serverFailure = error.status >= 500;
    const safeDetails = !serverFailure || !production ? error.details : undefined;
    const safeMessage = serverFailure && production ? 'Service temporarily unavailable.' : error.message;
    res.status(error.status).json({ success: false, error: safeMessage, ...(safeDetails ? { details: safeDetails } : {}), requestId: req.requestId });
    return;
  }

  if (error?.name === 'MulterError') {
    res.status(400).json({ success: false, error: error.code === 'LIMIT_FILE_SIZE' ? 'Uploaded file is too large.' : 'Media upload failed.', requestId: req.requestId });
    return;
  }

  if (error?.name === 'ValidationError') {
    res.status(400).json({ success: false, error: 'Validation failed', details: Object.values(error.errors ?? {}).map((item) => item.message), requestId: req.requestId });
    return;
  }

  if (error?.name === 'CastError') {
    res.status(400).json({ success: false, error: `Invalid ${error.path}.`, requestId: req.requestId });
    return;
  }

  if (error?.code === 11000) {
    const fields = Object.keys(error.keyPattern ?? error.keyValue ?? {});
    res.status(409).json({ success: false, error: fields.length ? `Duplicate value for: ${fields.join(', ')}` : 'Duplicate value.', requestId: req.requestId });
    return;
  }

  console.error(`[${req.requestId || 'no-request-id'}]`, error);
  res.status(500).json({ success: false, error: 'Internal server error', requestId: req.requestId });
}
