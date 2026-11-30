import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Param,
  Body,
  HttpCode,
  HttpStatus,
  BadRequestException,
  UseInterceptors,
  UploadedFile,
  UseGuards,
  Query,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard, RolesGuard } from '../auth/guards/index.js';
import { CurrentUser, Roles, type RequestUser } from '../auth/decorators/index.js';

import {
  CloudinaryService,
  type UploadedFileDto,
} from '../cloudinary/cloudinary.service.js';
import {
  LecturerService,
  type LecturerCoursesResponse,
  type LecturerCourseItem,
  type LecturerAssessmentItem,
  type CreateAssessmentDto,
  type UpdateAssessmentDto,
  type MonitoredStudentsResponse,
  type StudentProgressDetailResponse,
  type LessonAttachmentInput,
  type QuestionBankResponse,
  type QuestionBankItemDto,
  type UpsertQuestionBankPayload,
  type QuestionDifficultyLevel,
  type CourseGradebookExportResponse,
  type LecturerFeedbackAnalyticsResponse,
  type LessonFlashcardDto,
  type LessonFlashcardInput,
} from './lecturer.service.js';

@ApiTags('Lecturer')
@Controller('api/v1/lecturer')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('TEACHER')
export class LecturerController {
  constructor(
    private readonly lecturerService: LecturerService,
    private readonly cloudinaryService: CloudinaryService,
  ) {}

