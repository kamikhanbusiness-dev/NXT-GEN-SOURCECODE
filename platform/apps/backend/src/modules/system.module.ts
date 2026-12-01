import { Module } from '@nestjs/common';
import { HealthController } from '../presentation/controllers/health.controller';
import { AdminSystemController } from '../presentation/controllers/admin/system.controller';
import { AdminNotificationsController } from '../presentation/controllers/admin/notifications.controller';
import { UploadsModule } from './uploads.module';

/** Health probes, current user, team management, audit log, dashboard and media uploads. */
@Module({
  imports: [UploadsModule],
  controllers: [HealthController, AdminSystemController, AdminNotificationsController],
})
export class SystemModule {}
