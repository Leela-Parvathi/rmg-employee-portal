import multer from 'multer';
import path from 'path';
import { AppError } from './errorHandler';

const DOC_MIMES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/msword',
]);

const DOC_EXTS = new Set(['.pdf', '.docx', '.doc']);

const IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp']);

const IMPORT_MIMES = new Set([
  'text/csv',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/plain',
]);
const IMPORT_EXTS = new Set(['.csv', '.xlsx']);

export const uploadDocument = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (DOC_MIMES.has(file.mimetype) && DOC_EXTS.has(ext)) {
      cb(null, true);
      return;
    }
    cb(new AppError(400, 'Only PDF and DOCX/DOC files up to 5MB are allowed'));
  },
});

export const uploadAvatar = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 }, // 2 MB
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (IMAGE_MIMES.has(file.mimetype) && IMAGE_EXTS.has(ext)) {
      cb(null, true);
      return;
    }
    cb(new AppError(400, 'Only JPEG, PNG, and WebP images up to 2MB are allowed'));
  },
});

export const uploadImportSheet = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (IMPORT_EXTS.has(ext) && (IMPORT_MIMES.has(file.mimetype) || file.mimetype === 'application/octet-stream')) {
      cb(null, true);
      return;
    }
    cb(new AppError(400, 'Only CSV and XLSX files are allowed for bulk import'));
  },
});
