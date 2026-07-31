import path from 'node:path';
import { LocalFileStorage } from './local-file-storage';
import { S3FileStorage } from './s3-file-storage';
import type { FileStorage } from './file-storage';

export function resolveStorageBackend(): 'local' | 's3' {
  const raw = (process.env.FILE_STORAGE_BACKEND || 'local').trim().toLowerCase();
  if (raw === 'local' || raw === 's3') {
    return raw;
  }
  throw new Error(
    `Invalid FILE_STORAGE_BACKEND="${raw}". Expected "local" or "s3".`,
  );
}

export function createFileStorage(): FileStorage {
  const backend = resolveStorageBackend();
  if (backend === 'local') {
    const root =
      process.env.FILE_STORAGE_LOCAL_ROOT?.trim() ||
      path.resolve(process.cwd(), '.data/files');
    return new LocalFileStorage(root);
  }

  const bucket = process.env.FILE_STORAGE_S3_BUCKET?.trim();
  const region = process.env.FILE_STORAGE_S3_REGION?.trim();
  if (!bucket || !region) {
    throw new Error(
      'FILE_STORAGE_BACKEND=s3 requires FILE_STORAGE_S3_BUCKET and FILE_STORAGE_S3_REGION',
    );
  }
  if (
    !process.env.AWS_ACCESS_KEY_ID?.trim() ||
    !process.env.AWS_SECRET_ACCESS_KEY?.trim()
  ) {
    throw new Error(
      'FILE_STORAGE_BACKEND=s3 requires AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY',
    );
  }

  return new S3FileStorage({
    bucket,
    region,
    endpoint: process.env.FILE_STORAGE_S3_ENDPOINT?.trim() || undefined,
  });
}
