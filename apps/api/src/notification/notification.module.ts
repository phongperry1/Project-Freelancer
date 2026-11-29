import { Global, Module } from '@nestjs/common';

import { PrismaModule } from '../prisma/prisma.module.js';
import { NotificationService } from './notification.service.js';
import { NotificationController } from './notification.controller.js';
import { DeadlineReminderService } from './deadline-reminder.service.js';

@Global()
@Module({
  imports: [PrismaModule],
  controllers: [NotificationController],
  providers: [NotificationService, DeadlineReminderService],
  exports: [NotificationService, DeadlineReminderService],
})
export class NotificationModule {}
