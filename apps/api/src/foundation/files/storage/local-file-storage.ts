import { Injectable, NotFoundException } from '@nestjs/common';
import { createReadStream } from 'node:fs';
import { mkdir, unlink, writeFile, stat } from 'node:fs/promises';
import path from 'node:path';
import type {
  FileStorage,
  GetObjectResult,
  PutObjectInput,
} from './file-storage';

@Injectable()
export class LocalFileStorage implements FileStorage {
  readonly backend = 'local' as const;

  constructor(private readonly rootDir: string) {}

  private resolvePath(key: string): string {
    const resolvedRoot = path.resolve(this.rootDir);
    const full = path.resolve(resolvedRoot, key);
    if (!full.startsWith(resolvedRoot + path.sep) && full !== resolvedRoot) {
      throw new Error('Invalid storage key');
    }
    return full;
  }

  async put(input: PutObjectInput): Promise<void> {
    const full = this.resolvePath(input.key);
    await mkdir(path.dirname(full), { recursive: true });
    await writeFile(full, input.body);
  }

  async get(key: string): Promise<GetObjectResult> {
    const full = this.resolvePath(key);
    try {
      const info = await stat(full);
      return {
        body: createReadStream(full),
        contentLength: info.size,
      };
    } catch {
      throw new NotFoundException({
        error: {
          code: 'FILE_NOT_FOUND',
          message: 'File not found',
        },
      });
    }
  }

  async delete(key: string): Promise<void> {
    const full = this.resolvePath(key);
    try {
      await unlink(full);
    } catch {
      // Soft-delete retains blobs by default; ignore missing files.
    }
  }
}
