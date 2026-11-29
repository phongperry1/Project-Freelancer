import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { NotificationService } from './notification.service.js';

const REMINDER_CHECK_INTERVAL_MS = 5 * 60 * 1000;
const INITIAL_DELAY_MS = 15 * 1000;
const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;
const TWO_HOURS_MS = 2 * 60 * 60 * 1000;

@Injectable()
export class DeadlineReminderService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(DeadlineReminderService.name);
  private initialTimer: ReturnType<typeof setTimeout> | null = null;
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private isProcessing = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationService: NotificationService,
  ) {}

  onModuleInit(): void {
    this.initialTimer = setTimeout(() => {
      void this.processDueSoonReminders();
    }, INITIAL_DELAY_MS);
    this.pollTimer = setInterval(() => {
      void this.processDueSoonReminders();
    }, REMINDER_CHECK_INTERVAL_MS);
  }

  onModuleDestroy(): void {
    if (this.initialTimer) {
      clearTimeout(this.initialTimer);
      this.initialTimer = null;
    }
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
  }

  private extractCustomTargetStudentIds(rawSettings: unknown): Set<string> | null {
    if (!rawSettings || typeof rawSettings !== 'object' || Array.isArray(rawSettings)) {
      return null;
    }
    const obj = rawSettings as Record<string, unknown>;
    if (obj.targetType === 'CUSTOM' && Array.isArray(obj.selectedStudentIds)) {
      return new Set(
        obj.selectedStudentIds.filter((id): id is string => typeof id === 'string'),
      );
    }
    return null;
  }

  async processDueSoonReminders(): Promise<number> {
    if (this.isProcessing) return 0;
    this.isProcessing = true;

    try {
      const now = new Date();
      const horizon = new Date(now.getTime() + TWENTY_FOUR_HOURS_MS);

      const assessments = await this.prisma.assessment.findMany({
        where: {
          dueDate: {
            gt: now,
            lte: horizon,
          },
          course: { status: 'ACTIVE' },
        },
        select: {
          id: true,
          title: true,
          dueDate: true,
          assignSettings: true,
          course: {
            select: {
              id: true,
              title: true,
              enrollments: {
                select: { studentId: true },
              },
            },
          },
          submissions: {
            where: { submittedAt: { not: null } },
            select: { studentId: true },
          },
          reminderLogs: {
            select: { studentId: true, reminderType: true },
          },
        },
      });

      let totalSent = 0;

      for (const a of assessments) {
        if (!a.dueDate) continue;
        const msRemaining = a.dueDate.getTime() - now.getTime();
        if (msRemaining <= 0) continue;

        const reminderType =
          msRemaining <= TWO_HOURS_MS ? 'BEFORE_2H' : 'BEFORE_24H';
        const submittedSet = new Set(a.submissions.map((s) => s.studentId));
        const sentSet = new Set(
          a.reminderLogs
            .filter((log) => log.reminderType === reminderType)
            .map((log) => log.studentId),
        );
        const customTargets = this.extractCustomTargetStudentIds(a.assignSettings);

        const targetStudentIds = a.course.enrollments
          .map((e) => e.studentId)
          .filter((studentId) => {
            if (customTargets && !customTargets.has(studentId)) return false;
            if (submittedSet.has(studentId)) return false;
            if (sentSet.has(studentId)) return false;
            return true;
          });

        if (targetStudentIds.length === 0) continue;

        const claimResult = await this.prisma.assessmentReminderLog.createMany({
          data: targetStudentIds.map((studentId) => ({
            assessmentId: a.id,
            studentId,
            reminderType,
          })),
          skipDuplicates: true,
        });

        if (claimResult.count === 0) continue;

        const hoursLeft = Math.max(1, Math.ceil(msRemaining / (60 * 60 * 1000)));
        const deadlineText = a.dueDate.toLocaleString('vi-VN', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        });
        const urgencyTag = reminderType === 'BEFORE_2H' ? 'Sắp hết hạn' : 'Nhắc hạn nộp bài';
        const title = `${urgencyTag}: ${a.title}`.slice(0, 255);
        const content = `Bài tập "${a.title}" (${a.course.title}) còn khoảng ${hoursLeft} giờ nữa sẽ hết hạn (Hạn chót: ${deadlineText}). Hãy hoàn thành và nộp bài đúng hạn nhé!`;
        const targetUrl = `/courses/${a.course.id}/exams/${a.id}`;

        await this.notificationService.createNotifications(
          targetStudentIds.map((studentId) => ({
            userId: studentId,
            title,
            content,
            targetUrl,
          })),
        );
        totalSent += targetStudentIds.length;
      }

      return totalSent;
    } catch (err) {
      this.logger.warn(
        `Không thể quét nhắc hạn bài tập tự động: ${err instanceof Error ? err.message : String(err)}`,
      );
      return 0;
    } finally {
      this.isProcessing = false;
    }
  }
}
