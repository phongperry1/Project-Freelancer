import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Param,
  Query,
  Body,
  HttpCode,
  HttpStatus,
  BadRequestException,
  ForbiddenException,
  ParseUUIDPipe,
  Res,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import type { Response } from 'express';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiProperty,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { IsInt, IsNotEmpty, IsOptional, IsString, IsUUID, Min, MinLength } from 'class-validator';

import { CourseService } from './course.service.js';
import {
  CloudinaryService,
  type UploadedFileDto,
} from '../cloudinary/cloudinary.service.js';
import { JwtAuthGuard, RolesGuard } from '../auth/guards/index.js';
import {
  CurrentUser,
  OptionalAuth,
  Public,
  Roles,
  type RequestUser,
} from '../auth/decorators/index.js';

export class EnrollWithKeyDto {
  @ApiProperty({
    description: 'Mã Key tham gia khóa học (dùng 1 lần, định dạng: TKU-CHEM-XXXX-YYYY)',
    example: 'TKU-CHEM-8X92-KL41',
  })
  @IsNotEmpty({ message: 'Vui lòng nhập mã Key kích hoạt.' })
  @IsString({ message: 'Mã Key phải là chuỗi ký tự.' })
  @MinLength(6, { message: 'Mã Key kích hoạt phải có độ dài tối thiểu 6 ký tự.' })
  key!: string;
}

export class CreateCommentDto {
  @ApiProperty({
    description: 'Nội dung câu hỏi hoặc phản hồi thảo luận',
    example: 'Thầy cho em hỏi ở mốc 05:24 tại sao chất X lại phản ứng tạo kết tủa?',
  })
  @IsNotEmpty({ message: 'Nội dung thảo luận không được để trống.' })
  @IsString({ message: 'Nội dung thảo luận phải là chuỗi ký tự.' })
  content!: string;

  @ApiProperty({
    description: 'Mã UUID của câu hỏi gốc nếu là câu trả lời phân cấp (Nested Reply)',
    required: false,
    example: 'd290f1ee-6c54-4b01-90e6-d701748f0851',
  })
  @IsOptional()
  @IsUUID(undefined, { message: 'Mã câu hỏi gốc không đúng định dạng UUID.' })
  parentId?: string;

  @ApiProperty({
    description: 'Mốc thời gian video bài giảng (tính bằng giây, ví dụ 324 cho 05:24)',
    required: false,
    example: 324,
  })
  @IsOptional()
  @IsInt({ message: 'Mốc thời gian video phải là số nguyên (giây).' })
  @Min(0, { message: 'Mốc thời gian video không được là số âm.' })
  videoTimestamp?: number;
}

export class CreateLessonNoteDto {
  @ApiProperty({
    description: 'Nội dung ghi chú của học sinh',
    example: 'Este no, đơn chức mạch hở: CnH2nO2 (n >= 2).',
  })
  @IsNotEmpty({ message: 'Nội dung ghi chú không được để trống.' })
  @IsString({ message: 'Nội dung ghi chú phải là chuỗi ký tự.' })
  content!: string;

  @ApiProperty({
    description: 'Mốc thời gian video bài giảng tính theo giây (ví dụ: 225 = 03:45)',
    example: 225,
    required: false,
  })
  @IsOptional()
  @IsInt({ message: 'Mốc thời gian video phải là số nguyên giây.' })
  @Min(0, { message: 'Mốc thời gian không được âm.' })
  videoTimestamp?: number;
}

export class UpdateLessonNoteDto {
  @ApiProperty({
    description: 'Nội dung ghi chú cập nhật',
    example: 'Este no, đơn chức mạch hở: CnH2nO2 (n >= 2). Phản ứng thủy phân kiềm là phản ứng một chiều.',
    required: false,
  })
  @IsOptional()
  @IsString({ message: 'Nội dung ghi chú phải là chuỗi ký tự.' })
  content?: string;

  @ApiProperty({
    description: 'Mốc thời gian video bài giảng tính theo giây',
    example: 240,
    required: false,
  })
  @IsOptional()
  @IsInt({ message: 'Mốc thời gian video phải là số nguyên giây.' })
  @Min(0, { message: 'Mốc thời gian không được âm.' })
  videoTimestamp?: number;
}

@ApiTags('Courses')
@Controller('api/v1/courses')
@UseGuards(JwtAuthGuard, RolesGuard)
export class CourseController {
  constructor(
    private readonly courseService: CourseService,
    private readonly cloudinaryService: CloudinaryService,
  ) {}

