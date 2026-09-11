import { ApiError } from '../utils/ApiError.js';
import { destroyAdminMedia, uploadAdminMedia } from '../services/media.service.js';
import { logAudit } from '../services/audit.service.js';

const allowedKinds = new Set(['product-image', 'hero-video', 'hero-poster', 'application-image']);

export async function adminUploadMedia(req, res) {
  const kind = String(req.body.kind || req.query.kind || 'product-image');
  if (!allowedKinds.has(kind)) throw new ApiError(400, 'Unsupported media kind.');
  const media = await uploadAdminMedia(req.file, kind);
  // Keep local-development media as /uploads/... so Vite can proxy it through the same
  // browser origin. Cloudinary URLs are already absolute and are left untouched.
  await logAudit(req, {
    action: 'MEDIA_UPLOADED', entityType: 'MEDIA', entityId: media.publicId,
    entityLabel: kind, newValue: { ...media, url: media.url }
  });
  res.status(201).json({ success: true, data: media });
}

export async function adminDestroyMedia(req, res) {
  const result = await destroyAdminMedia(req.body || {});
  await logAudit(req, { action: 'MEDIA_DELETED', entityType: 'MEDIA', entityId: result.publicId, entityLabel: result.publicId });
  res.json({ success: true, data: result });
}
