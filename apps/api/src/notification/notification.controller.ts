import {
  Controller,
  Get,
  Header,
  Patch,
  Param,
  Query,
  ParseUUIDPipe,
  Sse,
  UseGuards,
  type MessageEvent,
} from '@nestjs/common';
import type { Observable } from 'rxjs';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';

import { NotificationService } from './notification.service.js';
import { JwtAuthGuard } from '../auth/guards/index.js';
import { CurrentUser } from '../auth/decorators/index.js';

@ApiTags('Notifications')
@Controller(['api/v1/notifications', 'notifications'])
@UseGuards(JwtAuthGuard)
export class NotificationController {
  constructor(private readonly notificationService: NotificationService) {}

  @Get()
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Lấy danh sách thông báo của người dùng' })
  @ApiQuery({ name: 'limit', required: false, description: 'Số lượng thông báo cần lấy (mặc định 30)' })
  @ApiResponse({ status: 200, description: 'Danh sách thông báo và số lượng chưa đọc' })
  async getNotifications(
    @CurrentUser('id') userId: string,
    @Query('limit') limit?: string,
  ) {
    const parsedLimit = limit ? Math.min(Math.max(parseInt(limit, 10) || 30, 1), 100) : 30;
    return this.notificationService.getNotifications(userId, parsedLimit);
  }

  @Get('unread-count')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Đếm nhanh số lượng thông báo chưa đọc (dùng cho fallback quả chuông)' })
  @ApiResponse({ status: 200, description: 'Số lượng thông báo chưa đọc' })
  async getUnreadCount(@CurrentUser('id') userId: string) {
    return this.notificationService.getUnreadCount(userId);
  }

  @Sse('stream')
  @Header('Cache-Control', 'no-cache, no-transform')
  @Header('X-Accel-Buffering', 'no')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Kết nối luồng thông báo real-time SSE' })
  streamNotifications(@CurrentUser('id') userId: string): Observable<MessageEvent> {
    return this.notificationService.streamForUser(userId);
  }

  @Patch('read-all')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Đánh dấu tất cả thông báo là đã đọc' })
  @ApiResponse({ status: 200, description: 'Đã đánh dấu tất cả là đã đọc' })
  async markAllAsRead(@CurrentUser('id') userId: string) {
    return this.notificationService.markAllAsRead(userId);
  }

  @Patch(':id/read')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Đánh dấu 1 thông báo cụ thể là đã đọc' })
  @ApiParam({ name: 'id', description: 'Mã UUID của thông báo' })
  @ApiResponse({ status: 200, description: 'Đã đánh dấu đọc thành công' })
  async markAsRead(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.notificationService.markAsRead(userId, id);
  }
}
