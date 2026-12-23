import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const baseStorageDir = path.resolve(
  process.cwd(),
  process.env.STORAGE_DIR || './storage'
);

export function ensureStorageDirs(): void {
  const dirs = [
    baseStorageDir,
    path.join(baseStorageDir, 'resumes'),
    path.join(baseStorageDir, 'certificates'),
    path.join(baseStorageDir, 'avatars'),
  ];
  for (const dir of dirs) {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }
}

export interface SaveFileResult {
  storageKey: string;
}

export async function saveBufferToStorage(
  folder: 'resumes' | 'certificates' | 'avatars',
  originalName: string,
  buffer: Buffer
): Promise<SaveFileResult> {
  ensureStorageDirs();
  const ext = path.extname(originalName).toLowerCase();
  const uniqueName = `${Date.now()}-${crypto.randomUUID()}${ext}`;
  const storageKey = `${folder}/${uniqueName}`;
  const fullPath = path.join(baseStorageDir, storageKey);
  await fs.promises.writeFile(fullPath, buffer);
  return { storageKey };
}

export function resolveStoragePath(storageKey: string): string {
  const normalized = path.normalize(storageKey).replace(/^(\.\.(\/|\\|$))+/, '');
  const fullPath = path.resolve(baseStorageDir, normalized);
  if (!fullPath.startsWith(baseStorageDir)) {
    throw new Error('Invalid storage key');
  }
  return fullPath;
}

export async function deleteFromStorage(storageKey: string): Promise<void> {
  const fullPath = resolveStoragePath(storageKey);
  if (fs.existsSync(fullPath)) {
    await fs.promises.unlink(fullPath);
  }
}