  private extractOptionalStudentId(user?: RequestUser): string | null {
    if (!user) return null;
    if (user.role !== 'STUDENT') {
      throw new ForbiddenException(
        'Chỉ tài khoản Học sinh mới có quyền truy cập vào chức năng này.',
      );
    }
    return user.id;
  }

  @OptionalAuth()
  @Get()
  @ApiOperation({ summary: 'Lấy danh sách các khóa học công khai đang hoạt động' })
  @ApiQuery({
    name: 'grade',
    required: false,
    description: 'Khối lớp cần lọc (all, 10, 11, 12, exam)',
  })
  @ApiQuery({
    name: 'search',
    required: false,
    description: 'Từ khóa tìm kiếm theo tên hoặc mô tả khóa học',
  })
  @ApiResponse({ status: 200, description: 'Danh sách khóa học kèm thống kê tổng' })
  async getPublicCourses(
    @Query('grade') grade?: string,
    @Query('search') search?: string,
    @CurrentUser() user?: RequestUser,
  ) {
    return this.courseService.getPublicCourses({ grade, search }, user?.id, user?.role);
  }

  @OptionalAuth()
  @Get('student/lessons')
  @ApiOperation({ summary: 'Lấy dữ liệu tổng quan kho bài giảng dành cho học sinh' })
  @ApiQuery({
    name: 'grade',
    required: false,
    description: 'Lọc bài giảng theo khối lớp (all, 10, 11, 12, exam)',
  })
  @ApiQuery({
    name: 'courseId',
    required: false,
    description: 'Lọc bài giảng theo khóa học cụ thể',
  })
  @ApiQuery({
    name: 'search',
    required: false,
    description: 'Tìm kiếm bài giảng theo tên hoặc chuyên đề',
  })
  @ApiResponse({ status: 200, description: 'Danh sách bài giảng, bài học đang dở và thống kê' })
  async getStudentLessonsOverview(
    @Query('grade') grade?: string,
    @Query('courseId') courseId?: string,
    @Query('search') search?: string,
    @CurrentUser() user?: RequestUser,
  ) {
    const studentId = this.extractOptionalStudentId(user);
    return this.courseService.getStudentLessonsOverview(studentId, {
      grade,
      courseId,
      search,
    });
  }

  @Roles('STUDENT')
  @Get('student/wrong-questions')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Tổng hợp kho câu hỏi học sinh đã làm sai để ôn tập lại' })
  @ApiQuery({
    name: 'courseId',
    required: false,
    description: 'Lọc theo mã khóa học',
  })
  @ApiResponse({ status: 200, description: 'Danh sách câu hỏi làm sai và dữ liệu luyện tập' })
  async getStudentWrongQuestions(
    @CurrentUser('id') studentId: string,
    @Query('courseId') courseId?: string,
  ) {
    return this.courseService.getStudentWrongQuestions(studentId, courseId);
  }

  @Roles('STUDENT')
  @Get('student/practice-bank/meta')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Thống kê chuyên đề & số lượng câu hỏi theo 4 mức độ để học sinh tự tạo đề luyện tập' })
  async getStudentPracticeBankMeta(
    @CurrentUser('id') studentId: string,
    @Query('courseId') courseId?: string,
    @Query('topic') topic?: string,
  ) {
    return this.courseService.getStudentPracticeBankMeta(studentId, courseId, topic);
  }

  @Roles('STUDENT')
  @Post('student/practice-bank/generate')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Học sinh tự sinh đề luyện tập tương tác theo ma trận độ khó từ ngân hàng câu hỏi' })
  async generateStudentPracticeExam(
    @CurrentUser('id') studentId: string,
    @Body()
    body: {
      courseId?: string;
      topic?: string;
      matrix?: Partial<Record<'RECOGNITION' | 'UNDERSTANDING' | 'APPLICATION' | 'HIGH_APPLICATION', number>>;
    },
  ) {
    return this.courseService.generateStudentPracticeExam(studentId, body || {});
  }

  @Roles('STUDENT')
  @Get('student/certificates')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Lấy danh sách chứng nhận hoàn thành khóa học của học sinh' })
  @ApiResponse({ status: 200, description: 'Danh sách chứng nhận đã đạt' })
  async getStudentCertificates(@CurrentUser('id') studentId: string) {
    return this.courseService.getStudentCertificates(studentId);
  }

