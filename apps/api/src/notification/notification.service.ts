import { Injectable, NotFoundException, type MessageEvent } from '@nestjs/common';
import { Subject, concat, finalize, from, interval, map, merge, type Observable } from 'rxjs';
import { PrismaService } from '../prisma/prisma.service.js';

export interface CreateNotificationInput {
  userId: string;
  title: string;
  content: string;
  targetUrl: string;
}

export interface ActivationKeyUsedEventPayload {
  keyId: string;
  key: string;
  courseId: string;
  courseTitle: string;
  usedBy: {
    id: string;
    fullName: string;
    email: string;
    avatarUrl: string | null;
  };
}

export interface NotificationSsePayload {
  type: 'notification' | 'unread_count' | 'ping' | 'activation_key_used';
  unreadCount?: number;
  notification?: {
    id?: string;
    title: string;
    content: string;
    targetUrl: string;
    createdAt?: string;
  };
  activationKey?: ActivationKeyUsedEventPayload;
}

@Injectable()
export class NotificationService {
  private readonly userChannels = new Map<string, Set<Subject<NotificationSsePayload>>>();

  constructor(private readonly prisma: PrismaService) {}

  private emitToUser(userId: string, payload: NotificationSsePayload): void {
    const channels = this.userChannels.get(userId);
    if (!channels) return;
    for (const channel of channels) {
      channel.next(payload);
    }
  }

  /**
   * Đẩy sự kiện real-time tới các Admin đang kết nối khi học viên kích hoạt mã khóa học
   */
  async emitActivationKeyUsed(
    payload: ActivationKeyUsedEventPayload,
  ): Promise<void> {
    const connectedUserIds = Array.from(this.userChannels.keys());
    if (connectedUserIds.length === 0) return;

    const connectedAdmins = await this.prisma.user.findMany({
      where: {
        id: { in: connectedUserIds },
        role: 'ADMIN',
        status: 'ACTIVE',
      },
      select: { id: true },
    });

    for (const admin of connectedAdmins) {
      this.emitToUser(admin.id, {
        type: 'activation_key_used',
        activationKey: payload,
      });
    }
  }

  /**
   * Luồng SSE real-time đẩy thông báo và số lượng chưa đọc cho người dùng (O(1) per-user dispatch)
   */
  streamForUser(userId: string): Observable<MessageEvent> {
    const channel = new Subject<NotificationSsePayload>();
    let channels = this.userChannels.get(userId);
    if (!channels) {
      channels = new Set();
      this.userChannels.set(userId, channels);
    }
    channels.add(channel);

    const initial$ = from(this.getUnreadCount(userId)).pipe(
      map(
        ({ unreadCount }) =>
          ({
            data: {
              type: 'unread_count',
              unreadCount,
            } satisfies NotificationSsePayload,
          }) satisfies MessageEvent,
      ),
    );

    const live$ = channel.pipe(
      map(
        (payload) =>
          ({
            data: payload,
          }) satisfies MessageEvent,
      ),
    );

    const heartbeat$ = interval(20_000).pipe(
      map(
        () =>
          ({
            data: { type: 'ping' } satisfies NotificationSsePayload,
          }) satisfies MessageEvent,
      ),
    );

    return concat(initial$, merge(live$, heartbeat$)).pipe(
      finalize(() => {
        const set = this.userChannels.get(userId);
        if (set) {
          set.delete(channel);
          if (set.size === 0) {
            this.userChannels.delete(userId);
          }
        }
        channel.complete();
      }),
    );
  }

  /**
   * Tạo 1 thông báo và đẩy sự kiện real-time tới người nhận
   */
  async createNotification(input: CreateNotificationInput): Promise<void> {
    const created = await this.prisma.notification.create({
      data: {
        userId: input.userId,
        title: input.title,
        content: input.content,
        targetUrl: input.targetUrl,
        isRead: false,
      },
      select: {
        id: true,
        title: true,
        content: true,
        targetUrl: true,
        createdAt: true,
      },
    });

    const { unreadCount } = await this.getUnreadCount(input.userId);
    this.emitToUser(input.userId, {
      type: 'notification',
      unreadCount,
      notification: {
        id: created.id,
        title: created.title,
        content: created.content,
        targetUrl: created.targetUrl,
        createdAt: created.createdAt.toISOString(),
      },
    });
  }

