import type { Readable } from 'node:stream';

export type PutObjectInput = {
  key: string;
  body: Buffer;
  contentType: string;
};

export type GetObjectResult = {
  body: Readable;
  contentType?: string;
  contentLength?: number;
};

export interface FileStorage {
  readonly backend: 'local' | 's3';
  put(input: PutObjectInput): Promise<void>;
  get(key: string): Promise<GetObjectResult>;
  delete(key: string): Promise<void>;
}

export const FILE_STORAGE = Symbol('FILE_STORAGE');