  @Roles('STUDENT')
  @Get('student/study-summary')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Thống kê chuỗi ngày học, mục tiêu tuần và bài học tiếp theo' })
  @ApiResponse({ status: 200, description: 'Tổng hợp dữ liệu gắn kết học tập' })
  async getStudentStudySummary(@CurrentUser('id') studentId: string) {
    return this.courseService.getStudentStudySummary(studentId);
  }

  @Roles('STUDENT')
  @Patch('student/weekly-goal')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Cập nhật mục tiêu số bài học trong tuần của học sinh' })
  @ApiResponse({ status: 200, description: 'Đã cập nhật mục tiêu tuần' })
  async updateStudentWeeklyGoal(
    @CurrentUser('id') studentId: string,
    @Body() body: { weeklyGoalLessons?: number },
  ) {
    return this.courseService.updateStudentWeeklyGoal(
      studentId,
      Number(body?.weeklyGoalLessons ?? 5),
    );
  }

  @OptionalAuth()
  @Get('discussions')
  @ApiOperation({ summary: 'Lấy danh sách các câu hỏi thảo luận công khai (Student Q&A Hub)' })
  @ApiQuery({
    name: 'grade',
    required: false,
    description: 'Lọc theo khối lớp (all, 10, 11, 12, exam)',
  })
  @ApiQuery({
    name: 'courseId',
    required: false,
    description: 'Lọc theo khóa học cụ thể',
  })
  @ApiQuery({
    name: 'search',
    required: false,
    description: 'Tìm kiếm theo nội dung câu hỏi hoặc bài học',
  })
  @ApiQuery({
    name: 'status',
    required: false,
    description: 'Lọc theo trạng thái (ALL, ANSWERED, WAITING, MY_QUESTIONS)',
  })
  @ApiResponse({ status: 200, description: 'Danh sách câu hỏi thảo luận kèm phản hồi và thống kê' })
  async getPublicDiscussions(
    @Query('grade') grade?: string,
    @Query('courseId') courseId?: string,
    @Query('search') search?: string,
    @Query('status') status?: string,
    @CurrentUser() user?: RequestUser,
  ) {
    const studentId = this.extractOptionalStudentId(user);
    return this.courseService.getPublicDiscussions({ grade, courseId, search, status }, studentId);
  }

  @Public()
  @Get('certificates/verify/:code')
  @ApiOperation({ summary: 'Xác thực công khai tính hợp lệ của mã chứng nhận khóa học' })
  @ApiParam({ name: 'code', description: 'Mã chứng nhận (ví dụ TKU-CERT-XXXXXX)' })
  async verifyCertificateByCode(@Param('code') code: string) {
    return this.courseService.verifyCertificateByCode(code);
  }

  @Public()
  @Get(':id/preview')
  @ApiOperation({ summary: 'Xem thông tin video học thử công khai của khóa học' })
  @ApiParam({ name: 'id', description: 'Mã UUID của khóa học' })
  @ApiResponse({ status: 200, description: 'Thông tin bài học thử công khai (không lộ video khóa)' })
  @ApiResponse({ status: 404, description: 'Không tìm thấy khóa học' })
  async getCoursePreview(@Param('id', ParseUUIDPipe) id: string) {
    return this.courseService.getCoursePreview(id);
  }

  @Public()
  @Get(':id')
  @ApiOperation({ summary: 'Xem chi tiết khóa học công khai theo ID' })
  @ApiParam({ name: 'id', description: 'Mã UUID của khóa học' })
  @ApiResponse({ status: 200, description: 'Chi tiết khóa học và cấu trúc chương mục' })
  @ApiResponse({ status: 404, description: 'Không tìm thấy khóa học hoặc mã ID không hợp lệ' })
  async getPublicCourseById(@Param('id', ParseUUIDPipe) id: string) {
    return this.courseService.getPublicCourseById(id);
  }

  @OptionalAuth()
  @Get(':id/my-enrollment')
  @ApiOperation({ summary: 'Kiểm tra trạng thái tham gia khóa học của học sinh' })
  @ApiParam({ name: 'id', description: 'Mã UUID của khóa học' })
  @ApiResponse({ status: 200, description: 'Thông tin trạng thái ghi danh' })
  async checkMyEnrollment(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user?: RequestUser,
  ) {
    return this.courseService.checkStudentEnrollment(id, user?.id, user?.role);
  }