  /**
   * Tạo hàng loạt thông báo và đẩy sự kiện real-time tới từng người nhận
   */
  async createNotifications(inputs: CreateNotificationInput[]): Promise<void> {
    if (inputs.length === 0) return;

    const createdRows = await this.prisma.notification.createManyAndReturn({
      data: inputs.map((item) => ({
        userId: item.userId,
        title: item.title,
        content: item.content,
        targetUrl: item.targetUrl,
        isRead: false,
      })),
      select: {
        id: true,
        userId: true,
        title: true,
        content: true,
        targetUrl: true,
        createdAt: true,
      },
    });

    const latestByUser = new Map<string, (typeof createdRows)[number]>();
    for (const row of createdRows) {
      latestByUser.set(row.userId, row);
    }

    const userIds = Array.from(latestByUser.keys());
    const unreadGrouped = await this.prisma.notification.groupBy({
      by: ['userId'],
      where: { userId: { in: userIds }, isRead: false },
      _count: { _all: true },
    });
    const unreadMap = new Map(
      unreadGrouped.map((row) => [row.userId, row._count._all]),
    );

    for (const [userId, row] of latestByUser.entries()) {
      this.emitToUser(userId, {
        type: 'notification',
        unreadCount: unreadMap.get(userId) ?? 1,
        notification: {
          id: row.id,
          title: row.title,
          content: row.content,
          targetUrl: row.targetUrl,
          createdAt: row.createdAt.toISOString(),
        },
      });
    }
  }

  /**
   * Lấy danh sách thông báo của người dùng (sắp xếp mới nhất lên đầu, giới hạn 30 thông báo gần nhất)
   */
  async getNotifications(userId: string, limit = 30) {
    const [notifications, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: limit,
        select: {
          id: true,
          title: true,
          content: true,
          targetUrl: true,
          isRead: true,
          createdAt: true,
        },
      }),
      this.prisma.notification.count({
        where: { userId, isRead: false },
      }),
    ]);

    return {
      notifications,
      unreadCount,
    };
  }

  /**
   * Đếm nhanh số lượng thông báo chưa đọc của người dùng (cho badge quả chuông)
   */
  async getUnreadCount(userId: string): Promise<{ unreadCount: number }> {
    const unreadCount = await this.prisma.notification.count({
      where: { userId, isRead: false },
    });

    return { unreadCount };
  }

  /**
   * Đánh dấu 1 thông báo cụ thể là đã đọc
   */
  async markAsRead(userId: string, notificationId: string) {
    const existing = await this.prisma.notification.findFirst({
      where: { id: notificationId, userId },
      select: { id: true, isRead: true },
    });

    if (!existing) {
      throw new NotFoundException('Không tìm thấy thông báo hoặc bạn không có quyền.');
    }

    if (existing.isRead) {
      return { success: true, message: 'Thông báo đã được đánh dấu đọc trước đó.' };
    }

    await this.prisma.notification.update({
      where: { id: notificationId },
      data: { isRead: true },
    });

    const { unreadCount } = await this.getUnreadCount(userId);
    this.emitToUser(userId, { type: 'unread_count', unreadCount });

    return { success: true, message: 'Đã đánh dấu thông báo là đã đọc.' };
  }

  /**
   * Đánh dấu tất cả thông báo của người dùng là đã đọc
   */
  async markAllAsRead(userId: string) {
    const result = await this.prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });

    this.emitToUser(userId, { type: 'unread_count', unreadCount: 0 });

    return {
      success: true,
      message: `Đã đánh dấu ${result.count} thông báo là đã đọc.`,
      updatedCount: result.count,
    };
  }
}
