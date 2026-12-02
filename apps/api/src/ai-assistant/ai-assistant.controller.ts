import {
  Controller,
  Get,
  Post,
  Delete,
  Param,
  Body,
  Query,
  ParseUUIDPipe,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';

import { AiAssistantService } from './ai-assistant.service.js';
import { AskAiQuestionDto } from './dto/ask-ai-question.dto.js';
import { JwtAuthGuard, RolesGuard } from '../auth/guards/index.js';
import { CurrentUser, Roles } from '../auth/decorators/index.js';

@ApiTags('AI Learning Assistant')
@Controller('api/v1/courses/:courseId/lessons/:lessonId/ai')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('STUDENT')
export class AiAssistantController {
  constructor(private readonly aiAssistantService: AiAssistantService) {}

  @Get('sessions')
  @ApiBearerAuth('JWT')
  @ApiOperation({ summary: 'Lấy danh sách các phiên trò chuyện của học sinh trong bài học' })
  @ApiParam({ name: 'courseId', description: 'Mã UUID khóa học' })
  @ApiParam({ name: 'lessonId', description: 'Mã UUID bài học' })
  @ApiResponse({ status: 200, description: 'Danh sách các phiên trò chuyện' })
  @ApiResponse({ status: 401, description: 'Chưa đăng nhập' })
  @ApiResponse({ status: 403, description: 'Chưa ghi danh khóa học hoặc không có quyền' })
  @ApiResponse({ status: 404, description: 'Không tìm thấy bài học' })
  async getLessonAiSessions(
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @CurrentUser('id') studentId: string,
  ) {
    return this.aiAssistantService.getLessonAiSessions(courseId, lessonId, studentId);
  }

  @Get('history')
  @ApiBearerAuth('JWT')
  @ApiOperation({ summary: 'Lấy lịch sử hội thoại giữa học sinh và Gia sư AI trong bài học' })
  @ApiParam({ name: 'courseId', description: 'Mã UUID khóa học' })
  @ApiParam({ name: 'lessonId', description: 'Mã UUID bài học' })
  @ApiResponse({ status: 200, description: 'Lịch sử đoạn chat theo thứ tự thời gian tăng dần' })
  @ApiResponse({ status: 401, description: 'Chưa đăng nhập' })
  @ApiResponse({ status: 403, description: 'Chưa ghi danh khóa học hoặc không có quyền' })
  @ApiResponse({ status: 404, description: 'Không tìm thấy bài học' })
  async getLessonAiHistory(
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @CurrentUser('id') studentId: string,
    @Query('sessionId') sessionId?: string,
  ) {
    return this.aiAssistantService.getLessonAiHistory(courseId, lessonId, studentId, sessionId);
  }

  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @Post('ask')
  @ApiBearerAuth('JWT')
  @ApiOperation({
    summary: 'Gửi câu hỏi tới Gia sư AI theo ngữ cảnh bài học (định hướng phương pháp Socratic & LaTeX)',
  })
  @ApiParam({ name: 'courseId', description: 'Mã UUID khóa học' })
  @ApiParam({ name: 'lessonId', description: 'Mã UUID bài học' })
  @ApiResponse({ status: 201, description: 'Câu trả lời sư phạm kèm lưu vết CSDL' })
  @ApiResponse({ status: 401, description: 'Chưa đăng nhập' })
  @ApiResponse({ status: 403, description: 'Chưa ghi danh khóa học hoặc không có quyền' })
  @ApiResponse({ status: 404, description: 'Không tìm thấy bài học' })
  async askAiAssistant(
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @Body() dto: AskAiQuestionDto,
    @CurrentUser('id') studentId: string,
  ) {
    return this.aiAssistantService.askAiAssistant(
      courseId,
      lessonId,
      studentId,
      dto.question,
      dto.sessionId,
    );
  }

  @Delete('sessions/:sessionId')
  @ApiBearerAuth('JWT')
  @ApiOperation({ summary: 'Xóa một phiên trò chuyện cụ thể' })
  @ApiParam({ name: 'courseId', description: 'Mã UUID khóa học' })
  @ApiParam({ name: 'lessonId', description: 'Mã UUID bài học' })
  @ApiParam({ name: 'sessionId', description: 'Mã định danh phiên chat' })
  @ApiResponse({ status: 200, description: 'Xóa phiên chat thành công' })
  @ApiResponse({ status: 401, description: 'Chưa đăng nhập' })
  @ApiResponse({ status: 403, description: 'Chưa ghi danh khóa học hoặc không có quyền' })
  @ApiResponse({ status: 404, description: 'Không tìm thấy bài học' })
  async deleteLessonAiSession(
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @Param('sessionId') sessionId: string,
    @CurrentUser('id') studentId: string,
  ) {
    return this.aiAssistantService.deleteLessonAiSession(courseId, lessonId, studentId, sessionId);
  }

  @Delete('history')
  @ApiBearerAuth('JWT')
  @ApiOperation({ summary: 'Xóa toàn bộ lịch sử trò chuyện AI trong bài học này để bắt đầu phiên mới' })
  @ApiParam({ name: 'courseId', description: 'Mã UUID khóa học' })
  @ApiParam({ name: 'lessonId', description: 'Mã UUID bài học' })
  @ApiResponse({ status: 200, description: 'Xóa lịch sử thành công' })
  @ApiResponse({ status: 401, description: 'Chưa đăng nhập' })
  @ApiResponse({ status: 403, description: 'Chưa ghi danh khóa học hoặc không có quyền' })
  @ApiResponse({ status: 404, description: 'Không tìm thấy bài học' })
  async clearLessonAiHistory(
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @CurrentUser('id') studentId: string,
  ) {
    return this.aiAssistantService.clearLessonAiHistory(courseId, lessonId, studentId);
  }
}

@ApiTags('AI Study Analytics')
@Controller('api/v1/student/study-ai')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('STUDENT')
export class StudentStudyAiController {
  constructor(private readonly aiAssistantService: AiAssistantService) {}

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Get('weakness-analysis')
  @ApiBearerAuth('JWT')
  @ApiOperation({ summary: 'Phân tích điểm yếu cá nhân của học sinh từ lịch sử làm bài & kho câu sai' })
  async getStudentWeaknessAnalysis(
    @CurrentUser('id') studentId: string,
    @Query('courseId') courseId?: string,
    @Query('refresh') refresh?: string,
  ) {
    const forceRefresh = refresh === '1' || refresh === 'true';
    return this.aiAssistantService.analyzeStudentWeaknesses(studentId, courseId, forceRefresh);
  }
}