  @Roles('STUDENT')
  @Post(':id/enroll-with-key')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Học sinh kích hoạt mã Key 1 lần để tham gia khóa học' })
  @ApiParam({ name: 'id', description: 'Mã UUID của khóa học' })
  @ApiResponse({ status: 200, description: 'Kích hoạt thành công và ghi danh khóa học' })
  @ApiResponse({ status: 400, description: 'Key đã dùng, hết hạn hoặc không hợp lệ' })
  @ApiResponse({ status: 401, description: 'Chưa đăng nhập' })
  @ApiResponse({ status: 403, description: 'Tài khoản Giảng viên / Quản trị viên không áp dụng mã Key học sinh' })
  @ApiResponse({ status: 404, description: 'Mã key hoặc khóa học không tồn tại' })
  async enrollWithKey(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: EnrollWithKeyDto,
    @CurrentUser('id') studentId: string,
  ) {
    if (!body?.key?.trim()) {
      throw new BadRequestException('Vui lòng nhập mã Key kích hoạt.');
    }

    return this.courseService.enrollWithKey(id, studentId, body.key);
  }

  @Roles('STUDENT')
  @Post(':id/enroll-free')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Học sinh đăng ký tham gia khóa học miễn phí (không cần mã Key)' })
  @ApiParam({ name: 'id', description: 'Mã UUID của khóa học' })
  @ApiResponse({ status: 200, description: 'Đăng ký thành công và ghi danh khóa học' })
  @ApiResponse({ status: 401, description: 'Chưa đăng nhập' })
  @ApiResponse({ status: 403, description: 'Tài khoản Giảng viên / Quản trị viên không áp dụng ghi danh học sinh' })
  @ApiResponse({ status: 404, description: 'Khóa học không tồn tại' })
  async enrollFree(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('id') studentId: string,
  ) {
    return this.courseService.enrollFree(id, studentId);
  }

  @Roles('STUDENT')
  @Get(':id/learn')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Lấy dữ liệu phòng học và danh mục bài giảng của khóa học' })
  @ApiParam({ name: 'id', description: 'Mã UUID của khóa học' })
  @ApiResponse({ status: 200, description: 'Dữ liệu toàn bộ phòng học kèm tiến độ học tập' })
  @ApiResponse({ status: 401, description: 'Chưa đăng nhập' })
  @ApiResponse({ status: 403, description: 'Chưa ghi danh khóa học' })
  async getCourseLearningRoom(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('id') studentId: string,
  ) {
    return this.courseService.getCourseLearningRoom(id, studentId);
  }

  @Roles('STUDENT')
  @Post(':id/lessons/:lessonId/progress')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Lưu tiến độ học tập của bài giảng (thời gian xem / hoàn thành)' })
  @ApiParam({ name: 'id', description: 'Mã UUID của khóa học' })
  @ApiParam({ name: 'lessonId', description: 'Mã UUID của bài học' })
  @ApiResponse({ status: 200, description: 'Cập nhật tiến độ thành công' })
  @ApiResponse({ status: 401, description: 'Chưa đăng nhập' })
  async updateLessonProgress(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @Body() body: { isCompleted?: boolean; lastPosition?: number; progressPercent?: number },
    @CurrentUser('id') studentId: string,
  ) {
    return this.courseService.updateLessonProgress(id, lessonId, studentId, body);
  }

  @Roles('STUDENT')
  @Post(':id/lessons/:lessonId/bookmark')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Đánh dấu hoặc bỏ đánh dấu bài học yêu thích' })
  @ApiParam({ name: 'id', description: 'Mã UUID của khóa học' })
  @ApiParam({ name: 'lessonId', description: 'Mã UUID của bài học' })
  @ApiResponse({ status: 200, description: 'Cập nhật trạng thái lưu bài học thành công' })
  async toggleLessonBookmark(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @CurrentUser('id') studentId: string,
  ) {
    return this.courseService.toggleLessonBookmark(id, lessonId, studentId);
  }

  @Roles('STUDENT')
  @Get(':id/certificate')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Kiểm tra điều kiện và nhận chứng nhận hoàn thành khóa học' })
  @ApiParam({ name: 'id', description: 'Mã UUID của khóa học' })
  @ApiResponse({ status: 200, description: 'Tổng kết tiến độ và thông tin chứng nhận khóa học' })
  async getCourseCertificate(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('id') studentId: string,
  ) {
    return this.courseService.getCourseCertificate(id, studentId);
  }

