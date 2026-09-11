import { v2 as cloudinary } from 'cloudinary';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { ApiError } from '../utils/ApiError.js';

function cloudinaryConfigured() {
  return Boolean(process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET);
}

function configureCloudinary() {
  if (!cloudinaryConfigured()) {
    throw new ApiError(503, 'Cloudinary is not configured. Add CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET to server/.env.');
  }
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true
  });
}

function uploadBuffer(buffer, options) {
  configureCloudinary();
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(options, (error, result) => {
      if (error) return reject(new ApiError(502, `Media upload failed: ${error.message}`));
      resolve(result);
    });
    stream.end(buffer);
  });
}


function bufferMatchesMime(buffer, mime) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return false;
  if (mime === 'image/jpeg') return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  if (mime === 'image/png') return buffer.subarray(0, 8).equals(Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]));
  if (mime === 'image/webp') return buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP';
  if (mime === 'video/webm') return buffer.subarray(0, 4).equals(Buffer.from([0x1a,0x45,0xdf,0xa3]));
  if (['video/mp4', 'video/quicktime'].includes(mime)) return buffer.subarray(4, 8).toString('ascii') === 'ftyp';
  return false;
}

function extensionFor(mime) {
  return ({ 'image/jpeg':'.jpg', 'image/png':'.png', 'image/webp':'.webp', 'video/mp4':'.mp4', 'video/webm':'.webm', 'video/quicktime':'.mov' })[mime] || '';
}

async function localDevelopmentUpload(file, kind, isVideo) {
  const directory = path.resolve(process.cwd(), 'uploads');
  await mkdir(directory, { recursive: true });
  const filename = `${kind}-${Date.now()}-${randomUUID()}${extensionFor(file.mimetype)}`;
  await writeFile(path.join(directory, filename), file.buffer);
  return {
    url: `/uploads/${filename}`,
    publicId: `local:${filename}`,
    resourceType: isVideo ? 'video' : 'image',
    width: null, height: null, bytes: file.size || null, format: extensionFor(file.mimetype).replace('.',''), duration: null,
    storage: 'LOCAL_DEVELOPMENT'
  };
}

export async function uploadAdminMedia(file, kind = 'product-image') {
  if (!file?.buffer) throw new ApiError(400, 'Choose a file to upload.');
  const isVideo = kind === 'hero-video';
  const allowedImageTypes = ['image/jpeg', 'image/png', 'image/webp'];
  const allowedVideoTypes = ['video/mp4', 'video/webm', 'video/quicktime'];
  if (isVideo && !allowedVideoTypes.includes(file.mimetype)) throw new ApiError(400, 'Hero video must be MP4, WebM or MOV.');
  if (!isVideo && !allowedImageTypes.includes(file.mimetype)) throw new ApiError(400, 'Images must be JPG, PNG or WEBP.');
  if (!bufferMatchesMime(file.buffer, file.mimetype)) throw new ApiError(400, 'The uploaded file content does not match its declared file type.');
  const maxBytes = isVideo ? 35 * 1024 * 1024 : 10 * 1024 * 1024;
  if (file.size > maxBytes) throw new ApiError(400, `${isVideo ? 'Video' : 'Image'} exceeds the ${isVideo ? 35 : 10} MB upload limit.`);

  if (!cloudinaryConfigured()) {
    if (process.env.NODE_ENV === 'production') configureCloudinary();
    return localDevelopmentUpload(file, kind, isVideo);
  }

  const folderMap = {
    'product-image': 'selco/products',
    'hero-video': 'selco/homepage/video',
    'hero-poster': 'selco/homepage/poster',
    'application-image': 'selco/applications'
  };
  const result = await uploadBuffer(file.buffer, {
    folder: folderMap[kind] || 'selco/uploads',
    resource_type: isVideo ? 'video' : 'image',
    overwrite: false,
    use_filename: true,
    unique_filename: true
  });

  return {
    url: result.secure_url,
    publicId: result.public_id,
    resourceType: isVideo ? 'video' : 'image',
    width: result.width || null,
    height: result.height || null,
    bytes: result.bytes || file.size || null,
    format: result.format || null,
    duration: result.duration || null,
    storage: 'CLOUDINARY'
  };
}

export async function destroyAdminMedia({ publicId, resourceType = 'image' }) {
  if (!publicId) throw new ApiError(400, 'publicId is required.');
  if (String(publicId).startsWith('local:')) {
    const filename = String(publicId).slice(6);
    if (filename.includes('/') || filename.includes('\\')) throw new ApiError(400, 'Invalid local media id.');
    try { await unlink(path.resolve(process.cwd(), 'uploads', filename)); } catch (error) { if (error.code !== 'ENOENT') throw error; }
    return { result: 'ok', publicId };
  }
  configureCloudinary();
  const result = await cloudinary.uploader.destroy(publicId, {
    resource_type: resourceType === 'video' ? 'video' : 'image',
    invalidate: true
  });
  return { result: result.result, publicId };
}
