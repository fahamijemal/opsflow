import { Module } from '@nestjs/common';
import { AuthModule } from '../foundation/auth/auth.module';
import { CommentsController } from './comments.controller';
import { CommentsService } from './comments.service';
import { RealtimeGateway } from './realtime.gateway';

@Module({
  imports: [AuthModule],
  controllers: [CommentsController],
  providers: [CommentsService, RealtimeGateway],
  exports: [CommentsService, RealtimeGateway],
})
export class CollaborationModule {}
