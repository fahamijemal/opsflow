import { Controller, Get, Param, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { Readable } from 'node:stream';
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