  @Roles('STUDENT')
  @Get(':id/assessments')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Lấy danh sách bài tập và đề thi của khóa học cho học sinh' })
  @ApiParam({ name: 'id', description: 'Mã UUID của khóa học' })
  @ApiQuery({ name: 'lessonId', required: false, description: 'Lọc bài tập theo bài học cụ thể' })
  @ApiResponse({ status: 200, description: 'Danh sách bài tập và đề thi' })
  @ApiResponse({ status: 401, description: 'Chưa đăng nhập' })
  async getStudentAssessments(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('id') studentId: string,
    @Query('lessonId') lessonId?: string,
  ) {
    return this.courseService.getStudentAssessments(id, studentId, lessonId);
  }

  @Roles('STUDENT')
  @Get(':id/assessments/:assessmentId/overview')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Lấy thông tin tổng quan & quy định trước khi vào phòng thi' })
  @ApiParam({ name: 'id', description: 'Mã UUID của khóa học' })
  @ApiParam({ name: 'assessmentId', description: 'Mã UUID của đề thi' })
  @ApiResponse({ status: 200, description: 'Thông tin tổng quan bài kiểm tra' })
  @ApiResponse({ status: 401, description: 'Chưa đăng nhập' })
  async getAssessmentOverview(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('assessmentId', ParseUUIDPipe) assessmentId: string,
    @CurrentUser('id') studentId: string,
  ) {
    return this.courseService.getAssessmentOverview(id, assessmentId, studentId);
  }

  @Roles('STUDENT')
  @Get(':id/assessments/:assessmentId/take')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Lấy dữ liệu đề thi để học sinh làm bài trực tuyến (bảo mật)' })
  @ApiParam({ name: 'id', description: 'Mã UUID của khóa học' })
  @ApiParam({ name: 'assessmentId', description: 'Mã UUID của đề thi' })
  @ApiResponse({ status: 200, description: 'Dữ liệu đề thi và câu hỏi' })
  @ApiResponse({ status: 401, description: 'Chưa đăng nhập' })
  async getAssessmentForTake(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('assessmentId', ParseUUIDPipe) assessmentId: string,
    @CurrentUser('id') studentId: string,
  ) {
    return this.courseService.getAssessmentForTake(id, assessmentId, studentId);
  }

