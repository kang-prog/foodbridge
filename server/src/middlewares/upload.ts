import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import multer from 'multer';
import { env } from '../config/env';
import { AppError } from '../utils/errors';

const ALLOWED_MIME_TYPES: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

export const uploadsAbsolutePath = path.resolve(process.cwd(), env.UPLOAD_DIR);

if (!fs.existsSync(uploadsAbsolutePath)) {
  fs.mkdirSync(uploadsAbsolutePath, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadsAbsolutePath);
  },
  filename: (_req, file, cb) => {
    const ext = ALLOWED_MIME_TYPES[file.mimetype] ?? '';
    cb(null, `${randomUUID()}${ext}`);
  },
});

export const listingPhotoUpload = multer({
  storage,
  limits: {
    fileSize: env.MAX_UPLOAD_SIZE_MB * 1024 * 1024,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_TYPES[file.mimetype]) {
      cb(AppError.badRequest('Only JPEG, PNG, and WebP images are allowed', 'INVALID_FILE_TYPE'));
      return;
    }
    cb(null, true);
  },
});

export interface StorageService {
  getPublicUrl(filename: string): string;
  removeFile(publicUrl: string | null): Promise<void>;
}

/**
 * Local disk storage adapter for development and Docker volumes.
 * Swap this implementation for S3, Cloudinary, or Vercel Blob in serverless deployments.
 */
export const storageService: StorageService = {
  getPublicUrl(filename: string): string {
    return `/uploads/${path.basename(filename)}`;
  },
  async removeFile(publicUrl: string | null): Promise<void> {
    if (!publicUrl || !publicUrl.startsWith('/uploads/')) return;
    const safeName = path.basename(publicUrl);
    const target = path.join(uploadsAbsolutePath, safeName);
    try {
      await fs.promises.unlink(target);
    } catch {
      // Ignore missing files during cleanup
    }
  },
};
