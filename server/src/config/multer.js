import multer from 'multer';
import cloudinary, { hasCloudinaryConfig } from './cloudinary.js';
import CustomError from '../utils/customError.js';

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/avif',
]);

const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_IMAGE_SIZE_BYTES,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_IMAGE_MIME_TYPES.has(file.mimetype)) {
      return cb(
        new CustomError('Only JPG, PNG, WEBP, and AVIF image files are allowed', 400),
        false,
      );
    }
    cb(null, true);
  },
});

export const uploadImageBuffer = (file, folder = 'restaurant-menu') => {
  if (!file?.buffer) return Promise.resolve(null);
  if (!hasCloudinaryConfig) {
    throw new CustomError('Image uploads are unavailable: Cloudinary is not configured', 503);
  }

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: 'image',
      },
      (error, result) => {
        if (error) {
          return reject(new CustomError(`Image upload failed: ${error.message}`, 502));
        }
        resolve(result?.secure_url || result?.url || null);
      },
    );

    stream.end(file.buffer);
  });
};

export default upload;
