import { Module } from '@nestjs/common';
import { AuditModule } from '../foundation/audit/audit.module';
import { AuthModule } from '../foundation/auth/auth.module';
import { MailModule } from '../foundation/mail/mail.module';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

@Module({
  imports: [AuthModule, AuditModule, MailModule],
  controllers: [UsersController],
  providers: [UsersService],
})
export class UsersModule {}
