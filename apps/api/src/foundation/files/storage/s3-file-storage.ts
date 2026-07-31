import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { Injectable, NotFoundException } from '@nestjs/common';
import { Readable } from 'node:stream';
import type {
  FileStorage,
  GetObjectResult,
  PutObjectInput,
} from './file-storage';

export type S3StorageConfig = {
  bucket: string;
  region: string;
  endpoint?: string;
};

@Injectable()
export class S3FileStorage implements FileStorage {
  readonly backend = 's3' as const;
  private readonly client: S3Client;

  constructor(private readonly config: S3StorageConfig) {
    this.client = new S3Client({
      region: config.region,
      ...(config.endpoint
        ? {
            endpoint: config.endpoint,
            forcePathStyle: true,
          }
        : {}),
    });
  }

  async put(input: PutObjectInput): Promise<void> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.config.bucket,
        Key: input.key,
        Body: input.body,
        ContentType: input.contentType,
      }),
    );
  }

  async get(key: string): Promise<GetObjectResult> {
    try {
      const result = await this.client.send(
        new GetObjectCommand({
          Bucket: this.config.bucket,
          Key: key,
        }),
      );
      if (!result.Body) {
        throw new NotFoundException({
          error: {
            code: 'FILE_NOT_FOUND',
            message: 'File not found',
          },
        });
      }
      const body =
        result.Body instanceof Readable
          ? result.Body
          : Readable.fromWeb(
              result.Body as import('stream/web').ReadableStream,
            );
      return {
        body,
        contentType: result.ContentType,
        contentLength: result.ContentLength,
      };
    } catch (err) {
      if (err instanceof NotFoundException) throw err;
      throw new NotFoundException({
        error: {
          code: 'FILE_NOT_FOUND',
          message: 'File not found',
        },
      });
    }
  }

  async delete(key: string): Promise<void> {
    try {
      await this.client.send(
        new DeleteObjectCommand({
          Bucket: this.config.bucket,
          Key: key,
        }),
      );
    } catch {
      // ignore
    }
  }
}
