import { randomInt, randomUUID } from 'node:crypto';
import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { Prisma } from '../generated/prisma/client.js';
import {
  AssessmentType,
  LessonUnderstanding,
  QuestionDifficulty,
  QuestionType,
} from '../generated/prisma/enums.js';
import { LESSON_ATTACHMENTS_QUERY } from '../common/lesson-attachment.constants.js';
import { NotificationService } from '../notification/notification.service.js';
import { assertValidPublicHttpUrl } from '../common/url-security.util.js';
import {
  formatTeacherEvaluationsPlainText,
  parseTeacherEvaluations,
  serializeTeacherEvaluations,
  type TeacherEvaluationItem,
} from '../common/teacher-evaluations.util.js';

export interface AssessmentAssignSettings {
  targetType: 'ALL' | 'CUSTOM';
  selectedStudentIds: string[];
  startDate?: string | null;
  dueDate?: string | null;
  durationMinutes?: number | null;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  showScoreImmediately: boolean;
  showSolution: 'IMMEDIATELY' | 'AFTER_DEADLINE' | 'NEVER';
  maxAttempts: number;
  enableAntiCheat?: boolean;
  isPublished?: boolean;
}

export interface AssessmentOptionItem {
  id?: string;
  content: string;
  imageUrl?: string | null;
  isCorrect: boolean;
  sortOrder?: number;
}

export interface AssessmentQuestionItem {
  id?: string;
  content: string;
  imageUrl?: string | null;
  type?: QuestionType;
  score?: number;
  sortOrder?: number;
  solutionText?: string | null;
  solutionFileUrl?: string | null;
  options?: AssessmentOptionItem[];
}

export interface LecturerAssessmentItem {
  id: string;
  title: string;
  type: AssessmentType;
  courseId: string;
  courseTitle: string;
  lessonId?: string | null;
  lessonTitle?: string | null;
  chapterTitle?: string | null;
  durationMinutes?: number | null;
  startDate?: string | null;
  dueDate?: string | null;
  status: 'DRAFT' | 'ASSIGNED' | 'CLOSED';
  statusText: string;
  totalScore: number;
  questionCount: number;
  assignedStudentsCount: number;
  submittedCount: number;
  createdAt: string;
  updatedAt: string;
  questions?: AssessmentQuestionItem[];
  assignSettings?: AssessmentAssignSettings | null;
}

export interface CreateAssessmentDto {
  title?: string;
  type?: AssessmentType;
  courseId?: string;
  lessonId?: string | null;
  durationMinutes?: number | null;
  startDate?: string | null;
  dueDate?: string | null;
  questions?: AssessmentQuestionItem[];
  assignSettings?: AssessmentAssignSettings | null;
  notifyStudents?: boolean;
  targetStudentIds?: string[];
}

export interface UpdateAssessmentDto {
  title?: string;
  type?: AssessmentType;
  courseId?: string;
  lessonId?: string | null;
  durationMinutes?: number | null;
  startDate?: string | null;
  dueDate?: string | null;
  questions?: AssessmentQuestionItem[];
  assignSettings?: AssessmentAssignSettings | null;
  notifyStudents?: boolean;
  targetStudentIds?: string[];
}

export interface LessonAttachmentInput {
  title?: string;
  fileUrl?: string;
  url?: string;
  fileType?: string;
  type?: string;
  fileSize?: number | null;
}

export interface LessonAttachmentDto {
  id: string;
  title: string;
  fileUrl: string;
  fileType: 'pdf' | 'slide' | 'doc' | 'archive' | 'link';
  fileSize: number | null;
  sortOrder: number;
}

export interface LecturerCourseItem {
  id: string;
  title: string;
  description?: string | null;
  thumbnailUrl?: string | null;
  status: 'ACTIVE' | 'HIDDEN';
  statusText: string;
  studentCount: number;
  chapterCount: number;
  lessonCount: number;
  updatedAt: string;
  createdAt: string;
  chapters: Array<{
    id: string;
    title: string;
    sortOrder: number;
    lessonCount: number;
    lessons: Array<{
      id: string;
      title: string;
      sortOrder: number;
      durationMinutes?: number | null;
      videoUrl?: string | null;
      content?: string | null;
      flashcardCount?: number;
      attachments: LessonAttachmentDto[];
    }>;
  }>;
}

export interface LecturerCoursesStats {
  totalCourses: number;
  activeCourses: number;
  hiddenCourses: number;
  totalStudents: number;
  totalLessons: number;
}

export interface LecturerCoursesResponse {
  stats: LecturerCoursesStats;
  courses: LecturerCourseItem[];
}

export interface MonitoredStudentItem {
  id: string;
  fullName: string;
  email: string;
  avatarUrl?: string | null;
  phoneNumber?: string | null;
  courseId: string;
  courseTitle: string;
  enrolledAt: string;
  enrolledAtText: string;
  completedAt?: string | null;
  progressPercent: number;
  completedLessonsCount: number;
  totalLessonsCount: number;
  assessmentsSubmitted: number;
  totalAssessments: number;
  averageScore: number | null;
  learningStatus: 'COMPLETED' | 'ON_TRACK' | 'NEEDS_ATTENTION' | 'NOT_STARTED';
  learningStatusText: string;
}

export interface MonitoredStudentsSummary {
  totalStudents: number;
  activeStudents: number;
  completedStudents: number;
  atRiskStudents: number;
  averageProgress: number;
}

export interface MonitoredStudentsResponse {
  summary: MonitoredStudentsSummary;
  students: MonitoredStudentItem[];
}

export interface LessonProgressItem {
  id: string;
  title: string;
  sortOrder: number;
  videoUrl?: string | null;
  durationMinutes?: number | null;
  isCompleted: boolean;
  progressPercent: number;
  completedAt?: string | null;
}

export interface ChapterProgressItem {
  id: string;
  title: string;
  sortOrder: number;
  totalLessons: number;
  completedLessons: number;
  progressPercent: number;
  lessons: LessonProgressItem[];
}

export interface AssessmentProgressItem {
  id: string;
  title: string;
  type: string;
  typeText: string;
  totalScore: number;
  durationMinutes?: number | null;
  attemptsCount: number;
  bestScore: number | null;
  lastSubmittedAt?: string | null;
  status: 'SUBMITTED' | 'PASSED' | 'FAILED' | 'NOT_SUBMITTED';
  statusText: string;
}

export interface StudentProgressDetailResponse {
  student: {
    id: string;
    fullName: string;
    email: string;
    avatarUrl?: string | null;
    phoneNumber?: string | null;
  };
  course: {
    id: string;
    title: string;
    description?: string | null;
    thumbnailUrl?: string | null;
  };
  enrollment: {
    enrolledAt: string;
    enrolledAtText: string;
    completedAt?: string | null;
    progressPercent: number;
    learningStatus: 'COMPLETED' | 'ON_TRACK' | 'NEEDS_ATTENTION' | 'NOT_STARTED';
    learningStatusText: string;
  };
  metrics: {
    totalLessons: number;
    completedLessons: number;
    lessonsProgressPercent: number;
    totalAssessments: number;
    submittedAssessments: number;
    averageScore: number | null;
    passedAssessments: number;
  };
  chapters: ChapterProgressItem[];
  assessments: AssessmentProgressItem[];
  teacherNote: string;
  teacherEvaluations: TeacherEvaluationItem[];
}

export type QuestionDifficultyLevel =
  | 'RECOGNITION'
  | 'UNDERSTANDING'
  | 'APPLICATION'
  | 'HIGH_APPLICATION';

export interface QuestionBankOptionDto {
  id: string;
  content: string;
  imageUrl: string | null;
  isCorrect: boolean;
  sortOrder: number;
}

export interface QuestionBankItemDto {
  id: string;
  teacherId: string;
  teacherName: string;
  isOwner: boolean;
  courseId: string | null;
  courseTitle: string | null;
  topic: string;
  difficulty: QuestionDifficultyLevel;
  difficultyText: string;
  type: QuestionType;
  content: string;
  imageUrl: string | null;
  solutionText: string | null;
  solutionFileUrl: string | null;
  isShared: boolean;
  usageCount: number;
  options: QuestionBankOptionDto[];
  createdAt: string;
  updatedAt: string;
}

export interface QuestionBankResponse {
  stats: {
    total: number;
    myCount: number;
    sharedCount: number;
    byDifficulty: Record<QuestionDifficultyLevel, number>;
  };
  topics: string[];
  items: QuestionBankItemDto[];
}

export interface UpsertQuestionBankPayload {
  courseId?: string | null;
  topic: string;
  difficulty?: QuestionDifficultyLevel;
  type?: QuestionType;
  content: string;
  imageUrl?: string | null;
  solutionText?: string | null;
  solutionFileUrl?: string | null;
  isShared?: boolean;
  options?: AssessmentOptionItem[];
}

export interface LessonFlashcardInput {
  id?: string;
  frontText: string;
  backText: string;
  hint?: string | null;
  imageUrl?: string | null;
}

