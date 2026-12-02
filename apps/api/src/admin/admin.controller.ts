import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Param,
  ParseUUIDPipe,
  Body,
  HttpCode,
  HttpStatus,
  Query,
  UploadedFile,
  UseInterceptors,
  UseGuards,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard, RolesGuard } from '../auth/guards/index.js';
import { CurrentUser, Roles, type RequestUser } from '../auth/decorators/index.js';

import {
  AdminService,
  type DashboardStatsResponse,
  type AdminCoursesResponse,
  type AdminCourseItem,
  type AdminUsersResponse,
  type AdminUserItem,
  type AdminUserDetailResponse,
  type AdminActivationKeysResponse,
  type AdminActivationKeyItem,
  type AdminAuditLogsResponse,
} from './admin.service.js';
import {
  CreateCourseDto,
  UpdateCourseDto,
  CreateChapterDto,
  CreateActivationKeysDto,
} from './dto/course.dto.js';
import {
  UpdateUserStatusDto,
  CreateUserDto,
  BulkCreateUsersDto,
} from './dto/user.dto.js';

import {
  CloudinaryService,
  type UploadedFileDto,
} from '../cloudinary/cloudinary.service.js';

@ApiTags('Admin')
@Controller('api/v1/admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN')
export class AdminController {
  constructor(
    private readonly adminService: AdminService,
    private readonly cloudinaryService: CloudinaryService,
  ) {}

