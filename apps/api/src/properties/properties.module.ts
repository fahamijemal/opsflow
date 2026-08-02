import { Module } from '@nestjs/common';
import { MaintenanceController } from './maintenance.controller';
import { OccupancyController } from './occupancy.controller';
import { PropertiesController } from './properties.controller';
import { PropertiesService } from './properties.service';

@Module({
  controllers: [
    PropertiesController,
    MaintenanceController,
    OccupancyController,
  ],
  providers: [PropertiesService],
  exports: [PropertiesService],
})
export class PropertiesModule {}
