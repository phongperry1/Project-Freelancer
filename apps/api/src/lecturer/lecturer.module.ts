import { Module } from '@nestjs/common';

import { PrismaModule } from '../prisma/prisma.module.js';
import { CloudinaryModule } from '../cloudinary/cloudinary.module.js';
import { LecturerController } from './lecturer.controller.js';
import { LecturerService } from './lecturer.service.js';

@Module({
  imports: [PrismaModule, CloudinaryModule],
  controllers: [LecturerController],
  providers: [LecturerService],
  exports: [LecturerService],
})
export class LecturerModule {}