  @Get('dashboard')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Lấy dữ liệu thống kê tổng quan cho Admin Dashboard',
  })
  @ApiResponse({
    status: 200,
    description: 'Thống kê tổng quan hệ thống.',
  })
  async getDashboard(): Promise<DashboardStatsResponse> {
    return this.adminService.getDashboardStats();
  }

  @Get('courses')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Lấy danh sách khóa học và thống kê cho trang quản lý khóa học',
  })
  @ApiResponse({
    status: 200,
    description: 'Danh sách khóa học và thống kê phân loại.',
  })
  async getCourses(): Promise<AdminCoursesResponse> {
    return this.adminService.getAdminCourses();
  }

  @Post('courses')
  @HttpCode(HttpStatus.CREATED)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Tạo khóa học mới dành cho admin',
  })
  @ApiResponse({
    status: 201,
    description: 'Khóa học được tạo thành công.',
  })
  async createCourse(
    @Body() body: CreateCourseDto,
    @CurrentUser() actor: RequestUser,
  ): Promise<AdminCourseItem> {
    return this.adminService.createCourse(body, actor);
  }

  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @Post('courses/upload-thumbnail')
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 5 * 1024 * 1024 },
    }),
  )
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Tải lên ảnh bìa khóa học lên Cloudinary',
  })
  @ApiResponse({
    status: 200,
    description: 'Đường dẫn ảnh bìa đã tải lên thành công.',
  })
  async uploadCourseThumbnail(
    @UploadedFile() file: UploadedFileDto,
  ): Promise<{ url: string }> {
    const url = await this.cloudinaryService.uploadImage(file, 'courses', {
      allowPdf: false,
    });
    return { url };
  }

  @Get('courses/:id')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Lấy chi tiết khóa học theo ID',
  })
  @ApiResponse({
    status: 200,
    description: 'Chi tiết thông tin khóa học kèm chương học và bài giảng.',
  })
  async getCourseById(@Param('id', ParseUUIDPipe) id: string) {
    return this.adminService.getCourseById(id);
  }

  @Put('courses/:id')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Chỉnh sửa thông tin khóa học',
  })
  @ApiResponse({
    status: 200,
    description: 'Khóa học được cập nhật thành công.',
  })
  async updateCourse(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateCourseDto,
    @CurrentUser() actor: RequestUser,
  ): Promise<AdminCourseItem> {
    return this.adminService.updateCourse(id, body, actor);
  }

  @Delete('courses/:id')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Xóa hoặc lưu trữ khóa học',
  })
  @ApiResponse({
    status: 200,
    description: 'Kết quả xử lý xóa hoặc lưu trữ khóa học.',
  })
  async deleteCourse(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() actor: RequestUser,
    @Query('reason') reason?: string,
  ) {
    return this.adminService.deleteCourse(id, actor, reason);
  }

  @Post('courses/:id/chapters')
  @HttpCode(HttpStatus.CREATED)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Tạo chương học mới cho khóa học',
  })
  @ApiResponse({
    status: 201,
    description: 'Chương học được tạo thành công.',
  })
  async addChapter(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: CreateChapterDto,
    @CurrentUser() actor: RequestUser,
  ) {
    return this.adminService.addChapter(id, body, actor);
  }

  @Post('courses/:id/activation-keys')
  @HttpCode(HttpStatus.CREATED)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Admin tạo mã Key 1 lần tham gia khóa học với thời hạn hiệu lực cụ thể',
  })
  @ApiResponse({
    status: 201,
    description: 'Danh sách mã key mới được tạo thành công.',
  })
  async createCourseActivationKeys(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: CreateActivationKeysDto,
    @CurrentUser() actor: RequestUser,
  ): Promise<{
    message: string;
    totalCreated: number;
    expiresAt: Date;
    keys: AdminActivationKeyItem[];
  }> {
    return this.adminService.createCourseActivationKeys(id, body, actor);
  }

  @Get('courses/:id/activation-keys')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Lấy danh sách và thống kê các mã key của khóa học',
  })
  @ApiResponse({
    status: 200,
    description: 'Danh sách mã key kèm trạng thái ACTIVE, USED, EXPIRED.',
  })
  async getCourseActivationKeys(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<AdminActivationKeysResponse> {
    return this.adminService.getCourseActivationKeys(id);
  }

  @Get('activation-keys')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Lấy danh sách tất cả mã key trên hệ thống kèm thống kê',
  })
  @ApiResponse({
    status: 200,
    description: 'Danh sách mã key, danh sách khóa học và thống kê.',
  })
  async getAllActivationKeys(
    @Query('courseId') courseId?: string,
    @Query('status') status?: string,
    @Query('search') search?: string,
  ) {
    return this.adminService.getAllActivationKeys({ courseId, status, search });
  }

  @Delete('activation-keys/:keyId')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Xóa hoặc thu hồi mã key chưa sử dụng',
  })
  @ApiResponse({
    status: 200,
    description: 'Xóa mã key thành công.',
  })
  async deleteActivationKey(
    @Param('keyId', ParseUUIDPipe) keyId: string,
    @CurrentUser() actor: RequestUser,
    @Query('reason') reason?: string,
  ): Promise<{ message: string; id: string }> {
    return this.adminService.deleteActivationKey(keyId, actor, reason);
  }

  @Get('users')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Lấy danh sách người dùng và thống kê vai trò',
  })
  @ApiResponse({
    status: 200,
    description: 'Danh sách tài khoản người dùng và thống kê.',
  })
  async getUsers(): Promise<AdminUsersResponse> {
    return this.adminService.getAdminUsers();
  }

  @Get('users/:id')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Lấy thông tin chi tiết người dùng',
  })
  @ApiResponse({
    status: 200,
    description: 'Chi tiết thông tin tài khoản người dùng.',
  })
  async getUserById(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<AdminUserDetailResponse> {
    return this.adminService.getUserById(id);
  }

  @Put('users/:id/status')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Cập nhật trạng thái tài khoản người dùng',
  })
  @ApiResponse({
    status: 200,
    description: 'Trạng thái người dùng được cập nhật thành công.',
  })
  async updateUserStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateUserStatusDto,
    @CurrentUser() actor: RequestUser,
  ): Promise<AdminUserItem> {
    return this.adminService.updateUserStatus(id, body.status, actor, body.reason);
  }

  @Post('users')
  @HttpCode(HttpStatus.CREATED)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Tạo tài khoản người dùng mới',
  })
  @ApiResponse({
    status: 201,
    description: 'Tài khoản người dùng được tạo thành công.',
  })
  async createUser(
    @Body() body: CreateUserDto,
    @CurrentUser() actor: RequestUser,
  ): Promise<AdminUserItem> {
    return this.adminService.createUser(body, actor);
  }

  @Post('users/bulk')
  @HttpCode(HttpStatus.CREATED)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Tạo hàng loạt tài khoản người dùng từ file hoặc danh sách',
  })
  @ApiResponse({
    status: 201,
    description: 'Kết quả tạo danh sách tài khoản người dùng.',
  })
  async bulkCreateUsers(
    @Body() body: BulkCreateUsersDto,
    @CurrentUser() actor: RequestUser,
  ) {
    return this.adminService.bulkCreateUsers(body, actor);
  }

  @Get('audit-logs')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Lấy nhật ký hoạt động quản trị hệ thống (Audit Log)',
  })
  @ApiResponse({
    status: 200,
    description: 'Danh sách nhật ký thao tác của Admin kèm thống kê.',
  })
  async getAuditLogs(
    @Query('action') action?: string,
    @Query('targetType') targetType?: string,
    @Query('search') search?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ): Promise<AdminAuditLogsResponse> {
    return this.adminService.getAuditLogs({
      action,
      targetType,
      search,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });
  }
}
