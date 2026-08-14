import {
  Body,
  Controller,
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
} from '../foundation/auth/current-user.decorator';
import { RequirePermissions } from '../foundation/auth/require-permissions.decorator';
import { MulterExceptionFilter } from '../foundation/files/multer-exception.filter';
import { DocumentsService } from './documents.service';

@Controller('api/v1/documents')
@UseFilters(MulterExceptionFilter)
export class DocumentsController {
  constructor(private readonly documentsService: DocumentsService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions('documents:write')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: FILE_MAX_BYTES },
    }),
  )
  async create(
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
    @Body()
    body: {
      title?: string;
      category?: string;
      linkedEntityType?: string;
      linkedEntityId?: string;
    },
  ) {
    const data = await this.documentsService.create(user.userId, {
      title: body.title,
      category: body.category,
      linkedEntityType: body.linkedEntityType,
      linkedEntityId: body.linkedEntityId,
      file,
    });
    return { data };
  }

  @Post(':id/versions')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions('documents:write')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: FILE_MAX_BYTES },
    }),
  )
  async addVersion(
    @CurrentUser() user: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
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
    const data = await this.documentsService.addVersion(user.userId, id, file);
    return { data };
  }

  @Get()
  @RequirePermissions('documents:read')
  async list(
    @Query('page') pageRaw?: string,
    @Query('pageSize') pageSizeRaw?: string,
    @Query('category') category?: string,
    @Query('linkedEntityType') linkedEntityType?: string,
    @Query('linkedEntityId') linkedEntityId?: string,
    @Query('q') q?: string,
  ) {
    const page = Math.max(1, Number(pageRaw) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(pageSizeRaw) || 20));
    return this.documentsService.list(page, pageSize, {
      category,
      linkedEntityType,
      linkedEntityId,
      q,
    });
  }

  @Get(':id/download')
  @RequirePermissions('documents:read')
  async download(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('versionNumber') versionRaw: string | undefined,
    @Res() res: Response,
  ) {
    const versionNumber =
      versionRaw === undefined || versionRaw.trim() === ''
        ? undefined
        : Number(versionRaw);
    const result = await this.documentsService.getDownload(id, versionNumber);
    const filename = result.filename.replace(/"/g, '');
    res.setHeader('Content-Type', result.contentType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${filename}"`,
    );
    res.setHeader('Content-Length', String(result.contentLength));
    result.body.pipe(res);
  }

  @Get(':id')
  @RequirePermissions('documents:read')
  async getById(@Param('id', ParseUUIDPipe) id: string) {
    const data = await this.documentsService.getById(id);
    return { data };
  }
}