  @Get('courses')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Lấy danh sách khóa học được phân công cho giảng viên',
  })
  @ApiResponse({
    status: 200,
    description: 'Danh sách khóa học và các chỉ số thống kê phân công.',
  })
  async getAssignedCourses(
    @CurrentUser() user: RequestUser,
  ): Promise<LecturerCoursesResponse> {
    return this.lecturerService.getAssignedCourses(user.id, user.role);
  }

  @Get('courses/:id')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Lấy chi tiết khóa học được phân công (bao gồm chương và bài giảng)',
  })
  @ApiResponse({
    status: 200,
    description: 'Chi tiết cấu trúc giáo trình khóa học.',
  })
  async getCourseDetail(
    @Param('id') courseId: string,
    @CurrentUser() user: RequestUser,
  ): Promise<LecturerCourseItem> {
    return this.lecturerService.getCourseDetail(user.id, courseId, user.role);
  }

  @Get('courses/:id/students')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Lấy danh sách học viên đăng ký của khóa học',
  })
  @ApiResponse({
    status: 200,
    description: 'Danh sách học viên theo học khóa học.',
  })
  async getCourseStudents(
    @Param('id') courseId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.lecturerService.getCourseStudents(user.id, courseId, user.role);
  }

  @Get('courses/:id/gradebook')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Xuất dữ liệu bảng điểm và tiến độ học tập tổng hợp cả lớp theo khóa học (tùy chọn lọc theo tháng)',
  })
  async getCourseGradebook(
    @Param('id') courseId: string,
    @CurrentUser() user: RequestUser,
    @Query('month') month?: string,
  ): Promise<CourseGradebookExportResponse> {
    return this.lecturerService.getCourseGradebookExport(
      user.id,
      user.role,
      courseId,
      month,
    );
  }

  @Get('students')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Lấy danh sách học sinh tham gia các khóa học và các chỉ số theo dõi học tập',
  })
  @ApiResponse({
    status: 200,
    description: 'Danh sách học sinh kèm tiến độ học tập, bài tập đã làm và tỷ lệ hoàn thành.',
  })
  async getMonitoredStudents(
    @CurrentUser() user: RequestUser,
    @Query('courseId') courseId?: string,
  ): Promise<MonitoredStudentsResponse> {
    return this.lecturerService.getMonitoredStudents(user.id, user.role, courseId);
  }

  @Get('students/:studentId/progress')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Lấy chi tiết tiến độ học tập của học sinh trong khóa học',
  })
  @ApiResponse({
    status: 200,
    description: 'Chi tiết tiến độ bài học, kết quả bài thi và các mốc học tập của học sinh.',
  })
  async getStudentProgress(
    @Param('studentId') studentId: string,
    @Query('courseId') courseId: string,
    @CurrentUser() user: RequestUser,
  ): Promise<StudentProgressDetailResponse> {
    if (!courseId) {
      throw new BadRequestException('Vui lòng cung cấp mã khóa học (courseId).');
    }
    return this.lecturerService.getStudentProgress(
      user.id,
      studentId,
      courseId,
      user.role,
    );
  }

  @Patch('students/:studentId/progress-note')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Lưu nhận xét & đánh giá học tập của giảng viên và gửi thông báo tới học sinh',
  })
  async saveStudentProgressNote(
    @Param('studentId') studentId: string,
    @Body() body: { courseId: string; note: string; noteId?: string },
    @CurrentUser() user: RequestUser,
  ) {
    if (!body?.courseId) {
      throw new BadRequestException('Vui lòng cung cấp mã khóa học (courseId).');
    }
    return this.lecturerService.saveStudentProgressNote(
      user.id,
      studentId,
      body.courseId,
      body?.note ?? '',
      user.role,
      body?.noteId,
    );
  }

  @Delete('students/:studentId/progress-note/:noteId')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Xóa một nhận xét đánh giá học sinh trong khóa học',
  })
  async deleteStudentProgressNote(
    @Param('studentId') studentId: string,
    @Param('noteId') noteId: string,
    @Query('courseId') courseId: string,
    @CurrentUser() user: RequestUser,
  ) {
    if (!courseId) {
      throw new BadRequestException('Vui lòng cung cấp mã khóa học (courseId).');
    }
    return this.lecturerService.deleteStudentProgressNote(
      user.id,
      studentId,
      courseId,
      noteId,
      user.role,
    );
  }

  @Get('dashboard')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Lấy dữ liệu tổng quan cho trang Dashboard Giảng viên',
  })
  @ApiResponse({
    status: 200,
    description: 'Dữ liệu tổng quan và tiến trình khóa học giảng viên.',
  })
  async getDashboardData(@CurrentUser() user: RequestUser) {
    return this.lecturerService.getDashboardData(user.id, user.role);
  }

  @Post('courses/:id/chapters')
  @HttpCode(HttpStatus.CREATED)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Thêm chương học mới cho khóa học' })
  async addChapter(
    @Param('id') courseId: string,
    @Body() body: { title: string },
    @CurrentUser() user: RequestUser,
  ) {
    return this.lecturerService.addChapter(user.id, courseId, user.role, body?.title);
  }

  @Put('chapters/:id')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Cập nhật tiêu đề chương học' })
  async updateChapter(
    @Param('id') chapterId: string,
    @Body() body: { title: string },
    @CurrentUser() user: RequestUser,
  ) {
    return this.lecturerService.updateChapter(
      user.id,
      chapterId,
      user.role,
      body?.title,
    );
  }

  @Delete('chapters/:id')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Xóa chương học' })
  async deleteChapter(
    @Param('id') chapterId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.lecturerService.deleteChapter(user.id, chapterId, user.role);
  }

  @Post('chapters/:id/lessons')
  @HttpCode(HttpStatus.CREATED)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Thêm bài học mới vào chương' })
  async addLesson(
    @Param('id') chapterId: string,
    @Body()
    body: {
      title: string;
      content?: string;
      videoUrl?: string;
      attachments?: LessonAttachmentInput[];
    },
    @CurrentUser() user: RequestUser,
  ) {
    return this.lecturerService.addLesson(user.id, chapterId, user.role, body);
  }

  @Put('lessons/:id')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Cập nhật bài học' })
  async updateLesson(
    @Param('id') lessonId: string,
    @Body()
    body: {
      title?: string;
      content?: string;
      videoUrl?: string;
      attachments?: LessonAttachmentInput[];
    },
    @CurrentUser() user: RequestUser,
  ) {
    return this.lecturerService.updateLesson(user.id, lessonId, user.role, body);
  }

  @Delete('lessons/:id')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Xóa bài học' })
  async deleteLesson(
    @Param('id') lessonId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.lecturerService.deleteLesson(user.id, lessonId, user.role);
  }

  @Post('upload/video')
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(
    FileInterceptor('video', {
      limits: { fileSize: 100 * 1024 * 1024 },
    }),
  )
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Tải lên video bài giảng lên Cloudinary' })
  async uploadVideo(@UploadedFile() file: UploadedFileDto): Promise<{ url: string }> {
    const url = await this.cloudinaryService.uploadVideo(file, 'lessons');
    return { url };
  }

  @Post('upload/solution')
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 10 * 1024 * 1024 },
    }),
  )
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Tải lên hình ảnh lời giải bài tập / đề thi lên Cloudinary' })
  async uploadSolutionFile(
    @UploadedFile() file: UploadedFileDto,
  ): Promise<{ url: string }> {
    if (!file) {
      throw new BadRequestException('Vui lòng chọn tệp hình ảnh hoặc tài liệu PDF lời giải.');
    }
    const url = await this.cloudinaryService.uploadImage(file, 'solutions');
    return { url };
  }

  @Post('upload/question-image')
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 10 * 1024 * 1024 },
    }),
  )
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Tải lên hình ảnh minh họa cho câu hỏi hoặc đáp án A/B/C/D' })
  async uploadQuestionImage(
    @UploadedFile() file: UploadedFileDto,
  ): Promise<{ url: string }> {
    if (!file) {
      throw new BadRequestException('Vui lòng chọn tệp hình ảnh minh họa.');
    }
    if (!file.mimetype?.startsWith('image/')) {
      throw new BadRequestException('Chỉ chấp nhận tệp hình ảnh (JPG, PNG, WEBP, GIF...).');
    }
    const url = await this.cloudinaryService.uploadImage(file, 'questions');
    return { url };
  }

  @Post('upload/document')
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 30 * 1024 * 1024 },
    }),
  )
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Tải lên tài liệu hoặc slide bài giảng lên Cloudinary' })
  async uploadDocument(
    @UploadedFile() file: UploadedFileDto,
  ): Promise<{ url: string; originalname: string }> {
    if (!file) {
      throw new BadRequestException('Vui lòng chọn tệp tài liệu để tải lên.');
    }
    return this.cloudinaryService.uploadDocument(file, 'documents');
  }

  @Get('assessments')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Lấy danh sách bài tập / bài kiểm tra của giảng viên' })
  @ApiResponse({ status: 200, description: 'Danh sách bài tập.' })
  async getAssessments(
    @CurrentUser() user: RequestUser,
    @Query('courseId') courseId?: string,
  ): Promise<LecturerAssessmentItem[]> {
    return this.lecturerService.getAssessments(user.id, user.role, courseId);
  }

  @Get('assessments/:id')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Lấy chi tiết đề thi và câu hỏi của một bài tập' })
  @ApiResponse({ status: 200, description: 'Chi tiết bài tập và danh sách câu hỏi.' })
  async getAssessmentDetail(
    @Param('id') assessmentId: string,
    @CurrentUser() user: RequestUser,
  ): Promise<LecturerAssessmentItem> {
    return this.lecturerService.getAssessmentById(user.id, assessmentId, user.role);
  }

  @Get('assessments/:id/results')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Lấy kết quả bài làm và thống kê của học sinh từ database' })
  @ApiResponse({ status: 200, description: 'Dữ liệu kết quả bài làm và thống kê.' })
  async getAssessmentResults(
    @Param('id') assessmentId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.lecturerService.getAssessmentResults(user.id, assessmentId, user.role);
  }

  @Put('submissions/:id/feedback')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Lưu nhận xét cho bài nộp của học sinh và gửi thông báo kết quả' })
  @ApiResponse({ status: 200, description: 'Lưu nhận xét thành công và đã gửi thông báo.' })
  async saveSubmissionFeedback(
    @Param('id') submissionId: string,
    @Body() body: { feedback: string },
    @CurrentUser() user: RequestUser,
  ) {
    return this.lecturerService.saveSubmissionFeedback(
      user.id,
      submissionId,
      body?.feedback ?? '',
      user.role,
    );
  }

  @Put('submissions/:id/grade')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Chấm điểm câu tự luận và cập nhật lời phê cho bài nộp' })
  @ApiResponse({ status: 200, description: 'Cập nhật điểm bài nộp thành công.' })
  async gradeSubmission(
    @Param('id') submissionId: string,
    @Body()
    body: {
      grades?: Array<{ questionId: string; score: number }>;
      feedback?: string;
    },
    @CurrentUser() user: RequestUser,
  ) {
    return this.lecturerService.gradeSubmission(
      user.id,
      submissionId,
      body || {},
      user.role,
    );
  }

  @Post('assessments')
  @HttpCode(HttpStatus.CREATED)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Tạo bài tập / bài kiểm tra mới trong database' })
  @ApiResponse({ status: 201, description: 'Bài tập đã được tạo thành công.' })
  async createAssessment(
    @Body() body: CreateAssessmentDto,
    @CurrentUser() user: RequestUser,
  ): Promise<LecturerAssessmentItem> {
    return this.lecturerService.createAssessment(user.id, body, user.role);
  }

  @Put('assessments/:id')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Cập nhật đề thi, thang điểm, đáp án hoặc lịch giao' })
  @ApiResponse({ status: 200, description: 'Bài tập đã được cập nhật thành công.' })
  async updateAssessment(
    @Param('id') assessmentId: string,
    @Body() body: UpdateAssessmentDto,
    @CurrentUser() user: RequestUser,
  ): Promise<LecturerAssessmentItem> {
    return this.lecturerService.updateAssessment(user.id, assessmentId, body, user.role);
  }

  @Delete('assessments/:id')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Xóa bài tập' })
  @ApiResponse({ status: 200, description: 'Xóa bài tập thành công.' })
  async deleteAssessment(
    @Param('id') assessmentId: string,
    @CurrentUser() user: RequestUser,
  ): Promise<{ success: boolean }> {
    return this.lecturerService.deleteAssessment(user.id, assessmentId, user.role);
  }

  @Post('assessments/:id/notify')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Gửi thông báo bài kiểm tra tới các học sinh trong khóa học' })
  @ApiResponse({ status: 200, description: 'Đã gửi thông báo thành công.' })
  async notifyAssessment(
    @Param('id') assessmentId: string,
    @Body() body: { targetStudentIds?: string[]; force?: boolean; customMessage?: string },
    @CurrentUser() user: RequestUser,
  ) {
    return this.lecturerService.notifyStudentsAboutAssessment(assessmentId, user.id, user.role, body);
  }

  @Get('discussions')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Lấy danh sách các câu hỏi thảo luận của học sinh trong các khóa học do giảng viên phụ trách' })
  @ApiResponse({ status: 200, description: 'Danh sách thảo luận kèm thống kê.' })
  async getDiscussions(
    @CurrentUser() user: RequestUser,
    @Query('courseId') courseId?: string,
    @Query('status') status?: 'ALL' | 'UNANSWERED' | 'ANSWERED',
    @Query('search') search?: string,
  ) {
    return this.lecturerService.getLecturerDiscussions(user.id, user.role, {
      courseId,
      status,
      search,
    });
  }

  @Get('question-bank')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Lấy danh sách câu hỏi trong ngân hàng câu hỏi dùng chung' })
  async getQuestionBank(
    @CurrentUser() user: RequestUser,
    @Query('courseId') courseId?: string,
    @Query('topic') topic?: string,
    @Query('difficulty') difficulty?: string,
    @Query('type') type?: string,
    @Query('search') search?: string,
    @Query('scope') scope?: 'ALL' | 'MINE' | 'SHARED',
  ): Promise<QuestionBankResponse> {
    return this.lecturerService.getQuestionBank(user.id, user.role, {
      courseId,
      topic,
      difficulty,
      type,
      search,
      scope,
    });
  }

  @Post('question-bank')
  @HttpCode(HttpStatus.CREATED)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Tạo câu hỏi mới trong ngân hàng câu hỏi' })
  async createQuestionBankItem(
    @Body() body: UpsertQuestionBankPayload,
    @CurrentUser() user: RequestUser,
  ): Promise<QuestionBankItemDto> {
    return this.lecturerService.createQuestionBankItem(user.id, user.role, body);
  }

  @Put('question-bank/:id')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Cập nhật câu hỏi trong ngân hàng câu hỏi' })
  async updateQuestionBankItem(
    @Param('id') itemId: string,
    @Body() body: Partial<UpsertQuestionBankPayload>,
    @CurrentUser() user: RequestUser,
  ): Promise<QuestionBankItemDto> {
    return this.lecturerService.updateQuestionBankItem(
      user.id,
      user.role,
      itemId,
      body,
    );
  }

  @Delete('question-bank/:id')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Xóa câu hỏi khỏi ngân hàng câu hỏi' })
  async deleteQuestionBankItem(
    @Param('id') itemId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.lecturerService.deleteQuestionBankItem(user.id, user.role, itemId);
  }

  @Post('question-bank/import-from-assessment')
  @HttpCode(HttpStatus.CREATED)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Lưu câu hỏi từ bài kiểm tra hiện có vào ngân hàng câu hỏi' })
  async importAssessmentToBank(
    @Body()
    body: {
      assessmentId: string;
      topic: string;
      difficulty?: QuestionDifficultyLevel;
      isShared?: boolean;
      questionIds?: string[];
    },
    @CurrentUser() user: RequestUser,
  ) {
    return this.lecturerService.importAssessmentQuestionsToBank(
      user.id,
      user.role,
      body,
    );
  }

  @Post('assessments/:id/pick-from-bank')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Bốc nhanh câu hỏi từ ngân hàng câu hỏi vào đề thi (ngẫu nhiên, chọn tay hoặc ma trận độ khó)' })
  async pickFromQuestionBank(
    @Param('id') assessmentId: string,
    @Body()
    body: {
      questionBankIds?: string[];
      courseId?: string;
      topic?: string;
      difficulty?: string;
      type?: string;
      count?: number;
      matrix?: Partial<Record<QuestionDifficultyLevel, number>>;
      mode?: 'append' | 'replace';
    },
    @CurrentUser() user: RequestUser,
  ) {
    return this.lecturerService.pickQuestionsFromBankToAssessment(
      user.id,
      user.role,
      assessmentId,
      body || {},
    );
  }

  @Get('lessons/:lessonId/flashcards')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Lấy danh sách thẻ ghi nhớ (Flashcards) của một bài học' })
  async getLessonFlashcards(
    @Param('lessonId') lessonId: string,
    @CurrentUser() user: RequestUser,
  ): Promise<{ lessonTitle: string; courseTitle: string; flashcards: LessonFlashcardDto[] }> {
    return this.lecturerService.getLessonFlashcards(user.id, user.role, lessonId);
  }

  @Put('lessons/:lessonId/flashcards')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Lưu toàn bộ bộ thẻ ghi nhớ (Flashcards) cho bài học' })
  async saveLessonFlashcards(
    @Param('lessonId') lessonId: string,
    @Body() body: { flashcards?: LessonFlashcardInput[] },
    @CurrentUser() user: RequestUser,
  ): Promise<{ lessonTitle: string; courseTitle: string; flashcards: LessonFlashcardDto[] }> {
    return this.lecturerService.saveLessonFlashcards(
      user.id,
      user.role,
      lessonId,
      body?.flashcards || [],
    );
  }

  @Post('lessons/:lessonId/flashcards/auto-generate')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Tự động gợi ý bộ thẻ ghi nhớ nhanh từ nội dung bài học & bài tập' })
  async autoGenerateLessonFlashcards(
    @Param('lessonId') lessonId: string,
    @CurrentUser() user: RequestUser,
  ): Promise<{ suggestions: LessonFlashcardInput[]; usedAi: boolean }> {
    return this.lecturerService.autoGenerateLessonFlashcards(user.id, user.role, lessonId);
  }

  @Get('feedbacks')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Thống kê phản hồi mức độ hiểu bài và đánh giá khóa học từ học sinh' })
  async getLecturerFeedbacks(
    @CurrentUser() user: RequestUser,
    @Query('courseId') courseId?: string,
    @Query('understanding') understanding?: 'ALL' | 'EASY' | 'NEED_EXPLANATION',
  ): Promise<LecturerFeedbackAnalyticsResponse> {
    return this.lecturerService.getLecturerFeedbackAnalytics(user.id, user.role, {
      courseId,
      understanding,
    });
  }
}
