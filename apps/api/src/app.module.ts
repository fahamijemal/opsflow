import { Module } from '@nestjs/common';
import { ClientsModule } from './clients/clients.module';
import { CollaborationModule } from './collaboration/collaboration.module';
import { DocumentsModule } from './documents/documents.module';
import { FoundationModule } from './foundation/foundation.module';
import { NotificationsModule } from './notifications/notifications.module';
import { PrismaModule } from './prisma/prisma.module';
import { PropertiesModule } from './properties/properties.module';
import { WorkflowsModule } from './workflows/workflows.module';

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
  ],
})
export class AppModule {}
