import { Module } from '@nestjs/common';
import { AnalyticsModule } from './analytics/analytics.module';
import { ClientsModule } from './clients/clients.module';
import { CollaborationModule } from './collaboration/collaboration.module';
import { DocumentsModule } from './documents/documents.module';
import { ExecutiveModule } from './executive/executive.module';
import { FoundationModule } from './foundation/foundation.module';
import { HealthController } from './health.controller';
import { NotificationsModule } from './notifications/notifications.module';
import { PrismaModule } from './prisma/prisma.module';
import { PropertiesModule } from './properties/properties.module';
import { WorkflowsModule } from './workflows/workflows.module';
import { ServicesModule } from './services/services.module';

@Module({
  imports: [
    PrismaModule,
    FoundationModule,
    DocumentsModule,
    PropertiesModule,
    ClientsModule,
    NotificationsModule,
    WorkflowsModule,
    CollaborationModule,
    AnalyticsModule,
    ExecutiveModule,
    ServicesModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