export interface LessonFlashcardDto {
  id: string;
  lessonId: string;
  frontText: string;
  backText: string;
  hint: string | null;
  imageUrl: string | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface CourseGradebookExportResponse {
  course: {
    id: string;
    title: string;
  };
  month: string | null;
  assessments: Array<{
    id: string;
    title: string;
    type: AssessmentType;
    dueDate: string | null;
    totalScore: number;
  }>;
  students: Array<{
    id: string;
    fullName: string;
    email: string;
    phoneNumber: string | null;
    enrolledAtText: string;
    progressPercent: number;
    completedLessons: number;
    totalLessons: number;
    submittedCount: number;
    averageScore: number | null;
    learningStatusText: string;
    teacherNote: string;
    scores: Record<string, { score: number | null; submittedAt: string | null }>;
  }>;
}

export interface LecturerFeedbackAnalyticsResponse {
  stats: {
    totalFeedbacks: number;
    easyCount: number;
    needExplanationCount: number;
    easyPercent: number;
    totalCourseReviews: number;
    averageCourseRating: number | null;
  };
  lessonBreakdown: Array<{
    lessonId: string;
    lessonTitle: string;
    chapterTitle: string;
    courseId: string;
    courseTitle: string;
    easyCount: number;
    needExplanationCount: number;
    totalCount: number;
    needRate: number;
  }>;
  recentFeedbacks: Array<{
    id: string;
    lessonId: string;
    lessonTitle: string;
    courseId: string;
    courseTitle: string;
    studentId: string;
    studentName: string;
    studentEmail: string;
    studentAvatarUrl: string | null;
    understanding: 'EASY' | 'NEED_EXPLANATION';
    comment: string | null;
    updatedAt: string;
  }>;
  courseReviews: Array<{
    id: string;
    courseId: string;
    courseTitle: string;
    studentId: string;
    studentName: string;
    studentAvatarUrl: string | null;
    rating: number;
    comment: string | null;
    updatedAt: string;
  }>;
}

@Injectable()
export class LecturerService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationService: NotificationService,
  ) {}

  private normalizeAssignSettings(raw: unknown): AssessmentAssignSettings | null {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return null;
    }
    const obj = raw as Record<string, unknown>;
    const showSolution =
      obj.showSolution === 'AFTER_DEADLINE' || obj.showSolution === 'NEVER'
        ? obj.showSolution
        : 'IMMEDIATELY';
    const rawAttempts = Number(obj.maxAttempts);
    const maxAttempts =
      Number.isFinite(rawAttempts) && rawAttempts >= 1
        ? Math.floor(rawAttempts)
        : 1;

    return {
      targetType: obj.targetType === 'CUSTOM' ? 'CUSTOM' : 'ALL',
      selectedStudentIds: Array.isArray(obj.selectedStudentIds)
        ? obj.selectedStudentIds.filter((id): id is string => typeof id === 'string')
        : [],
      startDate: typeof obj.startDate === 'string' ? obj.startDate : null,
      dueDate: typeof obj.dueDate === 'string' ? obj.dueDate : null,
      durationMinutes:
        typeof obj.durationMinutes === 'number' ? obj.durationMinutes : null,
      shuffleQuestions:
        typeof obj.shuffleQuestions === 'boolean' ? obj.shuffleQuestions : true,
      shuffleOptions:
        typeof obj.shuffleOptions === 'boolean' ? obj.shuffleOptions : true,
      showScoreImmediately:
        typeof obj.showScoreImmediately === 'boolean'
          ? obj.showScoreImmediately
          : true,
      showSolution,
      maxAttempts,
      enableAntiCheat:
        typeof obj.enableAntiCheat === 'boolean' ? obj.enableAntiCheat : false,
      ...(typeof obj.isPublished === 'boolean'
        ? { isPublished: obj.isPublished }
        : {}),
    };
  }

  private parseSelectedOptionIds(
    selectedOptionId?: string | null,
    answerText?: string | null,
    questionType?: QuestionType,
  ): string[] {
    if (questionType === QuestionType.MULTIPLE_CHOICE && answerText) {
      try {
        const parsed = JSON.parse(answerText) as unknown;
        if (Array.isArray(parsed)) {
          return Array.from(
            new Set(parsed.filter((id): id is string => typeof id === 'string')),
          );
        }
      } catch {
        // Fallback to single selectedOptionId
      }
    }
    return selectedOptionId ? [selectedOptionId] : [];
  }

  private toPrismaAssignSettings(
    settings: AssessmentAssignSettings | null,
  ): Prisma.InputJsonValue | typeof Prisma.JsonNull {
    return settings === null
      ? Prisma.JsonNull
      : (settings as unknown as Prisma.InputJsonValue);
  }

  private resolveTargetStudentIdsFromSettings(
    rawSettings: unknown,
    explicitTargetIds?: string[],
  ): string[] | undefined {
    if (explicitTargetIds && explicitTargetIds.length > 0) {
      return explicitTargetIds;
    }
    const normalized = this.normalizeAssignSettings(rawSettings);
    if (
      normalized?.targetType === 'CUSTOM' &&
      normalized.selectedStudentIds.length > 0
    ) {
      return normalized.selectedStudentIds;
    }
    return undefined;
  }

  private async tryNotifyAssessmentOnPublish(
    assessmentId: string,
    userId: string,
    role: string | undefined,
    assignSettings: unknown,
    explicitTargetIds?: string[],
  ): Promise<void> {
    try {
      await this.notifyStudentsAboutAssessment(assessmentId, userId, role, {
        targetStudentIds: this.resolveTargetStudentIdsFromSettings(
          assignSettings,
          explicitTargetIds,
        ),
      });
    } catch (err) {
      console.error('Lỗi khi tự động gửi thông báo bài kiểm tra:', err);
    }
  }

  private resolveAssignedStudentsCount(
    enrolledCount: number,
    assignSettings: AssessmentAssignSettings | null,
  ): number {
    if (
      assignSettings?.targetType === 'CUSTOM' &&
      assignSettings.selectedStudentIds.length > 0
    ) {
      return assignSettings.selectedStudentIds.length;
    }
    return enrolledCount;
  }

  private buildQuestionCreateFields(
    q: AssessmentQuestionItem,
    sortOrder: number,
  ) {
    return {
      content: q.content || '',
      imageUrl: q.imageUrl?.trim() || null,
      type: q.type || QuestionType.SINGLE_CHOICE,
      score: Number(q.score) || 1,
      sortOrder,
      solutionText: q.solutionText || null,
      solutionFileUrl: q.solutionFileUrl || null,
      options: q.options?.length
        ? {
            create: q.options.map((opt, optIdx) => ({
              content: opt.content || '',
              imageUrl: opt.imageUrl?.trim() || null,
              isCorrect: Boolean(opt.isCorrect),
              sortOrder: opt.sortOrder ?? optIdx + 1,
            })),
          }
        : undefined,
    };
  }

  private formatDate(date: Date): string {
    const d = String(date.getDate()).padStart(2, '0');
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const y = date.getFullYear();
    return `${d}/${m}/${y}`;
  }

  async getAssignedCourses(
    userId: string,
    role?: string,
  ): Promise<LecturerCoursesResponse> {
    const whereClause = role === 'ADMIN' ? {} : { teacherId: userId };

    const rawCourses = await this.prisma.course.findMany({
      where: whereClause,
      include: {
        chapters: {
          orderBy: { sortOrder: 'asc' },
          include: {
            lessons: {
              orderBy: { sortOrder: 'asc' },
              select: {
                id: true,
                title: true,
                sortOrder: true,
                videoUrl: true,
                content: true,
                attachments: LESSON_ATTACHMENTS_QUERY,
                _count: { select: { flashcards: true } },
              },
            },
            _count: {
              select: { lessons: true },
            },
          },
        },
        _count: {
          select: {
            enrollments: true,
            chapters: true,
          },
        },
      },
      orderBy: { updatedAt: 'desc' },
    });

    let totalStudents = 0;
    let totalLessons = 0;
    let activeCourses = 0;
    let hiddenCourses = 0;

    const courses: LecturerCourseItem[] = rawCourses.map((c) => {
      if (c.status === 'ACTIVE') {
        activeCourses++;
      } else {
        hiddenCourses++;
      }

      const studentCount = c._count.enrollments;
      totalStudents += studentCount;

      const lessonCount = c.chapters.reduce(
        (acc, ch) => acc + (ch._count?.lessons || 0),
        0,
      );
      totalLessons += lessonCount;

      const updatedDate = c.updatedAt || c.createdAt;

      return {
        id: c.id,
        title: c.title,
        description: c.description,
        thumbnailUrl: c.thumbnailUrl,
        status: (c.status === 'HIDDEN' ? 'HIDDEN' : 'ACTIVE') as
          | 'ACTIVE'
          | 'HIDDEN',
        statusText: c.status === 'HIDDEN' ? 'Đã ẩn' : 'Đang hoạt động',
        studentCount,
        chapterCount: c._count.chapters,
        lessonCount,
        updatedAt: `Cập nhật ${this.formatDate(updatedDate)}`,
        createdAt: c.createdAt.toISOString(),
        chapters: this.mapCourseChapters(c.chapters),
      };
    });

    return {
      stats: {
        totalCourses: rawCourses.length,
        activeCourses,
        hiddenCourses,
        totalStudents,
        totalLessons,
      },
      courses,
    };
  }

  private static readonly ALLOWED_ATTACHMENT_TYPES = new Set<
    LessonAttachmentDto['fileType']
  >(['pdf', 'slide', 'doc', 'archive', 'link']);

  private static readonly ATTACHMENT_TYPE_RULES: ReadonlyArray<{
    type: LessonAttachmentDto['fileType'];
    keywords: readonly string[];
  }> = [
    { type: 'pdf', keywords: ['.pdf', '/pdf'] },
    {
      type: 'slide',
      keywords: ['.ppt', '.pptx', 'presentation', 'slideshare', 'canva.com'],
    },
    {
      type: 'doc',
      keywords: ['.doc', '.docx', 'docs.google.com', 'drive.google.com'],
    },
    {
      type: 'archive',
      keywords: ['.zip', '.rar', '.7z', '.tar', '.gz'],
    },
  ];

  private normalizeAttachmentType(
    rawType: string | undefined,
    url: string,
    title: string,
  ): LessonAttachmentDto['fileType'] {
    if (
      rawType &&
      LecturerService.ALLOWED_ATTACHMENT_TYPES.has(
        rawType as LessonAttachmentDto['fileType'],
      )
    ) {
      return rawType as LessonAttachmentDto['fileType'];
    }
    const target = `${title} ${url}`.toLowerCase();
    for (const rule of LecturerService.ATTACHMENT_TYPE_RULES) {
      if (rule.keywords.some((kw) => target.includes(kw))) {
        return rule.type;
      }
    }
    return 'link';
  }

  private mapCourseChapters(
    chapters: Array<{
      id: string;
      title: string;
      sortOrder: number;
      lessons: Array<{
        id: string;
        title: string;
        sortOrder: number;
        videoUrl: string | null;
        content: string | null;
        _count?: { flashcards: number };
        attachments: Array<{
          id: string;
          title: string;
          fileUrl: string;
          fileType: string;
          fileSize: number | null;
          sortOrder: number;
        }>;
      }>;
    }>,
  ): LecturerCourseItem['chapters'] {
    return chapters.map((ch) => ({
      id: ch.id,
      title: ch.title,
      sortOrder: ch.sortOrder,
      lessonCount: ch.lessons.length,
      lessons: ch.lessons.map((l) => ({
        id: l.id,
        title: l.title,
        sortOrder: l.sortOrder,
        durationMinutes: null,
        videoUrl: l.videoUrl,
        content: l.content,
        flashcardCount: l._count?.flashcards ?? 0,
        attachments: l.attachments.map((att) => ({
          id: att.id,
          title: att.title,
          fileUrl: att.fileUrl,
          fileType: this.normalizeAttachmentType(
            att.fileType,
            att.fileUrl,
            att.title,
          ),
          fileSize: att.fileSize,
          sortOrder: att.sortOrder,
        })),
      })),
    }));
  }

  private normalizeLessonAttachments(
    items?: LessonAttachmentInput[],
  ): Array<{
    title: string;
    fileUrl: string;
    fileType: LessonAttachmentDto['fileType'];
    fileSize: number | null;
    sortOrder: number;
  }> {
    if (!Array.isArray(items) || items.length === 0) {
      return [];
    }

    const result: Array<{
      title: string;
      fileUrl: string;
      fileType: LessonAttachmentDto['fileType'];
      fileSize: number | null;
      sortOrder: number;
    }> = [];
    const seenUrls = new Set<string>();

    for (const raw of items) {
      const fileUrl = (raw.fileUrl ?? raw.url ?? '').trim();
      if (!fileUrl || seenUrls.has(fileUrl)) continue;
      assertValidPublicHttpUrl(fileUrl, {
        requireHttps: false,
        fieldName: 'Đường dẫn tài liệu đính kèm',
      });
      seenUrls.add(fileUrl);

      const title = (raw.title?.trim() || 'Tài liệu học tập').slice(0, 255);
      const fileType = this.normalizeAttachmentType(
        raw.fileType ?? raw.type,
        fileUrl,
        title,
      );
      const parsedSize =
        typeof raw.fileSize === 'number' && Number.isFinite(raw.fileSize) && raw.fileSize >= 0
          ? Math.round(raw.fileSize)
          : null;

      result.push({
        title,
        fileUrl: fileUrl.slice(0, 500),
        fileType,
        fileSize: parsedSize,
        sortOrder: result.length + 1,
      });
    }

    return result;
  }

  async getCourseDetail(
    userId: string,
    courseId: string,
    role?: string,
  ): Promise<LecturerCourseItem> {
    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
      include: {
        chapters: {
          orderBy: { sortOrder: 'asc' },
          include: {
            lessons: {
              orderBy: { sortOrder: 'asc' },
              select: {
                id: true,
                title: true,
                sortOrder: true,
                videoUrl: true,
                content: true,
                attachments: LESSON_ATTACHMENTS_QUERY,
                _count: { select: { flashcards: true } },
              },
            },
            _count: {
              select: { lessons: true },
            },
          },
        },
        _count: {
          select: {
            enrollments: true,
            chapters: true,
          },
        },
      },
    });

    if (!course) {
      throw new NotFoundException('Không tìm thấy khóa học yêu cầu.');
    }

    if (role !== 'ADMIN' && course.teacherId !== userId) {
      throw new ForbiddenException(
        'Bạn không có quyền quản lý khóa học này.',
      );
    }

    const lessonCount = course.chapters.reduce(
      (acc, ch) => acc + (ch._count?.lessons || 0),
      0,
    );

    return {
      id: course.id,
      title: course.title,
      description: course.description,
      thumbnailUrl: course.thumbnailUrl,
      status: (course.status === 'HIDDEN' ? 'HIDDEN' : 'ACTIVE') as
        | 'ACTIVE'
        | 'HIDDEN',
      statusText: course.status === 'HIDDEN' ? 'Đã ẩn' : 'Đang hoạt động',
      studentCount: course._count.enrollments,
      chapterCount: course._count.chapters,
      lessonCount,
      updatedAt: `Cập nhật ${this.formatDate(course.updatedAt || course.createdAt)}`,
      createdAt: course.createdAt.toISOString(),
      chapters: this.mapCourseChapters(course.chapters),
    };
  }

  async getCourseStudents(userId: string, courseId: string, role?: string) {
    const whereCourse =
      role === 'ADMIN'
        ? { id: courseId }
        : { id: courseId, teacherId: userId };

    const course = await this.prisma.course.findFirst({
      where: whereCourse,
      include: {
        enrollments: {
          include: {
            student: {
              select: {
                id: true,
                fullName: true,
                email: true,
                avatarUrl: true,
              },
            },
          },
          orderBy: { enrolledAt: 'desc' },
        },
      },
    });

    if (!course) {
      throw new NotFoundException(
        'Không tìm thấy khóa học hoặc bạn không có quyền xem khóa học này.',
      );
    }

    return course.enrollments.map((en) => ({
      id: en.student.id,
      fullName: en.student.fullName,
      email: en.student.email,
      avatarUrl: en.student.avatarUrl,
      enrolledAt: en.enrolledAt.toISOString(),
    }));
  }

  async getMonitoredStudents(
    userId: string,
    role?: string,
    courseId?: string,
  ): Promise<MonitoredStudentsResponse> {
    const whereCourse: { teacherId?: string; id?: string } = {};
    if (role !== 'ADMIN') {
      whereCourse.teacherId = userId;
    }
    if (courseId && courseId !== 'ALL') {
      whereCourse.id = courseId;
    }

    const teacherCourses = await this.prisma.course.findMany({
      where: whereCourse,
      select: {
        id: true,
        title: true,
        chapters: {
          select: {
            _count: {
              select: { lessons: true },
            },
          },
        },
        _count: {
          select: { assessments: true },
        },
      },
    });

    const allowedCourseIds = teacherCourses.map((c) => c.id);
    if (allowedCourseIds.length === 0) {
      return {
        summary: {
          totalStudents: 0,
          activeStudents: 0,
          completedStudents: 0,
          atRiskStudents: 0,
          averageProgress: 0,
        },
        students: [],
      };
    }

    const courseMetaMap = new Map<
      string,
      { title: string; totalLessons: number; totalAssessments: number }
    >();
    for (const c of teacherCourses) {
      const totalLessons = c.chapters.reduce(
        (acc, ch) => acc + (ch._count?.lessons || 0),
        0,
      );
      courseMetaMap.set(c.id, {
        title: c.title,
        totalLessons,
        totalAssessments: c._count.assessments,
      });
    }

    const enrollments = await this.prisma.courseEnrollment.findMany({
      where: {
        courseId: { in: allowedCourseIds },
      },
      include: {
        student: {
          select: {
            id: true,
            fullName: true,
            email: true,
            avatarUrl: true,
            phoneNumber: true,
          },
        },
        course: {
          select: {
            id: true,
            title: true,
          },
        },
      },
      orderBy: { enrolledAt: 'desc' },
    });

    if (enrollments.length === 0) {
      return {
        summary: {
          totalStudents: 0,
          activeStudents: 0,
          completedStudents: 0,
          atRiskStudents: 0,
          averageProgress: 0,
        },
        students: [],
      };
    }

    // Extract enrolled student IDs to avoid unconstrained submission queries
    const enrolledStudentIds = Array.from(
      new Set(enrollments.map((en) => en.studentId)),
    );

    // Submissions for assessment metrics scoped to enrolled students and allowed courses
    const submissions = await this.prisma.assessmentSubmission.findMany({
      where: {
        studentId: { in: enrolledStudentIds },
        assessment: {
          courseId: { in: allowedCourseIds },
        },
      },
      select: {
        studentId: true,
        assessmentId: true,
        score: true,
        assessment: {
          select: { courseId: true },
        },
      },
    });

    // Map: key: `${studentId}_${courseId}` -> Map<assessmentId, bestScore>
    // Deduplicates multiple attempts per assessment so assessmentsSubmitted <= totalAssessments
    const studentAssessmentScores = new Map<
      string,
      Map<string, number | null>
    >();
    for (const s of submissions) {
      const key = `${s.studentId}_${s.assessment.courseId}`;
      let assessMap = studentAssessmentScores.get(key);
      if (!assessMap) {
        assessMap = new Map<string, number | null>();
        studentAssessmentScores.set(key, assessMap);
      }

      const existingScore = assessMap.get(s.assessmentId);
      if (s.score !== null && s.score !== undefined) {
        if (
          existingScore === undefined ||
          existingScore === null ||
          s.score > existingScore
        ) {
          assessMap.set(s.assessmentId, s.score);
        }
      } else if (!assessMap.has(s.assessmentId)) {
        assessMap.set(s.assessmentId, null);
      }
    }

    let completedCount = 0;
    let atRiskCount = 0;
    let activeCount = 0;
    let totalProgressSum = 0;

    const students: MonitoredStudentItem[] = enrollments.map((en) => {
      const meta = courseMetaMap.get(en.courseId) || {
        title: en.course.title,
        totalLessons: 0,
        totalAssessments: 0,
      };

      const assessMap = studentAssessmentScores.get(
        `${en.studentId}_${en.courseId}`,
      );
      const assessmentsSubmitted = assessMap ? assessMap.size : 0;

      let averageScore: number | null = null;
      if (assessMap && assessMap.size > 0) {
        let scoredCount = 0;
        let scoreSum = 0;
        for (const score of assessMap.values()) {
          if (score !== null && score !== undefined) {
            scoredCount++;
            scoreSum += score;
          }
        }
        if (scoredCount > 0) {
          averageScore = Math.round((scoreSum / scoredCount) * 10) / 10;
        }
      }

      const progressPercent = Math.min(100, Math.max(0, en.progressPercent || 0));
      totalProgressSum += progressPercent;
      const completedLessonsCount = Math.round(
        (progressPercent / 100) * meta.totalLessons,
      );

      let learningStatus: 'COMPLETED' | 'ON_TRACK' | 'NEEDS_ATTENTION' | 'NOT_STARTED';
      let learningStatusText: string;

      if (progressPercent >= 100 || en.completedAt) {
        learningStatus = 'COMPLETED';
        learningStatusText = 'Đã hoàn thành';
        completedCount++;
        activeCount++;
      } else if (progressPercent === 0 && assessmentsSubmitted === 0) {
        learningStatus = 'NOT_STARTED';
        learningStatusText = 'Chưa bắt đầu';
      } else if (
        progressPercent < 30 ||
        (averageScore !== null && averageScore < 5.0)
      ) {
        learningStatus = 'NEEDS_ATTENTION';
        learningStatusText = 'Cần nhắc nhở';
        atRiskCount++;
        activeCount++;
      } else {
        learningStatus = 'ON_TRACK';
        learningStatusText = 'Đang học';
        activeCount++;
      }

      const enrolledDate = new Date(en.enrolledAt);
      const enrolledAtText = enrolledDate.toLocaleDateString('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      });

      return {
        id: en.student.id,
        fullName: en.student.fullName,
        email: en.student.email,
        avatarUrl: en.student.avatarUrl,
        phoneNumber: en.student.phoneNumber,
        courseId: en.courseId,
        courseTitle: meta.title,
        enrolledAt: en.enrolledAt.toISOString(),
        enrolledAtText,
        completedAt: en.completedAt ? en.completedAt.toISOString() : null,
        progressPercent,
        completedLessonsCount,
        totalLessonsCount: meta.totalLessons,
        assessmentsSubmitted,
        totalAssessments: meta.totalAssessments,
        averageScore,
        learningStatus,
        learningStatusText,
      };
    });

    const totalStudents = enrollments.length;
    const averageProgress =
      totalStudents > 0 ? Math.round(totalProgressSum / totalStudents) : 0;

    return {
      summary: {
        totalStudents,
        activeStudents: activeCount,
        completedStudents: completedCount,
        atRiskStudents: atRiskCount,
        averageProgress,
      },
      students,
    };
  }

  async getStudentProgress(
    userId: string,
    studentId: string,
    courseId: string,
    role?: string,
  ): Promise<StudentProgressDetailResponse> {
    if (!studentId || !studentId.trim()) {
      throw new BadRequestException('Mã học sinh (studentId) không được để trống.');
    }
    if (!courseId || !courseId.trim()) {
      throw new BadRequestException('Mã khóa học (courseId) không được để trống.');
    }

    const whereCourse: { teacherId?: string; id?: string } = { id: courseId };
    if (role !== 'ADMIN') {
      whereCourse.teacherId = userId;
    }

    const [course, student, enrollment, chapters, assessments] =
      await Promise.all([
        this.prisma.course.findFirst({
          where: whereCourse,
          select: {
            id: true,
            title: true,
            description: true,
            thumbnailUrl: true,
            teacher: {
              select: {
                id: true,
                fullName: true,
                avatarUrl: true,
              },
            },
          },
        }),
        this.prisma.user.findUnique({
          where: { id: studentId },
          select: {
            id: true,
            fullName: true,
            email: true,
            avatarUrl: true,
            phoneNumber: true,
          },
        }),
        this.prisma.courseEnrollment.findUnique({
          where: {
            courseId_studentId: {
              courseId,
              studentId,
            },
          },
        }),
        this.prisma.chapter.findMany({
          where: { courseId },
          orderBy: { sortOrder: 'asc' },
          include: {
            lessons: {
              orderBy: { sortOrder: 'asc' },
              include: {
                progresses: {
                  where: { studentId },
                },
              },
            },
          },
        }),
        this.prisma.assessment.findMany({
          where: { courseId },
          orderBy: { createdAt: 'asc' },
          include: {
            submissions: {
              where: { studentId },
              orderBy: { attemptNumber: 'desc' },
            },
          },
        }),
      ]);

    if (!course) {
      throw new NotFoundException('Không tìm thấy khóa học hoặc bạn không có quyền truy cập.');
    }

    if (!student) {
      throw new NotFoundException('Không tìm thấy thông tin học sinh.');
    }

    if (!enrollment) {
      throw new ForbiddenException('Học sinh này chưa ghi danh vào khóa học.');
    }

    let totalLessons = 0;
    let completedLessons = 0;

    const chapterList: ChapterProgressItem[] = chapters.map((ch) => {
      let chCompleted = 0;
      const lessonItems: LessonProgressItem[] = ch.lessons.map((l) => {
        totalLessons++;
        const prog = l.progresses[0];
        const isCompleted = prog?.isCompleted || (prog?.progressPercent ?? 0) >= 100;
        if (isCompleted) {
          completedLessons++;
          chCompleted++;
        }
        return {
          id: l.id,
          title: l.title,
          sortOrder: l.sortOrder,
          videoUrl: l.videoUrl,
          durationMinutes: null,
          isCompleted: Boolean(isCompleted),
          progressPercent: prog ? Math.min(100, Math.max(0, prog.progressPercent)) : 0,
          completedAt: prog?.completedAt ? prog.completedAt.toISOString() : null,
        };
      });

      const chTotal = ch.lessons.length;
      const chPct = chTotal > 0 ? Math.round((chCompleted / chTotal) * 100) : 0;

      return {
        id: ch.id,
        title: ch.title,
        sortOrder: ch.sortOrder,
        totalLessons: chTotal,
        completedLessons: chCompleted,
        progressPercent: chPct,
        lessons: lessonItems,
      };
    });

    let submittedCount = 0;
    let passedCount = 0;
    let totalScoreSum = 0;

    const assessmentList: AssessmentProgressItem[] = assessments.map((a) => {
      const bestScore = a.submissions.reduce<number | null>((max, s) => {
        if (s.score !== null && s.score !== undefined) {
          return max === null ? s.score : Math.max(max, s.score);
        }
        return max;
      }, null);

      const hasSubmitted = a.submissions.length > 0;
      if (hasSubmitted) {
        submittedCount++;
        if (bestScore !== null) {
          totalScoreSum += bestScore;
          if (bestScore >= 5.0) passedCount++;
        }
      }

      const lastSub = a.submissions[0];
      let status: 'SUBMITTED' | 'PASSED' | 'FAILED' | 'NOT_SUBMITTED' = 'NOT_SUBMITTED';
      let statusText = 'Chưa làm bài';

      if (hasSubmitted) {
        if (bestScore !== null && bestScore >= 5.0) {
          status = 'PASSED';
          statusText = 'Đạt yêu cầu';
        } else if (bestScore !== null && bestScore < 5.0) {
          status = 'FAILED';
          statusText = 'Chưa đạt';
        } else {
          status = 'SUBMITTED';
          statusText = 'Đã nộp bài';
        }
      }

      const typeLabels: Record<string, string> = {
        QUIZ: 'Trắc nghiệm ngắn',
        TEST: 'Bài kiểm tra',
        EXAM: 'Đề thi kết thúc môn',
      };

      return {
        id: a.id,
        title: a.title,
        type: a.type,
        typeText: typeLabels[a.type] || 'Bài tập',
        totalScore: 10,
        durationMinutes: a.durationMinutes,
        attemptsCount: a.submissions.length,
        bestScore: bestScore !== null ? Math.round(bestScore * 10) / 10 : null,
        lastSubmittedAt: lastSub?.submittedAt ? lastSub.submittedAt.toISOString() : null,
        status,
        statusText,
      };
    });

    const averageScore = submittedCount > 0 ? Math.round((totalScoreSum / submittedCount) * 10) / 10 : null;
    const progressPercent = enrollment?.progressPercent ?? (totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0);

    let learningStatus: 'COMPLETED' | 'ON_TRACK' | 'NEEDS_ATTENTION' | 'NOT_STARTED' = 'NOT_STARTED';
    let learningStatusText = 'Chưa bắt đầu';

    if (progressPercent >= 100 || enrollment?.completedAt) {
      learningStatus = 'COMPLETED';
      learningStatusText = 'Đã hoàn thành';
    } else if (progressPercent === 0 && submittedCount === 0) {
      learningStatus = 'NOT_STARTED';
      learningStatusText = 'Chưa bắt đầu';
    } else if (progressPercent < 30 || (averageScore !== null && averageScore < 5.0)) {
      learningStatus = 'NEEDS_ATTENTION';
      learningStatusText = 'Cần nhắc nhở';
    } else {
      learningStatus = 'ON_TRACK';
      learningStatusText = 'Đang học';
    }

    const enrolledDate = enrollment ? new Date(enrollment.enrolledAt) : new Date();
    const enrolledAtText = enrolledDate.toLocaleDateString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });

    return {
      student,
      course,
      enrollment: {
        enrolledAt: enrollment ? enrollment.enrolledAt.toISOString() : new Date().toISOString(),
        enrolledAtText,
        completedAt: enrollment?.completedAt ? enrollment.completedAt.toISOString() : null,
        progressPercent,
        learningStatus,
        learningStatusText,
      },
      metrics: {
        totalLessons,
        completedLessons,
        lessonsProgressPercent: totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0,
        totalAssessments: assessments.length,
        submittedAssessments: submittedCount,
        averageScore,
        passedAssessments: passedCount,
      },
      chapters: chapterList,
      assessments: assessmentList,
      teacherNote: formatTeacherEvaluationsPlainText(enrollment?.teacherNote),
      teacherEvaluations: parseTeacherEvaluations(
        enrollment?.teacherNote,
        course.teacher,
        enrollment?.enrolledAt,
      ),
    };
  }

  async saveStudentProgressNote(
    userId: string,
    studentId: string,
    courseId: string,
    note: string,
    role?: string,
    noteId?: string,
  ): Promise<{
    success: boolean;
    teacherNote: string;
    teacherEvaluations: TeacherEvaluationItem[];
  }> {
    if (!studentId?.trim() || !courseId?.trim()) {
      throw new BadRequestException('Thiếu thông tin học sinh hoặc khóa học.');
    }

    const trimmedNote = (note || '').trim();
    if (!trimmedNote) {
      throw new BadRequestException('Vui lòng nhập nội dung nhận xét cho học sinh.');
    }

    const { course, actor, existingItems } =
      await this.loadStudentEvaluationContext(
        userId,
        studentId,
        courseId,
        role,
        'Bạn không có quyền gửi nhận xét học sinh trong khóa học này.',
      );

    const nowIso = new Date().toISOString();
    const isEdit = Boolean(noteId && existingItems.some((item) => item.id === noteId));
    const updatedItems =
      isEdit && noteId
        ? existingItems.map((item) =>
            item.id === noteId
              ? {
                  ...item,
                  content: trimmedNote,
                  updatedAt: nowIso,
                  teacher: actor,
                }
              : item,
          )
        : [
            {
              id: randomUUID(),
              content: trimmedNote,
              createdAt: nowIso,
              teacher: actor,
            },
            ...existingItems,
          ];

    const teacherNote = await this.persistStudentEvaluations(
      courseId,
      studentId,
      updatedItems,
    );

    const shortSnippet =
      trimmedNote.length > 90
        ? `${trimmedNote.slice(0, 90)}...`
        : trimmedNote;

    await this.notifyStudentEvaluationChange(
      studentId,
      courseId,
      isEdit
        ? 'Cập nhật nhận xét học tập từ giảng viên'
        : 'Nhận xét học tập từ giảng viên',
      isEdit
        ? `Giảng viên ${actor.fullName} đã cập nhật nhận xét học tập của bạn trong khóa "${course.title}": "${shortSnippet}"`
        : `Giảng viên ${actor.fullName} đã gửi đánh giá học tập cho bạn trong khóa "${course.title}": "${shortSnippet}"`,
    );

    return {
      success: true,
      teacherNote,
      teacherEvaluations: updatedItems,
    };
  }

  async deleteStudentProgressNote(
    userId: string,
    studentId: string,
    courseId: string,
    noteId: string,
    role?: string,
  ): Promise<{
    success: boolean;
    teacherNote: string;
    teacherEvaluations: TeacherEvaluationItem[];
  }> {
    if (!studentId?.trim() || !courseId?.trim() || !noteId?.trim()) {
      throw new BadRequestException('Thiếu thông tin nhận xét cần xóa.');
    }

    const { course, actor, existingItems } =
      await this.loadStudentEvaluationContext(
        userId,
        studentId,
        courseId,
        role,
        'Bạn không có quyền xóa nhận xét học sinh trong khóa học này.',
      );

    const deletedItem = existingItems.find((item) => item.id === noteId);
    const updatedItems = existingItems.filter((item) => item.id !== noteId);
    const teacherNote = await this.persistStudentEvaluations(
      courseId,
      studentId,
      updatedItems,
    );

    if (deletedItem) {
      const contentMessage =
        updatedItems.length > 0
          ? `Giảng viên ${actor.fullName} đã gỡ một nhận xét trong khóa "${course.title}". Hiện còn ${updatedItems.length} nhận xét mới nhất, bấm để cập nhật.`
          : `Giảng viên ${actor.fullName} đã gỡ nhận xét trước đó trong khóa "${course.title}". Bấm để xem trạng thái nhận xét mới nhất.`;

      await this.notifyStudentEvaluationChange(
        studentId,
        courseId,
        'Cập nhật nhận xét học tập từ giảng viên',
        contentMessage,
      );
    }

    return {
      success: true,
      teacherNote,
      teacherEvaluations: updatedItems,
    };
  }

  private async loadStudentEvaluationContext(
    userId: string,
    studentId: string,
    courseId: string,
    role: string | undefined,
    forbiddenMessage: string,
  ): Promise<{
    course: {
      id: string;
      title: string;
      teacherId: string;
      teacher: { id: string; fullName: string; avatarUrl: string | null };
    };
    actor: { id: string; fullName: string; avatarUrl: string | null };
    existingItems: TeacherEvaluationItem[];
  }> {
    const [course, actorUser, enrollment] = await Promise.all([
      this.prisma.course.findUnique({
        where: { id: courseId },
        select: {
          id: true,
          title: true,
          teacherId: true,
          teacher: {
            select: {
              id: true,
              fullName: true,
              avatarUrl: true,
            },
          },
        },
      }),
      this.prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          fullName: true,
          avatarUrl: true,
        },
      }),
      this.prisma.courseEnrollment.findUnique({
        where: {
          courseId_studentId: { courseId, studentId },
        },
        select: {
          courseId: true,
          teacherNote: true,
          enrolledAt: true,
        },
      }),
    ]);

    if (!course) {
      throw new NotFoundException('Không tìm thấy khóa học.');
    }
    if (role !== 'ADMIN' && course.teacherId !== userId) {
      throw new ForbiddenException(forbiddenMessage);
    }
    if (!enrollment) {
      throw new NotFoundException('Học sinh chưa ghi danh khóa học này.');
    }

    return {
      course,
      actor: actorUser ?? course.teacher,
      existingItems: parseTeacherEvaluations(
        enrollment.teacherNote,
        course.teacher,
        enrollment.enrolledAt,
      ),
    };
  }

  private async persistStudentEvaluations(
    courseId: string,
    studentId: string,
    items: TeacherEvaluationItem[],
  ): Promise<string> {
    const serialized = serializeTeacherEvaluations(items);
    await this.prisma.courseEnrollment.update({
      where: {
        courseId_studentId: { courseId, studentId },
      },
      data: { teacherNote: serialized },
    });
    return formatTeacherEvaluationsPlainText(serialized);
  }

  private async notifyStudentEvaluationChange(
    studentId: string,
    courseId: string,
    title: string,
    content: string,
  ): Promise<void> {
    try {
      await this.notificationService.createNotification({
        userId: studentId,
        title,
        content,
        targetUrl: `/courses/${courseId}?focus=teacher-evaluations`,
      });
    } catch {
      // Bỏ qua lỗi gửi thông báo để không làm gián đoạn thao tác của giảng viên
    }
  }

  private getInitials(fullName?: string | null): string {
    const parts = (fullName || '')
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    if (parts.length === 0) return 'HS';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }

  async getDashboardData(userId: string, role?: string) {
    const assigned = await this.getAssignedCourses(userId, role);
    const courseIds = assigned.courses.map((c) => c.id);
    const symbolPalette = ['blue', 'purple', 'teal'] as const;

    if (courseIds.length === 0) {
      return {
        stats: {
          totalCourses: 0,
          publishedCourses: 0,
          draftCourses: 0,
          totalStudents: 0,
          newStudentsThisMonth: 0,
          pendingGrading: 0,
          essayCount: 0,
          quizCount: 0,
          averageProgress: 0,
          progressChange: 0,
        },
        courses: [],
        activities: [],
        submissions: [],
        tasks: [],
      };
    }

    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const [enrollments, completedLessonRows, ungradedSubmissions] =
      await Promise.all([
        this.prisma.courseEnrollment.findMany({
          where: { courseId: { in: courseIds } },
          select: {
            courseId: true,
            studentId: true,
            progressPercent: true,
            enrolledAt: true,
          },
        }),
        this.prisma.lessonProgress.findMany({
          where: {
            isCompleted: true,
            lesson: {
              chapter: { courseId: { in: courseIds } },
            },
          },
          select: {
            studentId: true,
            lesson: {
              select: {
                chapter: { select: { courseId: true } },
              },
            },
          },
        }),
        this.prisma.assessmentSubmission.findMany({
          where: {
            submittedAt: { not: null },
            score: null,
            assessment: {
              courseId: { in: courseIds },
            },
          },
          select: {
            id: true,
            submittedAt: true,
            student: { select: { fullName: true } },
            assessment: {
              select: {
                title: true,
                questions: { select: { type: true } },
              },
            },
          },
          orderBy: { submittedAt: 'desc' },
        }),
      ]);

    const lessonCountByCourse = new Map<string, number>();
    for (const c of assigned.courses) {
      lessonCountByCourse.set(c.id, c.lessonCount || 0);
    }

    const completedByStudentCourse = new Map<string, number>();
    for (const row of completedLessonRows) {
      const cId = row.lesson?.chapter?.courseId;
      if (!cId) continue;
      const key = `${row.studentId}:${cId}`;
      completedByStudentCourse.set(key, (completedByStudentCourse.get(key) || 0) + 1);
    }

    const progressSumByCourse = new Map<string, number>();
    const progressCountByCourse = new Map<string, number>();
    let totalProgressSum = 0;
    const newStudentsThisMonthSet = new Set<string>();

    for (const enr of enrollments) {
      const totalLessons = lessonCountByCourse.get(enr.courseId) || 0;
      const completedCount =
        completedByStudentCourse.get(`${enr.studentId}:${enr.courseId}`) || 0;
      const computedProgress =
        totalLessons > 0
          ? Math.min(100, Math.round((completedCount / totalLessons) * 100))
          : 0;
      const effectiveProgress = Math.min(
        100,
        Math.max(0, Math.max(computedProgress, enr.progressPercent || 0)),
      );

      totalProgressSum += effectiveProgress;
      progressSumByCourse.set(
        enr.courseId,
        (progressSumByCourse.get(enr.courseId) || 0) + effectiveProgress,
      );
      progressCountByCourse.set(
        enr.courseId,
        (progressCountByCourse.get(enr.courseId) || 0) + 1,
      );

      if (enr.enrolledAt >= startOfMonth) {
        newStudentsThisMonthSet.add(enr.studentId);
      }
    }

    const averageProgress =
      enrollments.length > 0
        ? Math.round(totalProgressSum / enrollments.length)
        : 0;

    let essayCount = 0;
    let quizCount = 0;
    for (const sub of ungradedSubmissions) {
      const hasEssay = sub.assessment.questions.some(
        (q) => q.type === QuestionType.TEXT,
      );
      if (hasEssay) {
        essayCount += 1;
      } else {
        quizCount += 1;
      }
    }

    return {
      stats: {
        totalCourses: assigned.stats.totalCourses,
        publishedCourses: assigned.stats.activeCourses,
        draftCourses: assigned.stats.hiddenCourses,
        totalStudents: assigned.stats.totalStudents,
        newStudentsThisMonth: newStudentsThisMonthSet.size,
        pendingGrading: ungradedSubmissions.length,
        essayCount,
        quizCount,
        averageProgress,
        progressChange: 0,
      },
      courses: assigned.courses.slice(0, 5).map((c, idx) => {
        const count = progressCountByCourse.get(c.id) || 0;
        const sum = progressSumByCourse.get(c.id) || 0;
        return {
          id: c.id,
          title: c.title,
          symbol: c.title.charAt(0).toUpperCase() || '∑',
          symbolType: symbolPalette[idx % symbolPalette.length],
          studentsCount: c.studentCount,
          chaptersCount: c.chapterCount,
          updatedAt: c.updatedAt,
          progressPercent: count > 0 ? Math.round(sum / count) : 0,
        };
      }),
      activities: [],
      submissions: ungradedSubmissions.slice(0, 5).map((sub) => ({
        id: sub.id,
        studentName: sub.student.fullName || 'Học viên',
        studentInitials: this.getInitials(sub.student.fullName),
        examTitle: sub.assessment.title,
        submittedAt: sub.submittedAt ? this.formatDate(sub.submittedAt) : '',
        status: 'pending' as const,
        statusText: 'Chờ chấm điểm',
      })),
      tasks: [],
    };
  }

  async addChapter(
    userId: string,
    courseId: string,
    role?: string,
    title: string = '',
  ) {
    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
      select: { id: true, teacherId: true },
    });
    if (!course) {
      throw new NotFoundException('Không tìm thấy khóa học để thêm chương.');
    }
    if (role !== 'ADMIN' && course.teacherId !== userId) {
      throw new ForbiddenException(
        'Bạn không có quyền quản lý nội dung khóa học này.',
      );
    }

    const lastChapter = await this.prisma.chapter.findFirst({
      where: { courseId },
      orderBy: { sortOrder: 'desc' },
      select: { sortOrder: true },
    });
    const sortOrder = (lastChapter?.sortOrder ?? 0) + 1;

    return this.prisma.chapter.create({
      data: {
        courseId,
        title: title.trim() || `Chương ${sortOrder}`,
        sortOrder,
      },
    });
  }

  async updateChapter(
    userId: string,
    chapterId: string,
    role?: string,
    title: string = '',
  ) {
    const chapter = await this.prisma.chapter.findUnique({
      where: { id: chapterId },
      include: { course: { select: { teacherId: true } } },
    });
    if (!chapter) {
      throw new NotFoundException('Không tìm thấy chương học.');
    }
    if (role !== 'ADMIN' && chapter.course.teacherId !== userId) {
      throw new ForbiddenException(
        'Bạn không có quyền chỉnh sửa chương học này.',
      );
    }

    return this.prisma.chapter.update({
      where: { id: chapterId },
      data: {
        title: title.trim(),
      },
    });
  }

  async deleteChapter(userId: string, chapterId: string, role?: string) {
    const chapter = await this.prisma.chapter.findUnique({
      where: { id: chapterId },
      include: { course: { select: { teacherId: true } } },
    });
    if (!chapter) {
      throw new NotFoundException('Không tìm thấy chương học.');
    }
    if (role !== 'ADMIN' && chapter.course.teacherId !== userId) {
      throw new ForbiddenException('Bạn không có quyền xóa chương học này.');
    }

    return this.prisma.chapter.delete({
      where: { id: chapterId },
    });
  }

  async addLesson(
    userId: string,
    chapterId: string,
    role?: string,
    data: {
      title: string;
      content?: string | null;
      videoUrl?: string | null;
      attachments?: LessonAttachmentInput[];
    } = { title: '' },
  ) {
    const chapter = await this.prisma.chapter.findUnique({
      where: { id: chapterId },
      include: { course: { select: { teacherId: true } } },
    });
    if (!chapter) {
      throw new NotFoundException('Không tìm thấy chương học để thêm bài.');
    }
    if (role !== 'ADMIN' && chapter.course.teacherId !== userId) {
      throw new ForbiddenException(
        'Bạn không có quyền thêm bài học vào chương này.',
      );
    }

    const lastLesson = await this.prisma.lesson.findFirst({
      where: { chapterId },
      orderBy: { sortOrder: 'desc' },
      select: { sortOrder: true },
    });
    const sortOrder = (lastLesson?.sortOrder ?? 0) + 1;
    const normalizedAttachments = this.normalizeLessonAttachments(
      data.attachments,
    );

    return this.prisma.lesson.create({
      data: {
        chapterId,
        title: data.title.trim() || `Bài ${sortOrder}`,
        content: data.content ?? null,
        videoUrl: data.videoUrl ?? null,
        sortOrder,
        ...(normalizedAttachments.length > 0
          ? {
              attachments: {
                create: normalizedAttachments,
              },
            }
          : {}),
      },
      include: {
        attachments: LESSON_ATTACHMENTS_QUERY,
      },
    });
  }

  async updateLesson(
    userId: string,
    lessonId: string,
    role?: string,
    data: {
      title?: string;
      content?: string | null;
      videoUrl?: string | null;
      attachments?: LessonAttachmentInput[];
    } = {},
  ) {
    const lesson = await this.prisma.lesson.findUnique({
      where: { id: lessonId },
      include: {
        chapter: { include: { course: { select: { teacherId: true } } } },
      },
    });
    if (!lesson) {
      throw new NotFoundException('Không tìm thấy bài học.');
    }
    if (role !== 'ADMIN' && lesson.chapter.course.teacherId !== userId) {
      throw new ForbiddenException(
        'Bạn không có quyền chỉnh sửa bài học này.',
      );
    }

    const normalizedAttachments =
      data.attachments !== undefined
        ? this.normalizeLessonAttachments(data.attachments)
        : undefined;

    return this.prisma.$transaction(async (tx) => {
      if (normalizedAttachments !== undefined) {
        await tx.lessonAttachment.deleteMany({
          where: { lessonId },
        });
        if (normalizedAttachments.length > 0) {
          await tx.lessonAttachment.createMany({
            data: normalizedAttachments.map((att) => ({
              lessonId,
              ...att,
            })),
          });
        }
      }

      return tx.lesson.update({
        where: { id: lessonId },
        data: {
          ...(data.title ? { title: data.title.trim() } : {}),
          ...(data.content !== undefined ? { content: data.content } : {}),
          ...(data.videoUrl !== undefined ? { videoUrl: data.videoUrl } : {}),
        },
        include: {
          attachments: LESSON_ATTACHMENTS_QUERY,
        },
      });
    });
  }

  async deleteLesson(userId: string, lessonId: string, role?: string) {
    const lesson = await this.prisma.lesson.findUnique({
      where: { id: lessonId },
      include: {
        chapter: { include: { course: { select: { teacherId: true } } } },
      },
    });
    if (!lesson) {
      throw new NotFoundException('Không tìm thấy bài học.');
    }
    if (role !== 'ADMIN' && lesson.chapter.course.teacherId !== userId) {
      throw new ForbiddenException('Bạn không có quyền xóa bài học này.');
    }

    return this.prisma.lesson.delete({
      where: { id: lessonId },
    });
  }

  // ============================================================
  // ASSESSMENTS & ASSIGNMENTS METHODS (DATABASE BACKED)
  // ============================================================

  private isAssessmentPublished(
    startDate?: Date | string | null,
    dueDate?: Date | string | null,
    rawSettings?: unknown,
  ): boolean {
    const settings = this.normalizeAssignSettings(rawSettings);
    if (settings?.isPublished === false) {
      return false;
    }
    return Boolean(dueDate || startDate || settings);
  }

  private computeAssessmentStatus(params: {
    startDate?: Date | null;
    dueDate?: Date | null;
    assignSettings?: AssessmentAssignSettings | null;
    submittedCount?: number;
    attemptDraftsCount?: number;
  }): { status: 'DRAFT' | 'ASSIGNED' | 'CLOSED'; statusText: string } {
    const {
      startDate,
      dueDate,
      assignSettings,
      submittedCount = 0,
      attemptDraftsCount = 0,
    } = params;
    const now = new Date();
    const hasStudentActivity = submittedCount > 0 || attemptDraftsCount > 0;
    const hasSchedule = Boolean(startDate || dueDate);
    const isExplicitlyPublished = assignSettings?.isPublished === true;
    const isExplicitlyDraft = assignSettings?.isPublished === false;

    // Chỉ coi là bản nháp khi chưa công bố và chưa có học sinh nào nộp/làm bài
    if (
      !hasStudentActivity &&
      (isExplicitlyDraft || (!hasSchedule && !isExplicitlyPublished))
    ) {
      return { status: 'DRAFT', statusText: 'Bản nháp' };
    }
    if (dueDate && now > dueDate) {
      return { status: 'CLOSED', statusText: 'Đã đóng' };
    }
    if (startDate && now < startDate) {
      return { status: 'ASSIGNED', statusText: 'Chưa mở' };
    }
    return { status: 'ASSIGNED', statusText: 'Đang mở' };
  }

  async getAssessments(
    userId: string,
    role?: string,
    courseId?: string,
  ): Promise<LecturerAssessmentItem[]> {
    const whereCourse = role === 'ADMIN' ? {} : { teacherId: userId };

    const teacherCourses = await this.prisma.course.findMany({
      where: courseId ? { ...whereCourse, id: courseId } : whereCourse,
      select: { id: true },
    });
    const allowedCourseIds = teacherCourses.map((c) => c.id);

    if (allowedCourseIds.length === 0) {
      return [];
    }

    const assessments = await this.prisma.assessment.findMany({
      where: { courseId: { in: allowedCourseIds } },
      include: {
        course: {
          select: {
            id: true,
            title: true,
            _count: { select: { enrollments: true } },
          },
        },
        lesson: {
          select: {
            id: true,
            title: true,
            chapter: { select: { id: true, title: true } },
          },
        },
        questions: {
          select: { id: true, score: true },
        },
        _count: {
          select: { submissions: true, attemptDrafts: true },
        },
      },
      orderBy: { updatedAt: 'desc' },
    });

    return assessments.map((a) => {
      const assignSettings = this.normalizeAssignSettings(a.assignSettings);
      const { status, statusText } = this.computeAssessmentStatus({
        startDate: a.startDate,
        dueDate: a.dueDate,
        assignSettings,
        submittedCount: a._count.submissions,
        attemptDraftsCount: a._count.attemptDrafts,
      });
      const totalScore =
        Math.round(
          a.questions.reduce((sum, q) => sum + (q.score || 0), 0) * 100,
        ) / 100;

      return {
        id: a.id,
        title: a.title,
        type: a.type,
        courseId: a.courseId,
        courseTitle: a.course.title,
        lessonId: a.lessonId,
        lessonTitle: a.lesson?.title,
        chapterTitle: a.lesson?.chapter?.title,
        durationMinutes: a.durationMinutes,
        startDate: a.startDate ? a.startDate.toISOString() : null,
        dueDate: a.dueDate ? a.dueDate.toISOString() : null,
        status,
        statusText,
        totalScore,
        questionCount: a.questions.length,
        assignedStudentsCount: this.resolveAssignedStudentsCount(
          a.course._count.enrollments,
          assignSettings,
        ),
        submittedCount: a._count.submissions,
        createdAt: a.createdAt.toISOString(),
        updatedAt: a.updatedAt.toISOString(),
        assignSettings,
      };
    });
  }

  async getAssessmentById(
    userId: string,
    assessmentId: string,
    role?: string,
  ): Promise<LecturerAssessmentItem> {
    const a = await this.prisma.assessment.findUnique({
      where: { id: assessmentId },
      include: {
        course: {
          select: {
            id: true,
            title: true,
            teacherId: true,
            _count: { select: { enrollments: true } },
          },
        },
        lesson: {
          select: {
            id: true,
            title: true,
            chapter: { select: { id: true, title: true } },
          },
        },
        questions: {
          orderBy: { sortOrder: 'asc' },
          include: {
            options: {
              orderBy: { sortOrder: 'asc' },
            },
          },
        },
        _count: {
          select: { submissions: true, attemptDrafts: true },
        },
      },
    });

    if (!a) {
      throw new NotFoundException('Không tìm thấy bài tập hoặc bài kiểm tra.');
    }

    if (role !== 'ADMIN' && a.course.teacherId !== userId) {
      throw new ForbiddenException('Bạn không có quyền xem bài tập này.');
    }

    const assignSettings = this.normalizeAssignSettings(a.assignSettings);
    const { status, statusText } = this.computeAssessmentStatus({
      startDate: a.startDate,
      dueDate: a.dueDate,
      assignSettings,
      submittedCount: a._count.submissions,
      attemptDraftsCount: a._count.attemptDrafts,
    });
    const totalScore =
      Math.round(
        a.questions.reduce((sum, q) => sum + (q.score || 0), 0) * 100,
      ) / 100;

    return {
      id: a.id,
      title: a.title,
      type: a.type,
      courseId: a.courseId,
      courseTitle: a.course.title,
      lessonId: a.lessonId,
      lessonTitle: a.lesson?.title,
      chapterTitle: a.lesson?.chapter?.title,
      durationMinutes: a.durationMinutes,
      startDate: a.startDate ? a.startDate.toISOString() : null,
      dueDate: a.dueDate ? a.dueDate.toISOString() : null,
      status,
      statusText,
      totalScore,
      questionCount: a.questions.length,
      assignedStudentsCount: this.resolveAssignedStudentsCount(
        a.course._count.enrollments,
        assignSettings,
      ),
      submittedCount: a._count.submissions,
      createdAt: a.createdAt.toISOString(),
      updatedAt: a.updatedAt.toISOString(),
      assignSettings,
      questions: a.questions.map((q) => ({
        id: q.id,
        content: q.content,
        imageUrl: q.imageUrl,
        type: q.type,
        score: q.score,
        sortOrder: q.sortOrder,
        solutionText: q.solutionText,
        solutionFileUrl: q.solutionFileUrl,
        options: q.options.map((opt) => ({
          id: opt.id,
          content: opt.content,
          imageUrl: opt.imageUrl,
          isCorrect: opt.isCorrect,
          sortOrder: opt.sortOrder,
        })),
      })),
    };
  }

  async getAssessmentResults(
    userId: string,
    assessmentId: string,
    role?: string,
  ) {
    const a = await this.prisma.assessment.findUnique({
      where: { id: assessmentId },
      include: {
        course: {
          select: {
            id: true,
            title: true,
            teacherId: true,
            enrollments: {
              include: {
                student: {
                  select: {
                    id: true,
                    fullName: true,
                    email: true,
                    avatarUrl: true,
                  },
                },
              },
              orderBy: { enrolledAt: 'desc' },
            },
          },
        },
        lesson: {
          select: {
            id: true,
            title: true,
            chapter: { select: { id: true, title: true } },
          },
        },
        questions: {
          orderBy: { sortOrder: 'asc' },
          include: {
            options: {
              orderBy: { sortOrder: 'asc' },
            },
          },
        },
        submissions: {
          include: {
            student: {
              select: {
                id: true,
                fullName: true,
                email: true,
                avatarUrl: true,
              },
            },
            answers: {
              select: {
                id: true,
                questionId: true,
                selectedOptionId: true,
                answerText: true,
                answerImageUrl: true,
                score: true,
                selectedOption: {
                  select: {
                    id: true,
                    content: true,
                    isCorrect: true,
                  },
                },
              },
            },
          },
          orderBy: { submittedAt: 'desc' },
        },
        _count: {
          select: { attemptDrafts: true },
        },
      },
    });

    if (!a) {
      throw new NotFoundException('Không tìm thấy bài tập hoặc bài kiểm tra.');
    }

    if (role !== 'ADMIN' && a.course.teacherId !== userId) {
      throw new ForbiddenException('Bạn không có quyền xem bài tập này.');
    }

    const assignSettings = this.normalizeAssignSettings(a.assignSettings);
    const { status, statusText } = this.computeAssessmentStatus({
      startDate: a.startDate,
      dueDate: a.dueDate,
      assignSettings,
      submittedCount: a.submissions.length,
      attemptDraftsCount: a._count.attemptDrafts,
    });
    const rawTotalScore =
      Math.round(
        a.questions.reduce((sum, q) => sum + (q.score > 0 ? q.score : 1), 0) * 100,
      ) / 100;
    const scaleTotalScore = 10;

    const enrolledStudentsRaw = a.course.enrollments.map((en) => en.student);
    const targetStudentIdSet =
      assignSettings?.targetType === 'CUSTOM' &&
      assignSettings.selectedStudentIds.length > 0
        ? new Set(assignSettings.selectedStudentIds)
        : null;

    const enrolledStudents = targetStudentIdSet
      ? enrolledStudentsRaw.filter((st) => targetStudentIdSet.has(st.id))
      : enrolledStudentsRaw;

    const mappedAssessment: LecturerAssessmentItem = {
      id: a.id,
      title: a.title,
      type: a.type,
      courseId: a.courseId,
      courseTitle: a.course.title,
      lessonId: a.lessonId,
      lessonTitle: a.lesson?.title,
      chapterTitle: a.lesson?.chapter?.title,
      durationMinutes: a.durationMinutes,
      startDate: a.startDate ? a.startDate.toISOString() : null,
      dueDate: a.dueDate ? a.dueDate.toISOString() : null,
      status,
      statusText,
      totalScore: rawTotalScore,
      questionCount: a.questions.length,
      assignedStudentsCount: enrolledStudents.length,
      submittedCount: a.submissions.length,
      createdAt: a.createdAt.toISOString(),
      updatedAt: a.updatedAt.toISOString(),
      assignSettings,
      questions: a.questions.map((q) => ({
        id: q.id,
        content: q.content,
        imageUrl: q.imageUrl,
        type: q.type,
        score: q.score,
        sortOrder: q.sortOrder,
        solutionText: q.solutionText,
        solutionFileUrl: q.solutionFileUrl,
        options: q.options.map((opt) => ({
          id: opt.id,
          content: opt.content,
          imageUrl: opt.imageUrl,
          isCorrect: opt.isCorrect,
          sortOrder: opt.sortOrder,
        })),
      })),
    };

    // Submissions from real database records
    const studentSubmissionMap = new Map<string, typeof a.submissions[0]>();
    for (const sub of a.submissions) {
      if (!studentSubmissionMap.has(sub.studentId)) {
        studentSubmissionMap.set(sub.studentId, sub);
      }
    }

    const allStudentIds = new Set<string>();
    const studentList: Array<{ id: string; fullName: string; email: string; avatarUrl?: string | null }> = [];

    for (const st of enrolledStudents) {
      allStudentIds.add(st.id);
      studentList.push(st);
    }

    for (const sub of a.submissions) {
      if (!allStudentIds.has(sub.studentId)) {
        allStudentIds.add(sub.studentId);
        studentList.push(sub.student);
      }
    }

    const submissions = studentList.map((student) => {
      const sub = studentSubmissionMap.get(student.id);

      if (!sub) {
        return {
          id: `unsub-${student.id}`,
          studentId: student.id,
          studentName: student.fullName,
          studentEmail: student.email,
          avatarUrl: student.avatarUrl,
          attemptNumber: 0,
          score: 0,
          totalScore: scaleTotalScore,
          percentage: 0,
          correctCount: 0,
          totalQuestions: a.questions.length,
          timeSpentMinutes: 0,
          submittedAt: '--',
          isLate: false,
          status: 'NOT_SUBMITTED' as const,
          statusText: 'Chưa nộp bài',
          gradeTier: 'WEAK' as const,
          gradeTierText: 'Chưa dự thi',
          feedback: '',
          tabSwitchCount: 0,
          fullscreenExitCount: 0,
          violationLogs: [] as Array<{
            type: string;
            timestamp: string;
            detail?: string;
          }>,
          answers: [],
        };
      }

      const studentAnsMap = new Map(sub.answers.map((ans) => [ans.questionId, ans]));

      const answers = a.questions.map((q, qIdx) => {
        const studentAns = studentAnsMap.get(q.id);
        const qWeight = q.score > 0 ? q.score : 1;

        let selectedOptionId: string | null = studentAns?.selectedOptionId || null;
        let selectedOptionContent: string | null = null;
        let correctOptionId: string | null = null;
        let correctOptionContent: string | null = null;
        let isCorrect = false;
        const scoreAwarded =
          studentAns?.score !== null && studentAns?.score !== undefined
            ? studentAns.score
            : 0;

        if (q.type === QuestionType.TEXT) {
          selectedOptionContent = studentAns?.answerText?.trim() || null;
          correctOptionContent = q.options[0]?.content?.trim() || null;
          isCorrect = scoreAwarded >= qWeight - 0.001;
        } else if (q.type === QuestionType.MULTIPLE_CHOICE) {
          const correctOpts = q.options.filter((opt) => opt.isCorrect);
          correctOptionId = correctOpts[0]?.id || null;
          correctOptionContent =
            correctOpts.length > 0
              ? correctOpts.map((opt) => opt.content).join(', ')
              : null;

          const selectedIds = this.parseSelectedOptionIds(
            studentAns?.selectedOptionId,
            studentAns?.answerText,
            q.type,
          );
          const selectedOpts = q.options.filter((opt) =>
            selectedIds.includes(opt.id),
          );
          selectedOptionId = selectedIds[0] || null;
          selectedOptionContent =
            selectedOpts.length > 0
              ? selectedOpts.map((opt) => opt.content).join(', ')
              : null;

          isCorrect =
            correctOpts.length > 0 &&
            selectedOpts.length === correctOpts.length &&
            correctOpts.every((opt) => selectedIds.includes(opt.id));
        } else {
          const correctOpt = q.options.find((opt) => opt.isCorrect);
          correctOptionId = correctOpt?.id || null;
          correctOptionContent = correctOpt?.content || null;
          selectedOptionContent = studentAns?.selectedOption?.content || null;
          isCorrect = studentAns?.selectedOption?.isCorrect ?? false;
        }

        return {
          questionId: q.id,
          questionNumber: qIdx + 1,
          questionContent: q.content,
          questionType: q.type,
          selectedOptionId,
          selectedOptionContent,
          answerImageUrl: studentAns?.answerImageUrl || null,
          correctOptionId,
          correctOptionContent,
          isCorrect,
          scoreAwarded:
            studentAns?.score !== null && studentAns?.score !== undefined
              ? studentAns.score
              : isCorrect
                ? qWeight
                : 0,
          questionScore: qWeight,
          solutionText: q.solutionText || null,
        };
      });

      const correctCount = answers.filter((ans) => ans.isCorrect).length;
      const earnedRaw = answers.reduce((sum, ans) => sum + ans.scoreAwarded, 0);
      const fallbackScore10 =
        rawTotalScore > 0
          ? Math.round((earnedRaw / rawTotalScore) * 10 * 10) / 10
          : 0;
      const finalScore =
        sub.score !== null && sub.score !== undefined
          ? sub.score
          : fallbackScore10;
      const roundedScore = Math.round(finalScore * 10) / 10;
      const percentage = Math.min(
        100,
        Math.max(0, Math.round((roundedScore / scaleTotalScore) * 100)),
      );

      let gradeTier: 'EXCELLENT' | 'GOOD' | 'FAIR' | 'AVERAGE' | 'WEAK';
      let gradeTierText: string;
      if (roundedScore >= 9.0) {
        gradeTier = 'EXCELLENT';
        gradeTierText = 'Xuất sắc';
      } else if (roundedScore >= 8.0) {
        gradeTier = 'GOOD';
        gradeTierText = 'Giỏi';
      } else if (roundedScore >= 6.5) {
        gradeTier = 'FAIR';
        gradeTierText = 'Khá';
      } else if (roundedScore >= 5.0) {
        gradeTier = 'AVERAGE';
        gradeTierText = 'Trung bình';
      } else {
        gradeTier = 'WEAK';
        gradeTierText = 'Cần cố gắng';
      }

      const isLate =
        a.dueDate && sub.submittedAt
          ? new Date(sub.submittedAt) > new Date(a.dueDate)
          : false;

      return {
        id: sub.id,
        studentId: student.id,
        studentName: student.fullName,
        studentEmail: student.email,
        avatarUrl: student.avatarUrl,
        attemptNumber: sub.attemptNumber,
        score: roundedScore,
        totalScore: scaleTotalScore,
        percentage,
        correctCount,
        totalQuestions: a.questions.length,
        timeSpentMinutes: a.durationMinutes || 0,
        submittedAt: sub.submittedAt
          ? new Date(sub.submittedAt).toLocaleString('vi-VN')
          : 'Đã nộp bài',
        isLate,
        status: 'GRADED' as const,
        statusText: isLate ? 'Nộp muộn' : 'Đã nộp bài',
        gradeTier,
        gradeTierText,
        feedback: sub.feedback || '',
        tabSwitchCount: sub.tabSwitchCount ?? 0,
        fullscreenExitCount: sub.fullscreenExitCount ?? 0,
        violationLogs: Array.isArray(sub.violationLogs)
          ? (sub.violationLogs as Array<{
              type: string;
              timestamp: string;
              detail?: string;
            }>)
          : [],
        answers,
      };
    });

    const submittedSubmissions = submissions.filter((s) => s.status === 'GRADED');
    const totalStudents = studentList.length;
    const submittedCount = submittedSubmissions.length;
    const unsubmittedCount = totalStudents - submittedCount;
    const submissionRate =
      totalStudents > 0 ? Math.round((submittedCount / totalStudents) * 100) : 0;

    const scores = submittedSubmissions.map((s) => s.score);
    const averageScore =
      scores.length > 0
        ? Math.round(
            (scores.reduce((sum, sc) => sum + sc, 0) / scores.length) * 100,
          ) / 100
        : 0;
    const highestScore = scores.length > 0 ? Math.max(...scores) : 0;
    const lowestScore = scores.length > 0 ? Math.min(...scores) : 0;

    let passedCount = 0;
    let failedCount = 0;
    let distExcellent = 0;
    let distGood = 0;
    let distFair = 0;
    let distAverage = 0;
    let distWeak = 0;

    for (const s of submittedSubmissions) {
      if (s.score >= 5.0) {
        passedCount++;
      } else {
        failedCount++;
      }

      if (s.score >= 9.0) distExcellent++;
      else if (s.score >= 8.0) distGood++;
      else if (s.score >= 6.5) distFair++;
      else if (s.score >= 5.0) distAverage++;
      else distWeak++;
    }

    const passRate =
      submittedCount > 0 ? Math.round((passedCount / submittedCount) * 100) : 0;

    const gradeDistribution = [
      {
        range: '9.0 - 10.0',
        label: 'Xuất sắc',
        count: distExcellent,
        percent:
          submittedCount > 0
            ? Math.round((distExcellent / submittedCount) * 100)
            : 0,
        color: '#10b981',
      },
      {
        range: '8.0 - 8.9',
        label: 'Giỏi',
        count: distGood,
        percent:
          submittedCount > 0
            ? Math.round((distGood / submittedCount) * 100)
            : 0,
        color: '#1d68f2',
      },
      {
        range: '6.5 - 7.9',
        label: 'Khá',
        count: distFair,
        percent:
          submittedCount > 0
            ? Math.round((distFair / submittedCount) * 100)
            : 0,
        color: '#06b6d4',
      },
      {
        range: '5.0 - 6.4',
        label: 'Trung bình',
        count: distAverage,
        percent:
          submittedCount > 0
            ? Math.round((distAverage / submittedCount) * 100)
            : 0,
        color: '#f59e0b',
      },
      {
        range: '< 5.0',
        label: 'Cần cố gắng',
        count: distWeak,
        percent:
          submittedCount > 0
            ? Math.round((distWeak / submittedCount) * 100)
            : 0,
        color: '#ef4444',
      },
    ];

    // Single-pass question statistics aggregation: O(S * A + Q) instead of O(Q * S * A)
    const questionStatMap = new Map<string, { correct: number; total: number }>();
    for (const sub of submittedSubmissions) {
      for (const ans of sub.answers) {
        let stat = questionStatMap.get(ans.questionId);
        if (!stat) {
          stat = { correct: 0, total: 0 };
          questionStatMap.set(ans.questionId, stat);
        }
        stat.total += 1;
        if (ans.isCorrect) stat.correct += 1;
      }
    }

    const questionStats = a.questions.map((q, qIdx) => {
      const stat = questionStatMap.get(q.id) || { correct: 0, total: 0 };
      const correctAttempts = stat.correct;
      const totalAttempts = stat.total;

      const correctRate =
        totalAttempts > 0 ? Math.round((correctAttempts / totalAttempts) * 100) : 0;
      let difficulty: 'EASY' | 'MEDIUM' | 'HARD' = 'MEDIUM';
      let difficultyText = 'Vừa sức';

      if (correctRate >= 80) {
        difficulty = 'EASY';
        difficultyText = 'Dễ - Nắm vững';
      } else if (correctRate < 50) {
        difficulty = 'HARD';
        difficultyText = 'Khó - Cần ôn tập lại';
      }

      return {
        questionId: q.id,
        questionNumber: qIdx + 1,
        content: q.content,
        score: q.score,
        type: q.type,
        correctCount: correctAttempts,
        totalAttempts,
        correctRate,
        difficulty,
        difficultyText,
      };
    });

    return {
      assessment: mappedAssessment,
      totalStudents,
      submittedCount,
      unsubmittedCount,
      submissionRate,
      averageScore,
      highestScore,
      lowestScore,
      passRate,
      passedCount,
      failedCount,
      gradeDistribution,
      questionStats,
      submissions,
    };
  }

  private async assertLessonBelongsToCourse(
    lessonId: string,
    courseId: string,
  ): Promise<void> {
    const lesson = await this.prisma.lesson.findFirst({
      where: { id: lessonId, chapter: { courseId } },
      select: { id: true },
    });
    if (!lesson) {
      throw new BadRequestException(
        'Bài học được chọn không thuộc khóa học của bài kiểm tra này.',
      );
    }
  }

  async createAssessment(
    userId: string,
    data: CreateAssessmentDto,
    role?: string,
  ): Promise<LecturerAssessmentItem> {
    let targetCourseId = data.courseId;

    if (!targetCourseId) {
      const firstCourse = await this.prisma.course.findFirst({
        where: role === 'ADMIN' ? {} : { teacherId: userId },
        orderBy: { createdAt: 'asc' },
      });
      if (!firstCourse) {
        throw new BadRequestException(
          'Bạn chưa có khóa học nào để tạo bài tập. Vui lòng tạo khóa học trước.',
        );
      }
      targetCourseId = firstCourse.id;
    } else {
      const course = await this.prisma.course.findUnique({
        where: { id: targetCourseId },
      });
      if (!course) {
        throw new NotFoundException('Không tìm thấy khóa học.');
      }
      if (role !== 'ADMIN' && course.teacherId !== userId) {
        throw new ForbiddenException(
          'Bạn không có quyền tạo bài tập cho khóa học này.',
        );
      }
    }

    if (data.lessonId) {
      await this.assertLessonBelongsToCourse(data.lessonId, targetCourseId);
    }

    const created = await this.prisma.assessment.create({
      data: {
        courseId: targetCourseId,
        lessonId: data.lessonId || null,
        title: data.title?.trim() || 'Bài tập mới',
        type: data.type || AssessmentType.QUIZ,
        durationMinutes: data.durationMinutes
          ? Number(data.durationMinutes)
          : null,
        startDate: data.startDate ? new Date(data.startDate) : null,
        dueDate: data.dueDate ? new Date(data.dueDate) : null,
        ...(data.assignSettings !== undefined
          ? { assignSettings: this.toPrismaAssignSettings(data.assignSettings) }
          : {}),
        questions: data.questions?.length
          ? {
              create: data.questions.map((q, qIdx) =>
                this.buildQuestionCreateFields(q, q.sortOrder ?? qIdx + 1),
              ),
            }
          : undefined,
      },
    });

    const hasPublishSchedule = this.isAssessmentPublished(
      data.startDate,
      data.dueDate,
      data.assignSettings,
    );
    const shouldNotify =
      data.notifyStudents === true ||
      (data.notifyStudents !== false && hasPublishSchedule);

    if (shouldNotify) {
      await this.tryNotifyAssessmentOnPublish(
        created.id,
        userId,
        role,
        data.assignSettings,
        data.targetStudentIds,
      );
    }

    return this.getAssessmentById(userId, created.id, role);
  }

  async updateAssessment(
    userId: string,
    assessmentId: string,
    data: UpdateAssessmentDto,
    role?: string,
  ): Promise<LecturerAssessmentItem> {
    const existing = await this.prisma.assessment.findUnique({
      where: { id: assessmentId },
      include: {
        course: true,
        questions: {
          include: { options: true },
        },
        _count: {
          select: { submissions: true },
        },
      },
    });
    if (!existing) {
      throw new NotFoundException('Không tìm thấy bài tập hoặc bài kiểm tra.');
    }
    if (role !== 'ADMIN' && existing.course.teacherId !== userId) {
      throw new ForbiddenException('Bạn không có quyền chỉnh sửa bài tập này.');
    }

    if (data.courseId && data.courseId !== existing.courseId) {
      const targetCourse = await this.prisma.course.findUnique({
        where: { id: data.courseId },
      });
      if (!targetCourse) {
        throw new NotFoundException('Khóa học mới không tồn tại.');
      }
      if (role !== 'ADMIN' && targetCourse.teacherId !== userId) {
        throw new ForbiddenException(
          'Bạn không có quyền chuyển bài sang khóa học này.',
        );
      }
    }

    const nextCourseId = data.courseId ?? existing.courseId;
    const nextLessonId =
      data.lessonId !== undefined ? data.lessonId || null : existing.lessonId;
    if (nextLessonId) {
      await this.assertLessonBelongsToCourse(nextLessonId, nextCourseId);
    }

    const hasSubmissions = existing._count.submissions > 0;

    await this.prisma.$transaction(async (tx) => {
      await tx.assessment.update({
        where: { id: assessmentId },
        data: {
          ...(data.title !== undefined
            ? { title: data.title.trim() || 'Bài tập' }
            : {}),
          ...(data.type !== undefined ? { type: data.type } : {}),
          ...(data.courseId !== undefined ? { courseId: data.courseId } : {}),
          ...(data.lessonId !== undefined
            ? { lessonId: data.lessonId || null }
            : {}),
          ...(data.durationMinutes !== undefined
            ? {
                durationMinutes: data.durationMinutes
                  ? Number(data.durationMinutes)
                  : null,
              }
            : {}),
          ...(data.startDate !== undefined
            ? { startDate: data.startDate ? new Date(data.startDate) : null }
            : {}),
          ...(data.dueDate !== undefined
            ? { dueDate: data.dueDate ? new Date(data.dueDate) : null }
            : {}),
          ...(data.assignSettings !== undefined
            ? { assignSettings: this.toPrismaAssignSettings(data.assignSettings) }
            : {}),
        },
      });

      if (data.questions !== undefined) {
        if (!hasSubmissions) {
          await tx.question.deleteMany({
            where: { assessmentId },
          });

          for (let qIdx = 0; qIdx < data.questions.length; qIdx++) {
            await tx.question.create({
              data: {
                assessmentId,
                ...this.buildQuestionCreateFields(data.questions[qIdx], qIdx + 1),
              },
            });
          }
        } else {
          // Bảo toàn ID câu hỏi và đáp án để tránh onDelete: Cascade làm mất SubmissionAnswer
          const existingQMap = new Map(existing.questions.map((q) => [q.id, q]));
          const matchedExistingIds = new Set(
            data.questions
              .map((q) => q.id)
              .filter((id): id is string => Boolean(id && existingQMap.has(id))),
          );

          if (matchedExistingIds.size < existing.questions.length) {
            throw new BadRequestException(
              'Bài kiểm tra đã có học sinh nộp bài, không thể xóa câu hỏi hiện có để bảo toàn dữ liệu bài làm.',
            );
          }

          const allRemovedOptIds: string[] = [];
          for (let qIdx = 0; qIdx < data.questions.length; qIdx++) {
            const q = data.questions[qIdx];
            const existingQ = q.id ? existingQMap.get(q.id) : undefined;
            if (!existingQ) continue;

            const incomingType = q.type || existingQ.type;
            if (incomingType !== existingQ.type) {
              throw new BadRequestException(
                `Câu ${qIdx + 1} đã có học sinh nộp bài, không thể thay đổi loại câu hỏi.`,
              );
            }

            const matchedOptIdSet = new Set(
              (q.options || [])
                .map((opt) => opt.id)
                .filter((id): id is string => Boolean(id)),
            );
            for (const opt of existingQ.options) {
              if (!matchedOptIdSet.has(opt.id)) {
                allRemovedOptIds.push(opt.id);
              }
            }
          }

          if (allRemovedOptIds.length > 0) {
            const usedOptions = await tx.submissionAnswer.findMany({
              where: {
                submission: { assessmentId },
                selectedOptionId: { in: allRemovedOptIds },
              },
              select: { selectedOptionId: true },
              distinct: ['selectedOptionId'],
            });
            if (usedOptions.length > 0) {
              throw new BadRequestException(
                'Có lựa chọn đã được học sinh chọn khi nộp bài, không thể xóa.',
              );
            }
            await tx.questionOption.deleteMany({
              where: { id: { in: allRemovedOptIds } },
            });
          }

          const existingQuestionIds = existing.questions.map((q) => q.id);
          if (existingQuestionIds.length > 0) {
            await tx.question.updateMany({
              where: { assessmentId },
              data: { sortOrder: { increment: 10000 } },
            });
            await tx.questionOption.updateMany({
              where: { questionId: { in: existingQuestionIds } },
              data: { sortOrder: { increment: 10000 } },
            });
          }

          for (let qIdx = 0; qIdx < data.questions.length; qIdx++) {
            const q = data.questions[qIdx];
            const existingQ = q.id ? existingQMap.get(q.id) : undefined;

            if (existingQ) {
              await tx.question.update({
                where: { id: existingQ.id },
                data: {
                  content: q.content || '',
                  imageUrl: q.imageUrl?.trim() || null,
                  score: Number(q.score) || 1,
                  sortOrder: qIdx + 1,
                  solutionText: q.solutionText || null,
                  solutionFileUrl: q.solutionFileUrl || null,
                },
              });

              const incomingOpts = q.options || [];
              const existingOptMap = new Map(
                existingQ.options.map((opt) => [opt.id, opt]),
              );

              for (let optIdx = 0; optIdx < incomingOpts.length; optIdx++) {
                const opt = incomingOpts[optIdx];
                const existingOpt = opt.id ? existingOptMap.get(opt.id) : undefined;
                if (existingOpt) {
                  await tx.questionOption.update({
                    where: { id: existingOpt.id },
                    data: {
                      content: opt.content || '',
                      imageUrl: opt.imageUrl?.trim() || null,
                      isCorrect: Boolean(opt.isCorrect),
                      sortOrder: optIdx + 1,
                    },
                  });
                } else {
                  await tx.questionOption.create({
                    data: {
                      questionId: existingQ.id,
                      content: opt.content || '',
                      imageUrl: opt.imageUrl?.trim() || null,
                      isCorrect: Boolean(opt.isCorrect),
                      sortOrder: optIdx + 1,
                    },
                  });
                }
              }
            } else {
              await tx.question.create({
                data: {
                  assessmentId,
                  ...this.buildQuestionCreateFields(q, qIdx + 1),
                },
              });
            }
          }
        }
      }
    });

    const wasPublished = this.isAssessmentPublished(
      existing.startDate,
      existing.dueDate,
      existing.assignSettings,
    );
    const nextStartDate =
      data.startDate !== undefined ? data.startDate : existing.startDate;
    const nextDueDate =
      data.dueDate !== undefined ? data.dueDate : existing.dueDate;
    const nextAssignSettings =
      data.assignSettings !== undefined
        ? data.assignSettings
        : existing.assignSettings;
    const isNowPublished = this.isAssessmentPublished(
      nextStartDate,
      nextDueDate,
      nextAssignSettings,
    );
    const shouldNotify =
      data.notifyStudents === true ||
      (data.notifyStudents !== false && !wasPublished && isNowPublished);

    if (shouldNotify) {
      await this.tryNotifyAssessmentOnPublish(
        assessmentId,
        userId,
        role,
        nextAssignSettings,
        data.targetStudentIds,
      );
    }

    return this.getAssessmentById(userId, assessmentId, role);
  }

  async deleteAssessment(
    userId: string,
    assessmentId: string,
    role?: string,
  ): Promise<{ success: boolean }> {
    const existing = await this.prisma.assessment.findUnique({
      where: { id: assessmentId },
      include: { course: true },
    });
    if (!existing) {
      throw new NotFoundException('Không tìm thấy bài tập.');
    }
    if (role !== 'ADMIN' && existing.course.teacherId !== userId) {
      throw new ForbiddenException('Bạn không có quyền xóa bài tập này.');
    }

    await this.prisma.assessment.delete({
      where: { id: assessmentId },
    });

    return { success: true };
  }

  /**
   * Tự động hoặc thủ công gửi thông báo đến các học sinh đã ghi danh khóa học khi có bài kiểm tra mới
   */
  async notifyStudentsAboutAssessment(
    assessmentId: string,
    userId?: string,
    role?: string,
    options?: {
      targetStudentIds?: string[];
      force?: boolean;
      customMessage?: string;
    },
  ): Promise<{ success: boolean; notifiedCount: number; message: string }> {
    const assessment = await this.prisma.assessment.findUnique({
      where: { id: assessmentId },
      include: {
        course: {
          select: {
            id: true,
            title: true,
            teacherId: true,
          },
        },
      },
    });

    if (!assessment) {
      throw new NotFoundException('Không tìm thấy bài kiểm tra.');
    }

    if (
      userId &&
      role !== 'ADMIN' &&
      assessment.course.teacherId !== userId
    ) {
      throw new ForbiddenException('Bạn không có quyền thông báo cho bài tập của khóa học này.');
    }

    const effectiveTargetIds = this.resolveTargetStudentIdsFromSettings(
      assessment.assignSettings,
      options?.targetStudentIds,
    );

    // Lấy danh sách học sinh đã ghi danh khóa học (tôn trọng danh sách chỉ định nếu có)
    const enrollments = await this.prisma.courseEnrollment.findMany({
      where: {
        courseId: assessment.courseId,
        ...(effectiveTargetIds ? { studentId: { in: effectiveTargetIds } } : {}),
      },
      select: { studentId: true },
    });

    let studentIdsToNotify = enrollments.map((e) => e.studentId);

    if (studentIdsToNotify.length === 0) {
      return {
        success: true,
        notifiedCount: 0,
        message: 'Khóa học chưa có học sinh nào ghi danh để nhận thông báo.',
      };
    }

    const targetUrl = `/courses/${assessment.courseId}/exams/${assessment.id}`;

    // Chống spam: Nếu không bật force, lọc bỏ những học sinh đã nhận thông báo bài này trong vòng 12h
    if (!options?.force) {
      const twelveHoursAgo = new Date(Date.now() - 12 * 60 * 60 * 1000);
      const recentNotifications = await this.prisma.notification.findMany({
        where: {
          userId: { in: studentIdsToNotify },
          targetUrl,
          createdAt: { gte: twelveHoursAgo },
        },
        select: { userId: true },
      });

      const recentUserIds = new Set(recentNotifications.map((n) => n.userId));
      studentIdsToNotify = studentIdsToNotify.filter((id) => !recentUserIds.has(id));
    }

    if (studentIdsToNotify.length === 0) {
      return {
        success: true,
        notifiedCount: 0,
        message: 'Tất cả học sinh đã nhận được thông báo về bài kiểm tra này gần đây.',
      };
    }

    // Xây dựng nội dung thông báo trực quan, đầy đủ thông tin
    const courseTitle = assessment.course?.title || 'Khóa học';
    let dueInfo = '';
    if (assessment.dueDate) {
      const dueDateObj = new Date(assessment.dueDate);
      const formattedDate = dueDateObj.toLocaleDateString('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      });
      const formattedTime = dueDateObj.toLocaleTimeString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
      });
      dueInfo = ` Hạn chót: ${formattedTime} ngày ${formattedDate}.`;
    }

    const durationInfo = assessment.durationMinutes
      ? ` Thời gian làm bài: ${assessment.durationMinutes} phút.`
      : '';

    const defaultContent = `Giảng viên đã giao bài kiểm tra "${assessment.title}" trong khóa học "${courseTitle}".${durationInfo}${dueInfo} Hãy vào kiểm tra và làm bài đúng hạn!`;
    const finalContent = options?.customMessage?.trim() || defaultContent;

    await this.notificationService.createNotifications(
      studentIdsToNotify.map((studentId) => ({
        userId: studentId,
        title: `Bài kiểm tra mới: ${assessment.title}`.slice(0, 255),
        content: finalContent,
        targetUrl,
      })),
    );

    return {
      success: true,
      notifiedCount: studentIdsToNotify.length,
      message: `Đã gửi thông báo đến ${studentIdsToNotify.length} học sinh thành công.`,
    };
  }

  /**
   * Lấy danh sách câu hỏi thảo luận của học sinh trong các khóa học do Giảng viên phụ trách
   */
  async getLecturerDiscussions(
    userId: string,
    role: string,
    params?: {
      courseId?: string;
      status?: 'ALL' | 'UNANSWERED' | 'ANSWERED';
      search?: string;
    },
  ) {
    const isTeacherOnly = role !== 'ADMIN';

    // 1. Xác định phạm vi khóa học của giảng viên
    const teacherCourses = await this.prisma.course.findMany({
      where: isTeacherOnly ? { teacherId: userId } : {},
      select: { id: true, title: true },
    });

    const teacherCourseIds = teacherCourses.map((c) => c.id);

    if (teacherCourseIds.length === 0) {
      return {
        stats: {
          totalQuestions: 0,
          unansweredCount: 0,
          answeredCount: 0,
          timestampedCount: 0,
        },
        questions: [],
        courses: [],
      };
    }

    // Nếu có chọn lọc cụ thể 1 khóa học
    let filterCourseIds = teacherCourseIds;
    if (params?.courseId && params.courseId !== 'all') {
      if (isTeacherOnly && !teacherCourseIds.includes(params.courseId)) {
        return {
          stats: {
            totalQuestions: 0,
            unansweredCount: 0,
            answeredCount: 0,
            timestampedCount: 0,
          },
          questions: [],
          courses: teacherCourses,
        };
      }
      filterCourseIds = [params.courseId];
    }

    // 2. Lấy tất cả câu hỏi gốc (parentId = null)
    const questions = await this.prisma.comment.findMany({
      where: {
        parentId: null,
        lesson: {
          chapter: {
            courseId: { in: filterCourseIds },
          },
        },
      },
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            avatarUrl: true,
            role: true,
          },
        },
        lesson: {
          select: {
            id: true,
            title: true,
            chapter: {
              select: {
                id: true,
                title: true,
                course: {
                  select: {
                    id: true,
                    title: true,
                  },
                },
              },
            },
          },
        },
        replies: {
          include: {
            user: {
              select: {
                id: true,
                fullName: true,
                avatarUrl: true,
                role: true,
              },
            },
          },
          orderBy: { createdAt: 'asc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    // 3. Tính toán thống kê
    let unansweredCount = 0;
    let answeredCount = 0;
    let timestampedCount = 0;

    const mappedQuestions = questions.map((q) => {
      const hasTeacherReply = q.replies.some((r) => r.user?.role === 'TEACHER' || r.user?.role === 'ADMIN');

      if (hasTeacherReply) {
        answeredCount++;
      } else {
        unansweredCount++;
      }

      if (q.videoTimestamp !== null && q.videoTimestamp !== undefined) {
        timestampedCount++;
      }

      return {
        id: q.id,
        content: q.content,
        videoTimestamp: q.videoTimestamp,
        isPinned: q.isPinned,
        createdAt: q.createdAt.toISOString(),
        updatedAt: q.updatedAt.toISOString(),
        student: q.user,
        course: {
          id: q.lesson.chapter.course.id,
          title: q.lesson.chapter.course.title,
        },
        lesson: {
          id: q.lesson.id,
          title: q.lesson.title,
        },
        chapter: {
          id: q.lesson.chapter.id,
          title: q.lesson.chapter.title,
        },
        repliesCount: q.replies.length,
        hasTeacherReply,
        replies: q.replies.map((r) => ({
          id: r.id,
          content: r.content,
          videoTimestamp: r.videoTimestamp,
          isPinned: r.isPinned,
          createdAt: r.createdAt.toISOString(),
          user: r.user,
        })),
      };
    });

    // 4. Lọc dữ liệu theo tham số truy vấn
    let filtered = mappedQuestions;

    if (params?.status === 'UNANSWERED') {
      filtered = filtered.filter((q) => !q.hasTeacherReply);
    } else if (params?.status === 'ANSWERED') {
      filtered = filtered.filter((q) => q.hasTeacherReply);
    }

    if (params?.search && params.search.trim()) {
      const s = params.search.trim().toLowerCase();
      filtered = filtered.filter(
        (q) =>
          q.content.toLowerCase().includes(s) ||
          q.student.fullName.toLowerCase().includes(s) ||
          q.lesson.title.toLowerCase().includes(s) ||
          q.course.title.toLowerCase().includes(s)
      );
    }

    return {
      stats: {
        totalQuestions: mappedQuestions.length,
        unansweredCount,
        answeredCount,
        timestampedCount,
      },
      questions: filtered,
      courses: teacherCourses,
    };
  }

  /**
   * Bước 5.2: Lưu nhận xét lời phê cho bài nộp của học sinh và gửi thông báo EXAM_GRADED
   */
  async saveSubmissionFeedback(
    userId: string,
    submissionId: string,
    feedback: string,
    role?: string,
  ) {
    const submission = await this.prisma.assessmentSubmission.findUnique({
      where: { id: submissionId },
      include: {
        student: { select: { id: true, fullName: true } },
        assessment: {
          select: {
            id: true,
            title: true,
            courseId: true,
            course: { select: { id: true, title: true, teacherId: true } },
          },
        },
      },
    });

    if (!submission) {
      throw new NotFoundException('Không tìm thấy bài nộp của học sinh.');
    }

    if (role !== 'ADMIN' && submission.assessment.course.teacherId !== userId) {
      throw new ForbiddenException('Bạn không có quyền nhận xét bài nộp này.');
    }

    const trimmedFeedback = (feedback || '').trim();

    const updated = await this.prisma.assessmentSubmission.update({
      where: { id: submissionId },
      data: {
        feedback: trimmedFeedback,
      },
    });

    // Tự động gửi thông báo EXAM_GRADED đến Học sinh
    try {
      const shortFeedback =
        trimmedFeedback.length > 60
          ? `${trimmedFeedback.slice(0, 60)}...`
          : trimmedFeedback;
      const feedbackMsg = shortFeedback ? ` Nhận xét: "${shortFeedback}"` : '';

      await this.notificationService.createNotification({
        userId: submission.studentId,
        title: 'Kết quả bài kiểm tra',
        content: `Giảng viên đã nhận xét bài làm "${submission.assessment.title}" của bạn.${feedbackMsg}`,
        targetUrl: `/courses/${submission.assessment.courseId}/exams/${submission.assessment.id}/results/${submission.id}`,
      });
    } catch {
      // Bỏ qua lỗi gửi notification để không gián đoạn việc lưu nhận xét
    }

    return {
      success: true,
      submissionId: updated.id,
      feedback: updated.feedback,
    };
  }

  /**
   * Chấm điểm thủ công câu tự luận (TEXT) và cập nhật tổng điểm thang 10 + nhận xét
   */
  async gradeSubmission(
    userId: string,
    submissionId: string,
    payload: {
      grades?: Array<{ questionId: string; score: number }>;
      feedback?: string;
    },
    role?: string,
  ) {
    const submission = await this.prisma.assessmentSubmission.findUnique({
      where: { id: submissionId },
      include: {
        assessment: {
          include: {
            course: { select: { id: true, title: true, teacherId: true } },
            questions: { select: { id: true, score: true, type: true } },
          },
        },
        answers: {
          select: { id: true, questionId: true, score: true },
        },
      },
    });

    if (!submission) {
      throw new NotFoundException('Không tìm thấy bài nộp của học sinh.');
    }

    if (role !== 'ADMIN' && submission.assessment.course.teacherId !== userId) {
      throw new ForbiddenException('Bạn không có quyền chấm điểm bài nộp này.');
    }

    const questionWeightMap = new Map(
      submission.assessment.questions.map((q) => [
        q.id,
        q.score > 0 ? q.score : 1,
      ]),
    );
    const totalRawPossibleScore = submission.assessment.questions.reduce(
      (sum, q) => sum + (q.score > 0 ? q.score : 1),
      0,
    );

    const updated = await this.prisma.$transaction(async (tx) => {
      if (Array.isArray(payload.grades)) {
        for (const item of payload.grades) {
          const maxScore = questionWeightMap.get(item?.questionId);
          if (maxScore === undefined) continue;
          const numericScore = Number(item.score);
          if (!Number.isFinite(numericScore)) continue;
          const clampedScore = Math.round(
            Math.min(maxScore, Math.max(0, numericScore)) * 100,
          ) / 100;

          await tx.submissionAnswer.upsert({
            where: {
              submissionId_questionId: {
                submissionId,
                questionId: item.questionId,
              },
            },
            create: {
              submissionId,
              questionId: item.questionId,
              score: clampedScore,
            },
            update: {
              score: clampedScore,
            },
          });
        }
      }

      const refreshedAnswers = await tx.submissionAnswer.findMany({
        where: { submissionId },
        select: { score: true },
      });
      const earnedRaw = refreshedAnswers.reduce(
        (sum, ans) => sum + (ans.score ?? 0),
        0,
      );
      const recalculatedScore10 =
        totalRawPossibleScore > 0
          ? Math.round((earnedRaw / totalRawPossibleScore) * 10 * 10) / 10
          : 0;

      const trimmedFeedback =
        payload.feedback !== undefined ? payload.feedback.trim() : undefined;

      return tx.assessmentSubmission.update({
        where: { id: submissionId },
        data: {
          score: recalculatedScore10,
          ...(trimmedFeedback !== undefined
            ? { feedback: trimmedFeedback }
            : {}),
        },
      });
    });

    try {
      const feedbackSnippet = updated.feedback?.trim()
        ? ` Nhận xét: "${
            updated.feedback.length > 60
              ? `${updated.feedback.slice(0, 60)}...`
              : updated.feedback
          }"`
        : '';
      await this.notificationService.createNotification({
        userId: submission.studentId,
        title: 'Đã chấm điểm bài kiểm tra',
        content: `Giảng viên đã chấm điểm bài làm "${submission.assessment.title}" của bạn: ${updated.score}/10.${feedbackSnippet}`,
        targetUrl: `/courses/${submission.assessment.courseId}/exams/${submission.assessment.id}/results/${submission.id}`,
      });
    } catch {
      // Bỏ qua lỗi gửi thông báo để không gián đoạn việc lưu điểm
    }

    return {
      success: true,
      submissionId: updated.id,
      score: updated.score,
      feedback: updated.feedback || '',
    };
  }

  private readonly DIFFICULTY_LABELS: Record<QuestionDifficultyLevel, string> = {
    RECOGNITION: 'Nhận biết',
    UNDERSTANDING: 'Thông hiểu',
    APPLICATION: 'Vận dụng',
    HIGH_APPLICATION: 'Vận dụng cao',
  };

  private normalizeDifficulty(val?: string): QuestionDifficulty {
    if (
      val === 'RECOGNITION' ||
      val === 'UNDERSTANDING' ||
      val === 'APPLICATION' ||
      val === 'HIGH_APPLICATION'
    ) {
      return val;
    }
    return QuestionDifficulty.UNDERSTANDING;
  }

  private normalizeQuestionType(val?: string): QuestionType {
    if (
      val === 'SINGLE_CHOICE' ||
      val === 'MULTIPLE_CHOICE' ||
      val === 'TRUE_FALSE' ||
      val === 'TEXT'
    ) {
      return val;
    }
    return QuestionType.SINGLE_CHOICE;
  }

  private computeEqualQuestionScores(count: number, totalTarget = 10): number[] {
    if (count <= 0) return [];
    const baseScore = Math.floor((totalTarget / count) * 100) / 100;
    let remainderCents = Math.round((totalTarget - baseScore * count) * 100);
    return Array.from({ length: count }, () => {
      let score = baseScore;
      if (remainderCents > 0) {
        score = Math.round((score + 0.01) * 100) / 100;
        remainderCents -= 1;
      }
      return score;
    });
  }

  private mapQuestionBankItem(
    item: {
      id: string;
      teacherId: string;
      courseId: string | null;
      topic: string;
      difficulty: QuestionDifficulty;
      type: QuestionType;
      content: string;
      imageUrl: string | null;
      solutionText: string | null;
      solutionFileUrl: string | null;
      isShared: boolean;
      usageCount: number;
      createdAt: Date;
      updatedAt: Date;
      teacher: { fullName: string };
      course: { title: string } | null;
      options: Array<{
        id: string;
        content: string;
        imageUrl: string | null;
        isCorrect: boolean;
        sortOrder: number;
      }>;
    },
    currentUserId: string,
    role?: string,
  ): QuestionBankItemDto {
    const diff = item.difficulty as QuestionDifficultyLevel;
    return {
      id: item.id,
      teacherId: item.teacherId,
      teacherName: item.teacher.fullName,
      isOwner: role === 'ADMIN' || item.teacherId === currentUserId,
      courseId: item.courseId,
      courseTitle: item.course?.title ?? null,
      topic: item.topic,
      difficulty: diff,
      difficultyText: this.DIFFICULTY_LABELS[diff] || 'Thông hiểu',
      type: item.type,
      content: item.content,
      imageUrl: item.imageUrl,
      solutionText: item.solutionText,
      solutionFileUrl: item.solutionFileUrl,
      isShared: item.isShared,
      usageCount: item.usageCount,
      options: item.options.map((o) => ({
        id: o.id,
        content: o.content,
        imageUrl: o.imageUrl,
        isCorrect: o.isCorrect,
        sortOrder: o.sortOrder,
      })),
      createdAt: item.createdAt.toISOString(),
      updatedAt: item.updatedAt.toISOString(),
    };
  }

  private async verifyOptionalCourseAccess(
    userId: string,
    courseId?: string | null,
    role?: string,
  ): Promise<string | null> {
    if (!courseId) return null;
    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
      select: { id: true, teacherId: true },
    });
    if (!course) {
      throw new NotFoundException('Không tìm thấy khóa học đã chọn.');
    }
    if (role !== 'ADMIN' && course.teacherId !== userId) {
      throw new ForbiddenException('Bạn không có quyền gắn câu hỏi vào khóa học này.');
    }
    return course.id;
  }

  /**
   * Lấy danh sách câu hỏi trong Ngân hàng câu hỏi dùng chung (kèm thống kê & danh sách chuyên đề)
   */
  async getQuestionBank(
    userId: string,
    role?: string,
    filters?: {
      courseId?: string;
      topic?: string;
      difficulty?: string;
      type?: string;
      search?: string;
      scope?: 'ALL' | 'MINE' | 'SHARED';
    },
  ): Promise<QuestionBankResponse> {
    const scope = filters?.scope || 'ALL';
    const visibilityClause: Prisma.QuestionBankItemWhereInput =
      role === 'ADMIN'
        ? {}
        : scope === 'MINE'
          ? { teacherId: userId }
          : scope === 'SHARED'
            ? { isShared: true }
            : { OR: [{ teacherId: userId }, { isShared: true }] };

    const where: Prisma.QuestionBankItemWhereInput = {
      ...visibilityClause,
      ...(filters?.courseId && filters.courseId !== 'ALL'
        ? filters.courseId === 'GENERAL'
          ? { courseId: null }
          : { courseId: filters.courseId }
        : {}),
      ...(filters?.topic && filters.topic !== 'ALL'
        ? { topic: { equals: filters.topic.trim(), mode: 'insensitive' } }
        : {}),
      ...(filters?.difficulty && filters.difficulty !== 'ALL'
        ? { difficulty: this.normalizeDifficulty(filters.difficulty) }
        : {}),
      ...(filters?.type && filters.type !== 'ALL'
        ? { type: this.normalizeQuestionType(filters.type) }
        : {}),
      ...(filters?.search?.trim()
        ? {
            OR: [
              { content: { contains: filters.search.trim(), mode: 'insensitive' } },
              { topic: { contains: filters.search.trim(), mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, topicRows] = await Promise.all([
      this.prisma.questionBankItem.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }],
        include: {
          teacher: { select: { fullName: true } },
          course: { select: { title: true } },
          options: { orderBy: { sortOrder: 'asc' } },
        },
      }),
      this.prisma.questionBankItem.findMany({
        where: visibilityClause,
        select: { topic: true },
        distinct: ['topic'],
        orderBy: { topic: 'asc' },
      }),
    ]);

    const byDifficulty: Record<QuestionDifficultyLevel, number> = {
      RECOGNITION: 0,
      UNDERSTANDING: 0,
      APPLICATION: 0,
      HIGH_APPLICATION: 0,
    };
    let myCount = 0;
    let sharedCount = 0;

    const mappedItems = items.map((item) => {
      const diff = item.difficulty as QuestionDifficultyLevel;
      byDifficulty[diff] = (byDifficulty[diff] || 0) + 1;
      if (item.teacherId === userId) myCount += 1;
      if (item.isShared) sharedCount += 1;
      return this.mapQuestionBankItem(item, userId, role);
    });

    return {
      stats: {
        total: mappedItems.length,
        myCount,
        sharedCount,
        byDifficulty,
      },
      topics: topicRows.map((r) => r.topic).filter(Boolean),
      items: mappedItems,
    };
  }

  async createQuestionBankItem(
    userId: string,
    role: string | undefined,
    payload: UpsertQuestionBankPayload,
  ): Promise<QuestionBankItemDto> {
    const content = (payload.content || '').trim();
    const topic = (payload.topic || '').trim();
    if (!topic) {
      throw new BadRequestException('Vui lòng nhập tên chuyên đề / chương cho câu hỏi.');
    }
    if (!content) {
      throw new BadRequestException('Nội dung câu hỏi không được để trống.');
    }

    const courseId = await this.verifyOptionalCourseAccess(userId, payload.courseId, role);
    const type = this.normalizeQuestionType(payload.type);
    const difficulty = this.normalizeDifficulty(payload.difficulty);
    const options = Array.isArray(payload.options) ? payload.options : [];

    const created = await this.prisma.questionBankItem.create({
      data: {
        teacherId: userId,
        courseId,
        topic,
        difficulty,
        type,
        content,
        imageUrl: payload.imageUrl?.trim() || null,
        solutionText: payload.solutionText?.trim() || null,
        solutionFileUrl: payload.solutionFileUrl?.trim() || null,
        isShared: payload.isShared !== false,
        options:
          type !== QuestionType.TEXT && options.length > 0
            ? {
                create: options.map((opt, idx) => ({
                  content: opt.content || '',
                  imageUrl: opt.imageUrl?.trim() || null,
                  isCorrect: Boolean(opt.isCorrect),
                  sortOrder: opt.sortOrder ?? idx + 1,
                })),
              }
            : undefined,
      },
      include: {
        teacher: { select: { fullName: true } },
        course: { select: { title: true } },
        options: { orderBy: { sortOrder: 'asc' } },
      },
    });

    return this.mapQuestionBankItem(created, userId, role);
  }

  async updateQuestionBankItem(
    userId: string,
    role: string | undefined,
    itemId: string,
    payload: Partial<UpsertQuestionBankPayload>,
  ): Promise<QuestionBankItemDto> {
    const existing = await this.prisma.questionBankItem.findUnique({
      where: { id: itemId },
    });
    if (!existing) {
      throw new NotFoundException('Không tìm thấy câu hỏi trong ngân hàng.');
    }
    if (role !== 'ADMIN' && existing.teacherId !== userId) {
      throw new ForbiddenException('Chỉ giảng viên tạo câu hỏi mới có quyền chỉnh sửa.');
    }

    const nextCourseId =
      payload.courseId !== undefined
        ? await this.verifyOptionalCourseAccess(userId, payload.courseId, role)
        : existing.courseId;

    const nextType =
      payload.type !== undefined
        ? this.normalizeQuestionType(payload.type)
        : existing.type;

    const updated = await this.prisma.$transaction(async (tx) => {
      if (payload.options !== undefined) {
        await tx.questionBankOption.deleteMany({
          where: { questionId: itemId },
        });
      }

      return tx.questionBankItem.update({
        where: { id: itemId },
        data: {
          courseId: nextCourseId,
          ...(payload.topic !== undefined
            ? { topic: payload.topic.trim() || existing.topic }
            : {}),
          ...(payload.difficulty !== undefined
            ? { difficulty: this.normalizeDifficulty(payload.difficulty) }
            : {}),
          type: nextType,
          ...(payload.content !== undefined
            ? { content: payload.content.trim() || existing.content }
            : {}),
          ...(payload.imageUrl !== undefined
            ? { imageUrl: payload.imageUrl?.trim() || null }
            : {}),
          ...(payload.solutionText !== undefined
            ? { solutionText: payload.solutionText?.trim() || null }
            : {}),
          ...(payload.solutionFileUrl !== undefined
            ? { solutionFileUrl: payload.solutionFileUrl?.trim() || null }
            : {}),
          ...(payload.isShared !== undefined
            ? { isShared: Boolean(payload.isShared) }
            : {}),
          ...(payload.options !== undefined && nextType !== QuestionType.TEXT
            ? {
                options: {
                  create: payload.options.map((opt, idx) => ({
                    content: opt.content || '',
                    imageUrl: opt.imageUrl?.trim() || null,
                    isCorrect: Boolean(opt.isCorrect),
                    sortOrder: opt.sortOrder ?? idx + 1,
                  })),
                },
              }
            : {}),
        },
        include: {
          teacher: { select: { fullName: true } },
          course: { select: { title: true } },
          options: { orderBy: { sortOrder: 'asc' } },
        },
      });
    });

    return this.mapQuestionBankItem(updated, userId, role);
  }

  async deleteQuestionBankItem(
    userId: string,
    role: string | undefined,
    itemId: string,
  ): Promise<{ success: boolean }> {
    const existing = await this.prisma.questionBankItem.findUnique({
      where: { id: itemId },
      select: { id: true, teacherId: true },
    });
    if (!existing) {
      throw new NotFoundException('Không tìm thấy câu hỏi trong ngân hàng.');
    }
    if (role !== 'ADMIN' && existing.teacherId !== userId) {
      throw new ForbiddenException('Chỉ giảng viên tạo câu hỏi mới có quyền xóa.');
    }

    await this.prisma.questionBankItem.delete({ where: { id: itemId } });
    return { success: true };
  }

  /**
   * Lưu các câu hỏi từ một bài kiểm tra hiện có vào Ngân hàng câu hỏi dùng chung
   */
  async importAssessmentQuestionsToBank(
    userId: string,
    role: string | undefined,
    payload: {
      assessmentId: string;
      topic: string;
      difficulty?: QuestionDifficultyLevel;
      isShared?: boolean;
      questionIds?: string[];
    },
  ): Promise<{ importedCount: number }> {
    const topic = (payload.topic || '').trim();
    if (!topic) {
      throw new BadRequestException('Vui lòng nhập chuyên đề khi lưu vào ngân hàng.');
    }

    const assessment = await this.prisma.assessment.findUnique({
      where: { id: payload.assessmentId },
      include: {
        course: { select: { id: true, teacherId: true } },
        questions: {
          orderBy: { sortOrder: 'asc' },
          include: { options: { orderBy: { sortOrder: 'asc' } } },
        },
      },
    });
    if (!assessment) {
      throw new NotFoundException('Không tìm thấy bài tập/đề thi nguồn.');
    }
    if (role !== 'ADMIN' && assessment.course.teacherId !== userId) {
      throw new ForbiddenException('Bạn không có quyền truy cập bài tập này.');
    }

    const selectedSet = payload.questionIds?.length
      ? new Set(payload.questionIds)
      : null;
    const targetQuestions = assessment.questions.filter(
      (q) => (!selectedSet || selectedSet.has(q.id)) && q.content.trim().length > 0,
    );

    if (targetQuestions.length === 0) {
      throw new BadRequestException('Không có câu hỏi hợp lệ nào để lưu vào ngân hàng.');
    }

    const difficulty = this.normalizeDifficulty(payload.difficulty);
    const isShared = payload.isShared !== false;

    await this.prisma.$transaction((tx) =>
      Promise.all(
        targetQuestions.map((q) =>
          tx.questionBankItem.create({
            data: {
              teacherId: userId,
              courseId: assessment.courseId,
              topic,
              difficulty,
              type: q.type,
              content: q.content,
              imageUrl: q.imageUrl,
              solutionText: q.solutionText,
              solutionFileUrl: q.solutionFileUrl,
              isShared,
              options:
                q.type !== QuestionType.TEXT && q.options.length > 0
                  ? {
                      create: q.options.map((opt, idx) => ({
                        content: opt.content,
                        imageUrl: opt.imageUrl,
                        isCorrect: opt.isCorrect,
                        sortOrder: idx + 1,
                      })),
                    }
                  : undefined,
            },
          }),
        ),
      ),
    );

    return { importedCount: targetQuestions.length };
  }

  private pickRandomItems<T>(items: T[], count: number): T[] {
    const pool = [...items];
    for (let i = pool.length - 1; i > 0; i -= 1) {
      const j = randomInt(0, i + 1);
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.slice(0, Math.max(0, count));
  }

  /**
   * Bốc nhanh câu hỏi (chọn tay, lấy ngẫu nhiên hoặc sinh theo Ma trận độ khó) vào bài kiểm tra
   */
  async pickQuestionsFromBankToAssessment(
    userId: string,
    role: string | undefined,
    assessmentId: string,
    payload: {
      questionBankIds?: string[];
      courseId?: string;
      topic?: string;
      difficulty?: string;
      type?: string;
      count?: number;
      matrix?: Partial<Record<QuestionDifficultyLevel, number>>;
      mode?: 'append' | 'replace';
    },
  ): Promise<{
    addedCount: number;
    breakdown: Record<QuestionDifficultyLevel, number>;
    shortages: Array<{
      difficulty: QuestionDifficultyLevel;
      requested: number;
      picked: number;
    }>;
    assessment: LecturerAssessmentItem;
  }> {
    const assessment = await this.prisma.assessment.findUnique({
      where: { id: assessmentId },
      include: {
        course: { select: { id: true, teacherId: true } },
        questions: { select: { id: true, sortOrder: true } },
        _count: { select: { submissions: true } },
      },
    });
    if (!assessment) {
      throw new NotFoundException('Không tìm thấy bài tập hoặc bài kiểm tra.');
    }
    if (role !== 'ADMIN' && assessment.course.teacherId !== userId) {
      throw new ForbiddenException('Bạn không có quyền chỉnh sửa bài tập này.');
    }

    const mode = payload.mode === 'replace' ? 'replace' : 'append';
    const hasSubmissions = assessment._count.submissions > 0;
    if (mode === 'replace' && hasSubmissions) {
      throw new BadRequestException(
        'Bài kiểm tra đã có học sinh nộp bài nên không thể thay thế toàn bộ câu hỏi. Vui lòng chọn chế độ thêm nối tiếp.',
      );
    }

    const visibilityClause: Prisma.QuestionBankItemWhereInput =
      role === 'ADMIN' ? {} : { OR: [{ teacherId: userId }, { isShared: true }] };

    const matrixLevels: QuestionDifficultyLevel[] = [
      'RECOGNITION',
      'UNDERSTANDING',
      'APPLICATION',
      'HIGH_APPLICATION',
    ];
    const requestedMatrixCounts = matrixLevels.map((lvl) => ({
      level: lvl,
      count: Math.max(0, Math.min(50, Math.floor(Number(payload.matrix?.[lvl]) || 0))),
    }));
    const hasMatrixRequest = requestedMatrixCounts.some((m) => m.count > 0);

    let chosenItems: Array<{
      id: string;
      difficulty: QuestionDifficulty;
      type: QuestionType;
      content: string;
      imageUrl: string | null;
      solutionText: string | null;
      solutionFileUrl: string | null;
      options: Array<{
        content: string;
        imageUrl: string | null;
        isCorrect: boolean;
      }>;
    }> = [];
    const shortages: Array<{
      difficulty: QuestionDifficultyLevel;
      requested: number;
      picked: number;
    }> = [];

    if (Array.isArray(payload.questionBankIds) && payload.questionBankIds.length > 0) {
      const bankRows = await this.prisma.questionBankItem.findMany({
        where: {
          AND: [visibilityClause, { id: { in: payload.questionBankIds } }],
        },
        include: { options: { orderBy: { sortOrder: 'asc' } } },
      });
      const rowMap = new Map(bankRows.map((item) => [item.id, item]));
      chosenItems = payload.questionBankIds
        .map((id) => rowMap.get(id))
        .filter((item): item is NonNullable<typeof item> => Boolean(item));
    } else {
      const baseWhere: Prisma.QuestionBankItemWhereInput = {
        AND: [
          visibilityClause,
          ...(payload.courseId && payload.courseId !== 'ALL'
            ? [
                payload.courseId === 'GENERAL'
                  ? { courseId: null }
                  : { courseId: payload.courseId },
              ]
            : []),
          ...(payload.topic && payload.topic !== 'ALL'
            ? [{ topic: { equals: payload.topic.trim(), mode: 'insensitive' as const } }]
            : []),
          ...(!hasMatrixRequest && payload.difficulty && payload.difficulty !== 'ALL'
            ? [{ difficulty: this.normalizeDifficulty(payload.difficulty) }]
            : []),
          ...(payload.type && payload.type !== 'ALL'
            ? [{ type: this.normalizeQuestionType(payload.type) }]
            : []),
        ],
      };

      const candidates = await this.prisma.questionBankItem.findMany({
        where: baseWhere,
        include: { options: { orderBy: { sortOrder: 'asc' } } },
      });

      if (hasMatrixRequest) {
        const buckets: Record<QuestionDifficultyLevel, typeof candidates> = {
          RECOGNITION: [],
          UNDERSTANDING: [],
          APPLICATION: [],
          HIGH_APPLICATION: [],
        };
        for (const item of candidates) {
          const lvl = item.difficulty as QuestionDifficultyLevel;
          if (buckets[lvl]) buckets[lvl].push(item);
        }

        for (const req of requestedMatrixCounts) {
          if (req.count <= 0) continue;
          const picked = this.pickRandomItems(buckets[req.level], req.count);
          chosenItems.push(...picked);
          if (picked.length < req.count) {
            shortages.push({
              difficulty: req.level,
              requested: req.count,
              picked: picked.length,
            });
          }
        }
      } else {
        const count = Math.max(1, Math.min(50, Math.floor(Number(payload.count) || 5)));
        chosenItems = this.pickRandomItems(candidates, count);
      }
    }

    if (chosenItems.length === 0) {
      throw new BadRequestException(
        'Không tìm thấy câu hỏi phù hợp trong ngân hàng để bốc vào đề.',
      );
    }

    const breakdown: Record<QuestionDifficultyLevel, number> = {
      RECOGNITION: 0,
      UNDERSTANDING: 0,
      APPLICATION: 0,
      HIGH_APPLICATION: 0,
    };
    for (const item of chosenItems) {
      const lvl = item.difficulty as QuestionDifficultyLevel;
      if (breakdown[lvl] !== undefined) breakdown[lvl] += 1;
    }

    await this.prisma.$transaction(async (tx) => {
      let startSortOrder = 1;
      if (mode === 'replace') {
        await tx.question.deleteMany({ where: { assessmentId } });
      } else {
        const maxOrder = assessment.questions.reduce(
          (max, q) => Math.max(max, q.sortOrder),
          0,
        );
        startSortOrder = maxOrder + 1;
      }

      await Promise.all(
        chosenItems.map((bankItem, idx) =>
          tx.question.create({
            data: {
              assessmentId,
              content: bankItem.content,
              imageUrl: bankItem.imageUrl,
              type: bankItem.type,
              score: 1,
              sortOrder: startSortOrder + idx,
              solutionText: bankItem.solutionText,
              solutionFileUrl: bankItem.solutionFileUrl,
              options:
                bankItem.type !== QuestionType.TEXT && bankItem.options.length > 0
                  ? {
                      create: bankItem.options.map((opt, optIdx) => ({
                        content: opt.content,
                        imageUrl: opt.imageUrl,
                        isCorrect: opt.isCorrect,
                        sortOrder: optIdx + 1,
                      })),
                    }
                  : undefined,
            },
          }),
        ),
      );

      if (!hasSubmissions) {
        const allQuestions = await tx.question.findMany({
          where: { assessmentId },
          orderBy: { sortOrder: 'asc' },
          select: { id: true },
        });
        const rebalanced = this.computeEqualQuestionScores(allQuestions.length, 10);
        await Promise.all(
          allQuestions.map((q, idx) =>
            tx.question.update({
              where: { id: q.id },
              data: { score: rebalanced[idx] ?? 1 },
            }),
          ),
        );
      }

      await tx.questionBankItem.updateMany({
        where: { id: { in: chosenItems.map((item) => item.id) } },
        data: { usageCount: { increment: 1 } },
      });
    });

    const refreshed = await this.getAssessmentById(userId, assessmentId, role);
    return {
      addedCount: chosenItems.length,
      breakdown,
      shortages,
      assessment: refreshed,
    };
  }

  /**
   * Xuất bảng điểm & tiến độ tổng hợp cả lớp theo khóa học (tùy chọn lọc theo tháng YYYY-MM)
   */
  async getCourseGradebookExport(
    userId: string,
    role: string | undefined,
    courseId: string,
    month?: string,
  ): Promise<CourseGradebookExportResponse> {
    let monthStart: Date | null = null;
    let monthEnd: Date | null = null;
    let normalizedMonth: string | null = null;
    if (month && /^\d{4}-\d{2}$/.test(month.trim())) {
      normalizedMonth = month.trim();
      const [yearStr, monthStr] = normalizedMonth.split('-');
      const yearNum = Number(yearStr);
      const monthIdx = Number(monthStr) - 1;
      monthStart = new Date(Date.UTC(yearNum, monthIdx, 1, 0, 0, 0));
      monthEnd = new Date(Date.UTC(yearNum, monthIdx + 1, 1, 0, 0, 0));
    }

    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
      include: {
        chapters: {
          include: {
            lessons: { select: { id: true } },
          },
        },
        enrollments: {
          orderBy: { enrolledAt: 'desc' },
          include: {
            student: {
              select: {
                id: true,
                fullName: true,
                email: true,
                phoneNumber: true,
              },
            },
          },
        },
        assessments: {
          orderBy: { createdAt: 'asc' },
          include: {
            questions: { select: { score: true } },
            submissions: {
              where: {
                submittedAt:
                  monthStart && monthEnd
                    ? { gte: monthStart, lt: monthEnd }
                    : { not: null },
              },
              select: {
                studentId: true,
                score: true,
                submittedAt: true,
              },
            },
          },
        },
      },
    });

    if (!course) {
      throw new NotFoundException('Không tìm thấy khóa học.');
    }
    if (role !== 'ADMIN' && course.teacherId !== userId) {
      throw new ForbiddenException('Bạn không có quyền xuất bảng điểm của khóa học này.');
    }

    const lessonIds = course.chapters.flatMap((c) => c.lessons.map((l) => l.id));
    const totalLessons = lessonIds.length;
    const studentIds = course.enrollments.map((e) => e.studentId);

    const completedProgressRows =
      lessonIds.length > 0 && studentIds.length > 0
        ? await this.prisma.lessonProgress.findMany({
            where: {
              studentId: { in: studentIds },
              lessonId: { in: lessonIds },
              isCompleted: true,
            },
            select: { studentId: true },
          })
        : [];

    const completedMap = new Map<string, number>();
    for (const row of completedProgressRows) {
      completedMap.set(row.studentId, (completedMap.get(row.studentId) || 0) + 1);
    }

    const filteredAssessments = course.assessments.filter((a) => {
      if (!monthStart || !monthEnd) return true;
      const inDueMonth =
        a.dueDate && a.dueDate >= monthStart && a.dueDate < monthEnd;
      const inCreatedMonth =
        a.createdAt >= monthStart && a.createdAt < monthEnd;
      return Boolean(inDueMonth || inCreatedMonth || a.submissions.length > 0);
    });

    // O(submissions) pre-index best submission per (studentId, assessmentId)
    const bestSubmissionMap = new Map<
      string,
      { score: number | null; submittedAt: string | null; rawScore: number }
    >();
    for (const a of filteredAssessments) {
      for (const sub of a.submissions) {
        if (!sub.submittedAt) continue;
        const key = `${sub.studentId}:${a.id}`;
        const rawScore = sub.score ?? 0;
        const existing = bestSubmissionMap.get(key);
        if (!existing || rawScore > existing.rawScore) {
          bestSubmissionMap.set(key, {
            score: sub.score !== null ? Math.round(sub.score * 10) / 10 : null,
            submittedAt: sub.submittedAt.toISOString(),
            rawScore,
          });
        }
      }
    }

    const assessmentSummaries = filteredAssessments.map((a) => {
      const totalScore = a.questions.reduce((sum, q) => sum + (q.score || 1), 0);
      return {
        id: a.id,
        title: a.title,
        type: a.type,
        dueDate: a.dueDate ? a.dueDate.toISOString() : null,
        totalScore: Math.round(totalScore * 10) / 10,
      };
    });

    const students = course.enrollments.map((enr) => {
      const completedLessons = completedMap.get(enr.studentId) || 0;
      const progressPercent =
        totalLessons > 0
          ? Math.min(100, Math.round((completedLessons / totalLessons) * 100))
          : enr.progressPercent;

      const scores: Record<string, { score: number | null; submittedAt: string | null }> = {};
      const validScores: number[] = [];
      let submittedCount = 0;

      for (const a of filteredAssessments) {
        const best = bestSubmissionMap.get(`${enr.studentId}:${a.id}`);
        if (best) {
          submittedCount += 1;
          if (best.score !== null) {
            validScores.push(best.score);
          }
          scores[a.id] = {
            score: best.score,
            submittedAt: best.submittedAt,
          };
        } else {
          scores[a.id] = { score: null, submittedAt: null };
        }
      }

      const averageScore =
        validScores.length > 0
          ? Math.round(
              (validScores.reduce((acc, s) => acc + s, 0) / validScores.length) * 10,
            ) / 10
          : null;

      let learningStatusText = 'Chưa bắt đầu';
      if (progressPercent >= 100) {
        learningStatusText = 'Đã hoàn thành';
      } else if (progressPercent >= 35 || submittedCount > 0) {
        learningStatusText = 'Đang học tốt';
      } else if (
        Date.now() - enr.enrolledAt.getTime() >
        7 * 24 * 60 * 60 * 1000
      ) {
        learningStatusText = 'Cần nhắc nhở';
      }

      return {
        id: enr.student.id,
        fullName: enr.student.fullName,
        email: enr.student.email,
        phoneNumber: enr.student.phoneNumber,
        enrolledAtText: this.formatDate(enr.enrolledAt),
        progressPercent,
        completedLessons,
        totalLessons,
        submittedCount,
        averageScore,
        learningStatusText,
        teacherNote: formatTeacherEvaluationsPlainText(enr.teacherNote),
        scores,
      };
    });

    return {
      course: {
        id: course.id,
        title: course.title,
      },
      month: normalizedMonth,
      assessments: assessmentSummaries,
      students,
    };
  }

  /**
   * Tổng hợp đánh giá khóa học & phản hồi mức độ hiểu bài sau mỗi bài giảng cho Giảng viên
   */
  async getLecturerFeedbackAnalytics(
    userId: string,
    role?: string,
    filters?: {
      courseId?: string;
      understanding?: 'ALL' | 'EASY' | 'NEED_EXPLANATION';
    },
  ): Promise<LecturerFeedbackAnalyticsResponse> {
    const courseWhere: Prisma.CourseWhereInput = {
      ...(role === 'ADMIN' ? {} : { teacherId: userId }),
      ...(filters?.courseId && filters.courseId !== 'ALL'
        ? { id: filters.courseId }
        : {}),
    };

    const courses = await this.prisma.course.findMany({
      where: courseWhere,
      select: { id: true, title: true },
    });
    const courseIds = courses.map((c) => c.id);

    if (courseIds.length === 0) {
      return {
        stats: {
          totalFeedbacks: 0,
          easyCount: 0,
          needExplanationCount: 0,
          easyPercent: 0,
          totalCourseReviews: 0,
          averageCourseRating: null,
        },
        lessonBreakdown: [],
        recentFeedbacks: [],
        courseReviews: [],
      };
    }

    const understandingFilter =
      filters?.understanding === 'NEED_EXPLANATION'
        ? LessonUnderstanding.NEED_EXPLANATION
        : filters?.understanding === 'EASY'
          ? LessonUnderstanding.EASY
          : undefined;

    const feedbackBaseWhere: Prisma.LessonFeedbackWhereInput = {
      lesson: {
        chapter: {
          courseId: { in: courseIds },
        },
      },
      ...(understandingFilter ? { understanding: understandingFilter } : {}),
    };

    const [groupedFeedbacks, recentFeedbacks, reviewAgg, courseReviews] =
      await Promise.all([
        this.prisma.lessonFeedback.groupBy({
          by: ['lessonId', 'understanding'],
          where: feedbackBaseWhere,
          _count: { _all: true },
        }),
        this.prisma.lessonFeedback.findMany({
          where: feedbackBaseWhere,
          orderBy: { updatedAt: 'desc' },
          take: 60,
          include: {
            student: {
              select: { id: true, fullName: true, email: true, avatarUrl: true },
            },
            lesson: {
              select: {
                id: true,
                title: true,
                chapter: {
                  select: {
                    title: true,
                    course: { select: { id: true, title: true } },
                  },
                },
              },
            },
          },
        }),
        this.prisma.courseReview.aggregate({
          where: { courseId: { in: courseIds } },
          _avg: { rating: true },
          _count: { _all: true },
        }),
        this.prisma.courseReview.findMany({
          where: { courseId: { in: courseIds } },
          orderBy: { updatedAt: 'desc' },
          take: 60,
          include: {
            course: { select: { id: true, title: true } },
            student: {
              select: { id: true, fullName: true, avatarUrl: true },
            },
          },
        }),
      ]);

    const referencedLessonIds = Array.from(
      new Set(groupedFeedbacks.map((g) => g.lessonId)),
    );
    const lessonMetaRows =
      referencedLessonIds.length > 0
        ? await this.prisma.lesson.findMany({
            where: { id: { in: referencedLessonIds } },
            select: {
              id: true,
              title: true,
              chapter: {
                select: {
                  title: true,
                  course: { select: { id: true, title: true } },
                },
              },
            },
          })
        : [];
    const lessonMetaMap = new Map(lessonMetaRows.map((l) => [l.id, l]));

    let easyCount = 0;
    let needExplanationCount = 0;
    const lessonMap = new Map<
      string,
      {
        lessonId: string;
        lessonTitle: string;
        chapterTitle: string;
        courseId: string;
        courseTitle: string;
        easyCount: number;
        needExplanationCount: number;
      }
    >();

    for (const row of groupedFeedbacks) {
      const count = row._count._all;
      if (row.understanding === LessonUnderstanding.EASY) {
        easyCount += count;
      } else {
        needExplanationCount += count;
      }

      const meta = lessonMetaMap.get(row.lessonId);
      if (!meta) continue;
      let bucket = lessonMap.get(row.lessonId);
      if (!bucket) {
        bucket = {
          lessonId: meta.id,
          lessonTitle: meta.title,
          chapterTitle: meta.chapter.title,
          courseId: meta.chapter.course.id,
          courseTitle: meta.chapter.course.title,
          easyCount: 0,
          needExplanationCount: 0,
        };
        lessonMap.set(row.lessonId, bucket);
      }
      if (row.understanding === LessonUnderstanding.EASY) {
        bucket.easyCount += count;
      } else {
        bucket.needExplanationCount += count;
      }
    }

    const totalFeedbacks = easyCount + needExplanationCount;
    const easyPercent =
      totalFeedbacks > 0 ? Math.round((easyCount / totalFeedbacks) * 100) : 0;

    const lessonBreakdown = Array.from(lessonMap.values())
      .map((item) => {
        const totalCount = item.easyCount + item.needExplanationCount;
        const needRate =
          totalCount > 0 ? Math.round((item.needExplanationCount / totalCount) * 100) : 0;
        return {
          ...item,
          totalCount,
          needRate,
        };
      })
      .sort(
        (a, b) =>
          b.needExplanationCount - a.needExplanationCount ||
          b.needRate - a.needRate ||
          b.totalCount - a.totalCount,
      );

    const totalCourseReviews = reviewAgg._count._all;
    const averageCourseRating =
      totalCourseReviews > 0 && reviewAgg._avg.rating !== null
        ? Math.round(reviewAgg._avg.rating * 10) / 10
        : null;

    return {
      stats: {
        totalFeedbacks,
        easyCount,
        needExplanationCount,
        easyPercent,
        totalCourseReviews,
        averageCourseRating,
      },
      lessonBreakdown,
      recentFeedbacks: recentFeedbacks.map((fb) => ({
        id: fb.id,
        lessonId: fb.lesson.id,
        lessonTitle: fb.lesson.title,
        courseId: fb.lesson.chapter.course.id,
        courseTitle: fb.lesson.chapter.course.title,
        studentId: fb.student.id,
        studentName: fb.student.fullName,
        studentEmail: fb.student.email,
        studentAvatarUrl: fb.student.avatarUrl,
        understanding: fb.understanding,
        comment: fb.comment,
        updatedAt: fb.updatedAt.toISOString(),
      })),
      courseReviews: courseReviews.map((rev) => ({
        id: rev.id,
        courseId: rev.course.id,
        courseTitle: rev.course.title,
        studentId: rev.student.id,
        studentName: rev.student.fullName,
        studentAvatarUrl: rev.student.avatarUrl,
        rating: rev.rating,
        comment: rev.comment,
        updatedAt: rev.updatedAt.toISOString(),
      })),
    };
  }

  private async verifyLecturerLessonAccess(
    userId: string,
    role: string | undefined,
    lessonId: string,
  ) {
    const lesson = await this.prisma.lesson.findUnique({
      where: { id: lessonId },
      select: {
        id: true,
        title: true,
        content: true,
        chapter: {
          select: {
            title: true,
            course: { select: { id: true, title: true, teacherId: true } },
          },
        },
      },
    });
    if (!lesson) {
      throw new NotFoundException('Không tìm thấy bài học yêu cầu.');
    }
    if (role !== 'ADMIN' && lesson.chapter.course.teacherId !== userId) {
      throw new ForbiddenException('Bạn không có quyền quản lý thẻ ghi nhớ của bài học này.');
    }
    return lesson;
  }

  private mapLessonFlashcardDto(f: {
    id: string;
    lessonId: string;
    frontText: string;
    backText: string;
    hint: string | null;
    imageUrl: string | null;
    sortOrder: number;
    createdAt: Date;
    updatedAt: Date;
  }): LessonFlashcardDto {
    return {
      id: f.id,
      lessonId: f.lessonId,
      frontText: f.frontText,
      backText: f.backText,
      hint: f.hint,
      imageUrl: f.imageUrl,
      sortOrder: f.sortOrder,
      createdAt: f.createdAt.toISOString(),
      updatedAt: f.updatedAt.toISOString(),
    };
  }

  async getLessonFlashcards(
    userId: string,
    role: string | undefined,
    lessonId: string,
  ): Promise<{ lessonTitle: string; courseTitle: string; flashcards: LessonFlashcardDto[] }> {
    const lesson = await this.verifyLecturerLessonAccess(userId, role, lessonId);
    const rows = await this.prisma.lessonFlashcard.findMany({
      where: { lessonId },
      orderBy: { sortOrder: 'asc' },
    });
    return {
      lessonTitle: lesson.title,
      courseTitle: lesson.chapter.course.title,
      flashcards: rows.map((f) => this.mapLessonFlashcardDto(f)),
    };
  }

  async saveLessonFlashcards(
    userId: string,
    role: string | undefined,
    lessonId: string,
    items: LessonFlashcardInput[],
  ): Promise<{ lessonTitle: string; courseTitle: string; flashcards: LessonFlashcardDto[] }> {
    const lesson = await this.verifyLecturerLessonAccess(userId, role, lessonId);
    const sanitized = (Array.isArray(items) ? items : [])
      .map((item) => ({
        frontText: (item.frontText || '').trim(),
        backText: (item.backText || '').trim(),
        hint: item.hint?.trim() || null,
        imageUrl: item.imageUrl?.trim() || null,
      }))
      .filter((item) => item.frontText.length > 0 && item.backText.length > 0)
      .slice(0, 60);

    const savedRows = await this.prisma.$transaction(async (tx) => {
      await tx.lessonFlashcard.deleteMany({ where: { lessonId } });
      if (sanitized.length === 0) return [];
      await tx.lessonFlashcard.createMany({
        data: sanitized.map((item, idx) => ({
          lessonId,
          frontText: item.frontText,
          backText: item.backText,
          hint: item.hint,
          imageUrl: item.imageUrl,
          sortOrder: idx + 1,
        })),
      });
      return tx.lessonFlashcard.findMany({
        where: { lessonId },
        orderBy: { sortOrder: 'asc' },
      });
    });

    return {
      lessonTitle: lesson.title,
      courseTitle: lesson.chapter.course.title,
      flashcards: savedRows.map((f) => this.mapLessonFlashcardDto(f)),
    };
  }

  async autoGenerateLessonFlashcards(
    userId: string,
    role: string | undefined,
    lessonId: string,
  ): Promise<{ suggestions: LessonFlashcardInput[]; usedAi: boolean }> {
    const lesson = await this.verifyLecturerLessonAccess(userId, role, lessonId);
    const plainContent = (lesson.content || '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 2400);

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (apiKey) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      try {
        const model = process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';
        const prompt = `Hãy tạo 5 đến 8 thẻ ghi nhớ nhanh (Flashcards) cho bài học "${lesson.title}" thuộc khóa học "${lesson.chapter.course.title}".
Nội dung bài học:
${plainContent || `Bài học thuộc chuyên đề "${lesson.chapter.title}".`}

Trả về DUY NHẤT một JSON array gồm các object có dạng:
[{"frontText": "Câu hỏi ngắn / khái niệm / công thức", "backText": "Đáp án / hiện tượng / nội dung ngắn gọn", "hint": "Gợi ý 1 dòng (tùy chọn)"}]
Không bọc markdown \`\`\`json hay văn bản thừa.`;

        const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${apiKey}`;
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.35, maxOutputTokens: 1500 },
          }),
          signal: controller.signal,
        });
        if (res.ok) {
          const data = (await res.json()) as {
            candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
          };
          const raw = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';
          const jsonMatch = raw.match(/\[[\s\S]*\]/);
          if (jsonMatch) {
            const parsed = JSON.parse(jsonMatch[0]) as Array<{
              frontText?: string;
              backText?: string;
              hint?: string;
            }>;
            const valid = parsed
              .filter((c) => c.frontText?.trim() && c.backText?.trim())
              .slice(0, 12)
              .map((c) => ({
                frontText: c.frontText!.trim(),
                backText: c.backText!.trim(),
                hint: c.hint?.trim() || null,
              }));
            if (valid.length > 0) {
              return { suggestions: valid, usedAi: true };
            }
          }
        }
      } catch {
        // fallback cleanly below
      } finally {
        clearTimeout(timeout);
      }
    }

    const assessments = await this.prisma.assessment.findMany({
      where: { lessonId },
      select: {
        title: true,
        questions: {
          select: {
            content: true,
            solutionText: true,
            options: {
              orderBy: { sortOrder: 'asc' },
              select: { content: true, isCorrect: true },
            },
          },
          take: 12,
        },
      },
      take: 2,
    });

    const fallback: LessonFlashcardInput[] = [];
    for (const assessment of assessments) {
      for (const q of assessment.questions) {
        if (fallback.length >= 8) break;
        const correctOpts = q.options.filter((o) => o.isCorrect).map((o) => o.content);
        const backText =
          correctOpts.length > 0
            ? correctOpts.join(' ; ')
            : q.solutionText?.trim() || 'Xem hướng dẫn lời giải trong bài tập.';
        fallback.push({
          frontText: q.content.trim().slice(0, 260),
          backText: backText.slice(0, 320),
          hint: `Từ bài tập: ${assessment.title}`.slice(0, 120),
        });
      }
    }

    if (fallback.length < 3 && plainContent) {
      const sentences = plainContent
        .split(/(?<=[.!?])\s+/)
        .map((s) => s.trim())
        .filter((s) => s.length >= 18);
      for (let i = 0; i < Math.min(4, sentences.length); i += 1) {
        fallback.push({
          frontText: `Kiến thức trọng tâm #${i + 1} (${lesson.title})`,
          backText: sentences[i].slice(0, 280),
          hint: lesson.chapter.title.slice(0, 120),
        });
      }
    }

    if (fallback.length === 0) {
      fallback.push({
        frontText: `Điểm trọng tâm cần nhớ của bài "${lesson.title}"?`,
        backText: 'Ghi chú lại công thức chủ đạo, điều kiện phản ứng và các ngoại lệ thường gặp.',
        hint: 'Chỉnh sửa lại nội dung mặt trước & mặt sau theo giáo án của bạn',
      });
    }

    return { suggestions: fallback, usedAi: false };
  }
}
