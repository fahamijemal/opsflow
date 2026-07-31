import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Res,
  UploadedFile,
  UseFilters,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { FILE_MAX_BYTES } from '@opsflow/shared';
import type { Response } from 'express';
import { memoryStorage } from 'multer';
import {
  CurrentUser,
  type RequestUser,
} from '../auth/current-user.decorator';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import { FilesService } from './files.service';
import { MulterExceptionFilter } from './multer-exception.filter';

@Controller('api/v1/files')
@UseFilters(MulterExceptionFilter)
export class FilesController {
  constructor(private readonly filesService: FilesService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions('files:write')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: FILE_MAX_BYTES },
    }),
  )
  async upload(
    @CurrentUser() user: RequestUser,
    @UploadedFile()
    file:
      | {
          originalname: string;
          mimetype: string;
          size: number;
          buffer: Buffer;
        }
      | undefined,
  ) {
    const data = await this.filesService.upload(user.userId, file);
    return { data };
  }

  @Get()
  @RequirePermissions('files:read')
  async list(
    @Query('page') pageRaw?: string,
    @Query('pageSize') pageSizeRaw?: string,
  ) {
    const page = Math.max(1, Number(pageRaw) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(pageSizeRaw) || 20));
    return this.filesService.list(page, pageSize);
  }

  @Get(':id/content')
  @RequirePermissions('files:read')
  async content(
    @Param('id', ParseUUIDPipe) id: string,
    @Res() res: Response,
  ) {
    const result = await this.filesService.getContent(id);
    const filename = result.dto.originalFilename.replace(/"/g, '');
    res.setHeader('Content-Type', result.contentType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${filename}"`,
    );
    res.setHeader('Content-Length', String(result.contentLength));
    result.body.pipe(res);
  }

  @Get(':id')
  @RequirePermissions('files:read')
  async getById(@Param('id', ParseUUIDPipe) id: string) {
    const data = await this.filesService.getById(id);
    return { data };
  }

  @Delete(':id')
  @RequirePermissions('files:write')
  async softDelete(
    @CurrentUser() user: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const data = await this.filesService.softDelete(user.userId, id);
    return { data };
  }
}
