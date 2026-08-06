import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { WorkflowsInstancesController } from './workflows.instances.controller';
import { WorkflowsTemplatesController } from './workflows.templates.controller';
import { WorkflowsService } from './workflows.service';

@Module({
  imports: [NotificationsModule],
  controllers: [WorkflowsTemplatesController, WorkflowsInstancesController],
  providers: [WorkflowsService],
  exports: [WorkflowsService],
})
export class WorkflowsModule {}
