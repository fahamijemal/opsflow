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
} from '@nestjs/common';
import type { CreateReportSnapshotRequest } from '@opsflow/shared';
import type { Response } from 'express';
import { Readable } from 'node:stream';
import {
  CurrentUser,
  type RequestUser,
} from '../foundation/auth/current-user.decorator';
import { RequirePermissions } from '../foundation/auth/require-permissions.decorator';
import { AnalyticsService } from './analytics.service';

@Controller('api/v1/analytics')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get('overview')
  @RequirePermissions('analytics:read')
  async overview() {
    const data = await this.analyticsService.getOverview();
    return { data };
  }

  @Get('workflows/completion-rate')
  @RequirePermissions('analytics:reports')
  async workflowCompletionRate(
    @Query('days') days?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    const data = await this.analyticsService.getWorkflowCompletionRate(
      days,
      from,
      to,
    );
    return { data };
  }

  @Get('properties/occupancy')
  @RequirePermissions('analytics:reports')
  async propertyOccupancy(
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    const data = await this.analyticsService.getPropertyOccupancyAnalytics(
      from,
      to,
    );
    return { data };
  }

  @Post('snapshots')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions('analytics:reports')
  async createSnapshot(
    @CurrentUser() user: RequestUser,
    @Body() body: CreateReportSnapshotRequest,
  ) {
    const data = await this.analyticsService.createSnapshot(user.userId, body);
    return { data };
  }

  @Get('snapshots')
  @RequirePermissions('analytics:reports')
  async listSnapshots(
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
    @Query('reportType') reportType?: string,
  ) {
    return this.analyticsService.listSnapshots(page, pageSize, reportType);
  }

  @Get('snapshots/:id/download')
  @RequirePermissions('analytics:reports')
  async downloadSnapshot(
    @Param('id', ParseUUIDPipe) id: string,
    @Res() res: Response,
  ) {
    const { body, filename } =
      await this.analyticsService.downloadSnapshotCsv(id);
    const safeName = filename.replace(/"/g, '');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${safeName}"`,
    );
    res.setHeader('Content-Length', String(Buffer.byteLength(body, 'utf8')));
    Readable.from([body]).pipe(res);
  }

  @Get('snapshots/:id')
  @RequirePermissions('analytics:reports')
  async getSnapshot(@Param('id', ParseUUIDPipe) id: string) {
    const data = await this.analyticsService.getSnapshot(id);
    return { data };
  }

  @Get('export/:reportType')
  @RequirePermissions('analytics:reports')
  async exportReport(
    @Param('reportType') reportType: string,
    @Res() res: Response,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('propertyStatus') propertyStatus?: string,
    @Query('logType') logType?: string,
  ) {
    const { body, filename } = await this.analyticsService.exportReport(
      reportType,
      from,
      to,
      propertyStatus,
      logType,
    );
    const safeName = filename.replace(/"/g, '');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${safeName}"`,
    );
    res.setHeader('Content-Length', String(Buffer.byteLength(body, 'utf8')));
    Readable.from([body]).pipe(res);
  }
}
