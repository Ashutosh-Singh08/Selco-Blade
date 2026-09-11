import { Router } from 'express';
import multer from 'multer';
import { requireAuth, requireRoles } from '../middleware/auth.js';
import { adminDestroyMedia, adminUploadMedia } from '../controllers/media.controller.js';
import { ApiError } from '../utils/ApiError.js';
import { mediaUploadLimiter } from '../middleware/rateLimit.js';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 35 * 1024 * 1024 },
  fileFilter(req, file, callback) {
    const allowed = ['image/jpeg','image/png','image/webp','video/mp4','video/webm','video/quicktime'];
    if (!allowed.includes(file.mimetype)) return callback(new ApiError(400, 'Unsupported media file type.'));
    callback(null, true);
  }
});

router.use(requireAuth, requireRoles('SALES', 'SUPER_ADMIN'));
router.post('/upload', mediaUploadLimiter, upload.single('file'), adminUploadMedia);
router.delete('/', adminDestroyMedia);
export default router;
