import { Module } from '@nestjs/common';
import { AuditModule } from './audit/audit.module';
import { AuthModule } from './auth/auth.module';
import { FilesModule } from './files/files.module';
import { RolesModule } from './roles/roles.module';
import { UsersModule } from '../users/users.module';

@Module({
  imports: [AuthModule, UsersModule, RolesModule, AuditModule, FilesModule],
})
export class FoundationModule {}
