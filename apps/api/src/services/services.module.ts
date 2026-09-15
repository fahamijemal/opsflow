import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { WorkflowsModule } from '../workflows/workflows.module';
import { ServicesService } from './services.service';
import { ServicesController } from './services.controller';
import { ServiceRequestsService } from './service-requests.service';
import { ServiceRequestsController } from './service-requests.controller';

@Module({
  imports: [PrismaModule, NotificationsModule, WorkflowsModule],
  controllers: [ServicesController, ServiceRequestsController],
  providers: [ServicesService, ServiceRequestsService],
  exports: [ServicesService, ServiceRequestsService],
})
export class ServicesModule {}
