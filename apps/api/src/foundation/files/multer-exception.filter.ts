import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  PayloadTooLargeException,
} from '@nestjs/common';
import { MulterError } from 'multer';
import type { Response } from 'express';
import { FILE_MAX_BYTES } from '@opsflow/shared';

@Catch(MulterError, PayloadTooLargeException)
export class MulterExceptionFilter implements ExceptionFilter {
  catch(
    exception: MulterError | PayloadTooLargeException,
    host: ArgumentsHost,
  ): void {
    const res = host.switchToHttp().getResponse<Response>();
    const isSizeLimit =
      exception instanceof PayloadTooLargeException ||
      (exception instanceof MulterError && exception.code === 'LIMIT_FILE_SIZE');

    const message = isSizeLimit
      ? `file must be at most ${FILE_MAX_BYTES} bytes`
      : exception instanceof MulterError
        ? exception.message || 'Invalid file upload'
        : 'Invalid file upload';

    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message,
      },
    });
  }
}
