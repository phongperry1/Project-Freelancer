import { Module } from '@nestjs/common';

import { AiAssistantController, StudentStudyAiController } from './ai-assistant.controller.js';
import { AiAssistantService } from './ai-assistant.service.js';
import { YouTubeTranscriptService } from './youtube-transcript.service.js';
import { PrismaModule } from '../prisma/prisma.module.js';

@Module({
  imports: [PrismaModule],
  controllers: [AiAssistantController, StudentStudyAiController],
  providers: [AiAssistantService, YouTubeTranscriptService],
  exports: [AiAssistantService, YouTubeTranscriptService],
})
export class AiAssistantModule {}