  @Roles('STUDENT')
  @Post(':id/assessments/:assessmentId/upload-answer')
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 10 * 1024 * 1024 },
    }),
  )
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Học sinh tải ảnh bài làm tự luận / giấy nháp lên Cloudinary' })
  @ApiParam({ name: 'id', description: 'Mã UUID của khóa học' })
  @ApiParam({ name: 'assessmentId', description: 'Mã UUID của đề thi' })
  @ApiResponse({ status: 200, description: 'Trả về URL ảnh bài làm' })
  async uploadEssayAnswerImage(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('assessmentId', ParseUUIDPipe) assessmentId: string,
    @UploadedFile() file: UploadedFileDto,
    @CurrentUser('id') studentId: string,
  ): Promise<{ url: string }> {
    if (!file) {
      throw new BadRequestException('Vui lòng chọn hình ảnh bài làm để tải lên.');
    }
    if (!file.mimetype?.startsWith('image/')) {
      throw new BadRequestException('Chỉ chấp nhận tệp hình ảnh (JPG, PNG, WEBP...).');
    }
    await this.courseService.assertStudentAssessmentAccess(id, assessmentId, studentId);
    const url = await this.cloudinaryService.uploadImage(file, 'essay-answers');
    return { url };
  }

  @Roles('STUDENT')
  @Put(':id/assessments/:assessmentId/draft')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Tự động lưu nháp bài thi và nhật ký giám sát lên server' })
  async saveAssessmentDraft(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('assessmentId', ParseUUIDPipe) assessmentId: string,
    @Body()
    body: {
      answers?: Record<
        string,
        {
          selectedOptionId?: string;
          selectedOptionIds?: string[];
          answerText?: string;
          answerImageUrl?: string;
        }
      >;
      flaggedQuestionIds?: string[];
      antiCheat?: {
        tabSwitchCount?: number;
        fullscreenExitCount?: number;
        violationLogs?: Array<{
          type: 'TAB_SWITCH' | 'FULLSCREEN_EXIT';
          timestamp: string;
          detail?: string;
        }>;
      };
    },
    @CurrentUser('id') studentId: string,
  ) {
    return this.courseService.saveAssessmentDraft(id, assessmentId, studentId, body || {});
  }

  @Roles('STUDENT')
  @Post(':id/assessments/:assessmentId/submit')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Nộp bài thi trực tuyến và tự động chấm điểm' })
  @ApiParam({ name: 'id', description: 'Mã UUID của khóa học' })
  @ApiParam({ name: 'assessmentId', description: 'Mã UUID của đề thi' })
  @ApiResponse({ status: 200, description: 'Chấm điểm và nộp bài thành công' })
  @ApiResponse({ status: 401, description: 'Chưa đăng nhập' })
  async submitAssessment(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('assessmentId', ParseUUIDPipe) assessmentId: string,
    @Body()
    body: {
      answers: Array<{
        questionId: string;
        selectedOptionId?: string;
        selectedOptionIds?: string[];
        answerText?: string;
        answerImageUrl?: string;
      }>;
      antiCheat?: {
        tabSwitchCount?: number;
        fullscreenExitCount?: number;
        violationLogs?: Array<{
          type: 'TAB_SWITCH' | 'FULLSCREEN_EXIT';
          timestamp: string;
          detail?: string;
        }>;
      };
    },
    @CurrentUser('id') studentId: string,
  ) {
    return this.courseService.submitAssessment(id, assessmentId, studentId, body);
  }

  @Roles('STUDENT')
  @Get(':id/assessments/:assessmentId/results/:submissionId')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Xem kết quả bài làm, lời giải chi tiết và file viết tay của đề thi' })
  @ApiParam({ name: 'id', description: 'Mã UUID của khóa học' })
  @ApiParam({ name: 'assessmentId', description: 'Mã UUID của đề thi' })
  @ApiParam({ name: 'submissionId', description: 'Mã UUID của lần thi' })
  @ApiResponse({ status: 200, description: 'Kết quả chi tiết bài thi' })
  @ApiResponse({ status: 401, description: 'Chưa đăng nhập' })
  async getAssessmentResult(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('assessmentId', ParseUUIDPipe) assessmentId: string,
    @Param('submissionId', ParseUUIDPipe) submissionId: string,
    @CurrentUser('id') studentId: string,
  ) {
    return this.courseService.getAssessmentResult(id, assessmentId, submissionId, studentId);
  }

  @Roles('STUDENT')
  @Get(':id/assessments/:assessmentId/history')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Xem lịch sử các lần thi của học sinh cho đề thi này' })
  @ApiParam({ name: 'id', description: 'Mã UUID của khóa học' })
  @ApiParam({ name: 'assessmentId', description: 'Mã UUID của đề thi' })
  @ApiResponse({ status: 200, description: 'Lịch sử các lần thi' })
  @ApiResponse({ status: 401, description: 'Chưa đăng nhập' })
  async getAssessmentHistory(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('assessmentId', ParseUUIDPipe) assessmentId: string,
    @CurrentUser('id') studentId: string,
  ) {
    return this.courseService.getAssessmentHistory(id, assessmentId, studentId);
  }

  @Public()
  @Get(':id/lessons/:lessonId/comments')
  @ApiOperation({ summary: 'Lấy danh sách thảo luận / Q&A cộng đồng của bài học' })
  @ApiParam({ name: 'id', description: 'Mã UUID của khóa học' })
  @ApiParam({ name: 'lessonId', description: 'Mã UUID của bài học' })
  @ApiResponse({ status: 200, description: 'Danh sách câu hỏi thảo luận kèm các phản hồi phân cấp' })
  async getLessonComments(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
  ) {
    return this.courseService.getLessonComments(id, lessonId);
  }

  @Post(':id/lessons/:lessonId/comments')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Đặt câu hỏi hoặc gửi phản hồi thảo luận kèm mốc thời gian video' })
  @ApiParam({ name: 'id', description: 'Mã UUID của khóa học' })
  @ApiParam({ name: 'lessonId', description: 'Mã UUID của bài học' })
  @ApiResponse({ status: 201, description: 'Đăng bình luận thành công' })
  @ApiResponse({ status: 401, description: 'Chưa đăng nhập' })
  async createLessonComment(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @Body() body: CreateCommentDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.courseService.createLessonComment(
      id,
      lessonId,
      user.id,
      user.role || 'STUDENT',
      body,
    );
  }

  @Roles('TEACHER', 'ADMIN')
  @Patch(':id/lessons/:lessonId/comments/:commentId/pin')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Ghim / Bỏ ghim câu trả lời chuẩn xác (Chỉ Giảng viên / Admin)' })
  @ApiParam({ name: 'id', description: 'Mã UUID của khóa học' })
  @ApiParam({ name: 'lessonId', description: 'Mã UUID của bài học' })
  @ApiParam({ name: 'commentId', description: 'Mã UUID của bình luận' })
  @ApiResponse({ status: 200, description: 'Cập nhật trạng thái ghim thành công' })
  @ApiResponse({ status: 401, description: 'Chưa đăng nhập' })
  @ApiResponse({ status: 403, description: 'Không có quyền ghim câu trả lời' })
  async togglePinComment(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @Param('commentId', ParseUUIDPipe) commentId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.courseService.togglePinComment(
      id,
      lessonId,
      commentId,
      user.id,
      user.role || 'STUDENT',
    );
  }

  @Delete(':id/lessons/:lessonId/comments/:commentId')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Xóa bình luận thảo luận (Tác giả, Giảng viên hoặc Admin)' })
  @ApiParam({ name: 'id', description: 'Mã UUID của khóa học' })
  @ApiParam({ name: 'lessonId', description: 'Mã UUID của bài học' })
  @ApiParam({ name: 'commentId', description: 'Mã UUID của bình luận' })
  @ApiResponse({ status: 200, description: 'Xóa bình luận thành công' })
  @ApiResponse({ status: 401, description: 'Chưa đăng nhập' })
  @ApiResponse({ status: 403, description: 'Không có quyền xóa bình luận' })
  async deleteLessonComment(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @Param('commentId', ParseUUIDPipe) commentId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.courseService.deleteLessonComment(
      id,
      lessonId,
      commentId,
      user.id,
      user.role || 'STUDENT',
    );
  }

  @Roles('STUDENT')
  @Get(':id/lessons/:lessonId/notes')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Lấy danh sách ghi chú của học sinh trong bài học' })
  @ApiParam({ name: 'id', description: 'Mã UUID của khóa học' })
  @ApiParam({ name: 'lessonId', description: 'Mã UUID của bài học' })
  @ApiResponse({ status: 200, description: 'Danh sách ghi chú kèm mốc thời gian video' })
  async getLessonNotes(
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @CurrentUser('id') studentId: string,
  ) {
    return this.courseService.getLessonNotes(lessonId, studentId);
  }

  @Roles('STUDENT')
  @Post(':id/lessons/:lessonId/notes')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Tạo mới ghi chú / đánh dấu mốc thời gian bài giảng' })
  @ApiParam({ name: 'id', description: 'Mã UUID của khóa học' })
  @ApiParam({ name: 'lessonId', description: 'Mã UUID của bài học' })
  @ApiResponse({ status: 201, description: 'Ghi chú được lưu thành công vào cơ sở dữ liệu' })
  async createLessonNote(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @Body() dto: CreateLessonNoteDto,
    @CurrentUser('id') studentId: string,
  ) {
    return this.courseService.createLessonNote(id, lessonId, studentId, dto);
  }

  @Roles('STUDENT')
  @Patch(':id/lessons/:lessonId/notes/:noteId')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Cập nhật nội dung hoặc mốc thời gian ghi chú' })
  @ApiParam({ name: 'id', description: 'Mã UUID của khóa học' })
  @ApiParam({ name: 'lessonId', description: 'Mã UUID của bài học' })
  @ApiParam({ name: 'noteId', description: 'Mã UUID của ghi chú' })
  @ApiResponse({ status: 200, description: 'Cập nhật ghi chú thành công' })
  async updateLessonNote(
    @Param('noteId', ParseUUIDPipe) noteId: string,
    @Body() dto: UpdateLessonNoteDto,
    @CurrentUser('id') studentId: string,
  ) {
    return this.courseService.updateLessonNote(noteId, studentId, dto);
  }

  @Roles('STUDENT')
  @Delete(':id/lessons/:lessonId/notes/:noteId')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Xóa ghi chú bài học' })
  @ApiParam({ name: 'id', description: 'Mã UUID của khóa học' })
  @ApiParam({ name: 'lessonId', description: 'Mã UUID của bài học' })
  @ApiParam({ name: 'noteId', description: 'Mã UUID của ghi chú' })
  @ApiResponse({ status: 200, description: 'Đã xóa ghi chú' })
  async deleteLessonNote(
    @Param('noteId', ParseUUIDPipe) noteId: string,
    @CurrentUser('id') studentId: string,
  ) {
    return this.courseService.deleteLessonNote(noteId, studentId);
  }

  @Roles('STUDENT', 'TEACHER', 'ADMIN')
  @Get(':id/lessons/:lessonId/feedback')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Lấy danh sách và trạng thái phản hồi mức độ hiểu bài trên bài học' })
  async getLessonFeedback(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.courseService.getLessonFeedback(id, lessonId, user.id, user.role);
  }

  @Roles('STUDENT')
  @Post(':id/lessons/:lessonId/feedback')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Gửi hoặc cập nhật phản hồi mức độ hiểu bài (Dễ hiểu / Cần giải thích thêm)' })
  async upsertLessonFeedback(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @Body() body: { understanding: 'EASY' | 'NEED_EXPLANATION'; comment?: string; rating?: number },
    @CurrentUser('id') studentId: string,
  ) {
    return this.courseService.upsertLessonFeedback(id, lessonId, studentId, body || {});
  }

  @Roles('STUDENT', 'TEACHER', 'ADMIN')
  @Delete(':id/lessons/:lessonId/feedback/:feedbackId')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Xóa góp ý bài giảng đã gửi' })
  async deleteLessonFeedback(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @Param('feedbackId', ParseUUIDPipe) feedbackId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.courseService.deleteLessonFeedback(
      id,
      lessonId,
      feedbackId,
      user.id,
      user.role,
    );
  }

  @OptionalAuth()
  @Get(':id/reviews')
  @ApiOperation({ summary: 'Lấy danh sách đánh giá chất lượng khóa học' })
  async getCourseReviews(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user?: RequestUser,
  ) {
    return this.courseService.getCourseReviews(id, user?.id ?? null);
  }

  @Roles('STUDENT')
  @Post(':id/reviews')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Gửi hoặc cập nhật đánh giá sao và nhận xét về khóa học' })
  async upsertCourseReview(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: { rating: number; comment?: string },
    @CurrentUser('id') studentId: string,
  ) {
    return this.courseService.upsertCourseReview(id, studentId, body || {});
  }

  @Roles('STUDENT')
  @Get(':id/lessons/:lessonId/flashcards')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Lấy danh sách thẻ ghi nhớ nhanh (Flashcards) của bài học' })
  async getStudentLessonFlashcards(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @CurrentUser('id') studentId: string,
  ) {
    return this.courseService.getStudentLessonFlashcards(id, lessonId, studentId);
  }

  @Roles('STUDENT')
  @Post(':id/lessons/:lessonId/flashcards/:flashcardId/progress')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Cập nhật trạng thái đã nhớ / cần ôn lại thẻ Flashcard' })
  async updateStudentFlashcardProgress(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @Param('flashcardId', ParseUUIDPipe) flashcardId: string,
    @Body() body: { isMastered?: boolean },
    @CurrentUser('id') studentId: string,
  ) {
    return this.courseService.updateStudentFlashcardProgress(
      id,
      lessonId,
      flashcardId,
      studentId,
      Boolean(body?.isMastered),
    );
  }

  @Roles('STUDENT', 'TEACHER', 'ADMIN')
  @Get(':id/attachments/:attachmentId/file')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Tải hoặc xem trước trực tiếp tệp tài liệu / slide đính kèm' })
  async getCourseAttachmentFile(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('attachmentId', ParseUUIDPipe) attachmentId: string,
    @Query('disposition') disposition: string | undefined,
    @CurrentUser() user: RequestUser,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const payload = await this.courseService.getCourseAttachmentFile(
      id,
      attachmentId,
      user.id,
      user.role,
    );

    const dispositionType = disposition === 'inline' ? 'inline' : 'attachment';
    const asciiFallback =
      payload.filename
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^\x20-\x7E]/g, '_') || 'document';

    res.setHeader('Content-Type', payload.contentType);
    res.setHeader(
      'Content-Disposition',
      `${dispositionType}; filename="${asciiFallback}"; filename*=UTF-8''${encodeURIComponent(payload.filename)}`,
    );
    res.setHeader('Cache-Control', 'private, max-age=300');

    return new StreamableFile(payload.buffer);
  }
}
