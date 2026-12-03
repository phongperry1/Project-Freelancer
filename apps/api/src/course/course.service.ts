import { randomBytes, randomInt } from 'node:crypto';
import {
  Injectable,
  NotFoundException,
  BadRequestException,
  BadGatewayException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CloudinaryService } from '../cloudinary/cloudinary.service.js';
import { Prisma } from '../generated/prisma/client.js';
import { LessonUnderstanding, QuestionDifficulty } from '../generated/prisma/enums.js';
import { LESSON_ATTACHMENTS_QUERY } from '../common/lesson-attachment.constants.js';
import { NotificationService } from '../notification/notification.service.js';
import {
  parseTeacherEvaluations,
  type TeacherEvaluationItem,
} from '../common/teacher-evaluations.util.js';
import { assertSafeAttachmentFetchUrl } from '../common/url-security.util.js';

const EXAM_TIMER_GRACE_MS = 30_000;
const MAX_PROXY_ATTACHMENT_BYTES = 35 * 1024 * 1024;

export interface PublicCourseDto {
  id: string;
  title: string;
  description: string | null;
  thumbnailUrl: string | null;
  status: string;
  requiresKey?: boolean;
  createdAt: Date;
  updatedAt: Date;
  teacher: {
    id: string;
    fullName: string;
    avatarUrl: string | null;
  };
  studentCount: number;
  chapterCount: number;
  lessonCount: number;
  grade: '10' | '11' | '12' | 'exam' | 'other';
  isEnrolled?: boolean;
  chapters?: Array<{
    id: string;
    title: string;
    sortOrder: number;
    lessonCount?: number;
  }>;
}

export interface CoursePreviewLessonDto {
  id: string;
  title: string;
  sortOrder: number;
  chapterId: string;
  chapterTitle: string;
  chapterOrder: number;
  videoUrl: string;
}

export interface FlattenedLesson {
  id: string;
  title: string;
  sortOrder: number;
  chapterId: string;
  chapterTitle: string;
  chapterOrder: number;
  courseId: string;
  courseTitle: string;
  courseGrade: string;
  teacher: { id: string; fullName: string; avatarUrl: string | null };
  hasVideo: boolean;
  isPreview: boolean;
  videoUrl: string | null;
  hasContent: boolean;
  isBookmarked: boolean;
  isEnrolled: boolean;
  isCompleted: boolean;
  progressPercent: number;
  lastPosition: number;
  updatedAt: string | null;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function detectGradeLevel(
  title: string,
  description?: string | null,
): '10' | '11' | '12' | 'exam' | 'other' {
  const text = `${title} ${description ?? ''}`.toLowerCase();

  // Ưu tiên kiểm tra từ khóa luyện thi đại học / THPT Quốc gia
  if (
    text.includes('thpt') ||
    text.includes('đại học') ||
    text.includes('luyện thi') ||
    text.includes('quốc gia') ||
    text.includes('đgnl') ||
    text.includes('tsa')
  ) {
    return 'exam';
  }

  // Dùng regex word boundary để tránh match nhầm các số như "100 câu", "2012"
  if (/\b(lớp\s*12|hóa\s*12|12)\b/i.test(text)) {
    return '12';
  }
  if (/\b(lớp\s*11|hóa\s*11|11)\b/i.test(text)) {
    return '11';
  }
  if (/\b(lớp\s*10|hóa\s*10|10)\b/i.test(text)) {
    return '10';
  }

  return 'other';
}

/**
 * Quy tắc nghiệp vụ Học thử: Chỉ bài học đầu tiên của khóa học (chương đầu tiên có bài)
 * mới được phép làm video học thử công khai khi có videoUrl — không bao giờ nhảy sang bài sau.
 */
function resolvePreviewLessonId(
  chapters: ReadonlyArray<{
    lessons: ReadonlyArray<{ id: string; videoUrl: string | null }>;
  }>,
): string | null {
  const firstChapter = chapters.find((ch) => ch.lessons.length > 0);
  const firstLesson = firstChapter?.lessons[0];
  if (!firstLesson || !firstLesson.videoUrl?.trim()) {
    return null;
  }
  return firstLesson.id;
}

@Injectable()
export class CourseService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationService: NotificationService,
    private readonly cloudinaryService: CloudinaryService,
  ) {}

  /**
   * Lấy danh sách khóa học công khai đang hoạt động (ACTIVE)
   * Tối ưu hóa: Chỉ đếm số lượng lessons thông qua _count thay vì nạp toàn bộ danh sách lesson vào bộ nhớ
   */
  async getPublicCourses(
    query?: {
      grade?: string;
      search?: string;
    },
    studentId?: string | null,
    userRole?: string | null,
  ): Promise<{ courses: PublicCourseDto[]; total: number }> {
    let enrolledCourseIds = new Set<string>();
    if (studentId && userRole === 'STUDENT') {
      const myEnrollments = await this.prisma.courseEnrollment.findMany({
        where: { studentId },
        select: { courseId: true },
      });
      enrolledCourseIds = new Set(myEnrollments.map((e) => e.courseId));
    }

    const hasGradeFilter = query?.grade && query.grade !== 'all';

    const rawCourses = await this.prisma.course.findMany({
      where: {
        status: 'ACTIVE',
        ...(hasGradeFilter ? { grade: query.grade } : {}),
        ...(query?.search?.trim()
          ? {
              OR: [
                { title: { contains: query.search.trim(), mode: 'insensitive' } },
                { description: { contains: query.search.trim(), mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      select: {
        id: true,
        title: true,
        grade: true,
        description: true,
        thumbnailUrl: true,
        status: true,
        requiresKey: true,
        createdAt: true,
        updatedAt: true,
        teacher: {
          select: {
            id: true,
            fullName: true,
            avatarUrl: true,
          },
        },
        chapters: {
          orderBy: {
            sortOrder: 'asc',
          },
          select: {
            id: true,
            title: true,
            sortOrder: true,
            _count: {
              select: { lessons: true },
            },
          },
        },
        _count: {
          select: {
            enrollments: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    const mappedCourses: PublicCourseDto[] = rawCourses.map((c) => {
      const lessonCount = c.chapters.reduce(
        (sum, ch) => sum + ch._count.lessons,
        0,
      );
      const grade =
        (c.grade as '10' | '11' | '12' | 'exam' | 'other') ||
        detectGradeLevel(c.title, c.description);

      return {
        id: c.id,
        title: c.title,
        description: c.description,
        thumbnailUrl: c.thumbnailUrl,
        status: c.status,
        requiresKey: c.requiresKey,
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
        teacher: {
          id: c.teacher.id,
          fullName: c.teacher.fullName,
          avatarUrl: c.teacher.avatarUrl,
        },
        studentCount: c._count.enrollments,
        chapterCount: c.chapters.length,
        lessonCount,
        grade,
        isEnrolled: studentId ? enrolledCourseIds.has(c.id) : false,
        chapters: c.chapters.map((ch) => ({
          id: ch.id,
          title: ch.title,
          sortOrder: ch.sortOrder,
          lessonCount: ch._count.lessons,
        })),
      };
    });

    return {
      courses: mappedCourses,
      total: mappedCourses.length,
    };
  }

  /**
   * Lấy danh sách tổng quan các bài giảng dành cho học sinh
   * Tự động nhận diện bài giảng của các khóa đã ghi danh hoặc toàn bộ khóa học khả dụng
   */
  async getStudentLessonsOverview(
    studentId?: string | null,
    query?: {
      grade?: string;
      courseId?: string;
      search?: string;
    },
  ) {
    const [myEnrollments, courses] = await Promise.all([
      studentId
        ? this.prisma.courseEnrollment.findMany({
            where: { studentId },
            orderBy: { enrolledAt: 'desc' },
            select: { courseId: true },
          })
        : Promise.resolve([]),
      this.prisma.course.findMany({
        where: {
          status: 'ACTIVE',
          ...(query?.courseId ? { id: query.courseId } : {}),
          ...(query?.grade && query.grade !== 'all'
            ? { grade: query.grade }
            : {}),
        },
        select: {
          id: true,
          title: true,
          grade: true,
          description: true,
          teacher: {
            select: { id: true, fullName: true, avatarUrl: true },
          },
          chapters: {
            orderBy: { sortOrder: 'asc' },
            select: {
              id: true,
              title: true,
              sortOrder: true,
              lessons: {
                orderBy: { sortOrder: 'asc' },
                select: {
                  id: true,
                  title: true,
                  sortOrder: true,
                  videoUrl: true,
                  chapterId: true,
                  _count: {
                    select: { attachments: true },
                  },
                  bookmarks: studentId
                    ? {
                        where: { studentId },
                        take: 1,
                        select: { id: true },
                      }
                    : false,
                  progresses: studentId
                    ? {
                        where: { studentId },
                        take: 1,
                        select: {
                          isCompleted: true,
                          progressPercent: true,
                          lastPosition: true,
                          updatedAt: true,
                        },
                      }
                    : false,
                },
              },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    const enrollmentOrderIndex = new Map(
      myEnrollments.map((e, idx) => [e.courseId, idx]),
    );
    const enrolledCourseIds = new Set(myEnrollments.map((e) => e.courseId));

    const previewLessonIdByCourse = new Map<string, string | null>();
    const fetchedLessonIds: string[] = [];
    for (const c of courses) {
      const isEnrolled = enrolledCourseIds.has(c.id);
      const previewLessonId = resolvePreviewLessonId(c.chapters);
      previewLessonIdByCourse.set(c.id, previewLessonId);
      for (const ch of c.chapters) {
        for (const les of ch.lessons) {
          if (isEnrolled || les.id === previewLessonId) {
            fetchedLessonIds.push(les.id);
          }
        }
      }
    }

    const lessonsWithContentRows =
      fetchedLessonIds.length > 0
        ? await this.prisma.$queryRaw<Array<{ id: string }>>`
            SELECT "id" FROM "Lesson"
            WHERE "id" = ANY(${fetchedLessonIds}::text[])
              AND "content" IS NOT NULL
              AND length(trim("content")) > 0
          `
        : [];

    const lessonsWithContentSet = new Set(
      lessonsWithContentRows.map((row) => row.id),
    );

    const allLessons: FlattenedLesson[] = [];
    const lessonById = new Map<string, FlattenedLesson>();
    const enrolledCoursesList: Array<{
      id: string;
      title: string;
      grade: string;
      totalLessons: number;
      completedLessons: number;
      progressPercent: number;
    }> = [];

    let totalLessonsCount = 0;
    let completedLessonsCount = 0;
    let inProgressLessonsCount = 0;
    let notStartedLessonsCount = 0;
    let bookmarkedLessonsCount = 0;
    let totalProgressSum = 0;

    const enrolledCoursesForSequence: Array<{
      id: string;
      title: string;
      chapters: Array<{
        title: string;
        lessons: Array<{
          id: string;
          title: string;
          isCompleted: boolean;
          progressPercent: number;
          lastPosition: number;
          updatedAt: Date | null;
        }>;
      }>;
    }> = [];

    for (const c of courses) {
      const isEnrolled = enrolledCourseIds.has(c.id);
      const grade = (c.grade as any) || detectGradeLevel(c.title, c.description);
      const previewLessonId = previewLessonIdByCourse.get(c.id) ?? null;
      let courseLessonsCount = 0;
      let courseCompletedCount = 0;
      const sequenceChapters: (typeof enrolledCoursesForSequence)[number]['chapters'] = [];

      for (const ch of c.chapters) {
        const sequenceLessons: (typeof sequenceChapters)[number]['lessons'] = [];
        for (const les of ch.lessons) {
          courseLessonsCount++;
          const trimmedVideoUrl = les.videoUrl?.trim() || null;
          const hasVideo = Boolean(trimmedVideoUrl);
          const isPreview = hasVideo && les.id === previewLessonId;

          // Với khóa học chưa tham gia, chỉ giữ bài học thử tiêu biểu đầu tiên (không lộ hết giáo trình)
          if (!isEnrolled && !isPreview) {
            continue;
          }

          const progress = les.progresses?.[0];
          const isCompleted = Boolean(progress?.isCompleted);
          const isBookmarked = Boolean(les.bookmarks && les.bookmarks.length > 0);
          const progressPercent = isCompleted
            ? 100
            : Math.min(99, Math.max(0, progress?.progressPercent ?? 0));
          const lastPosition = progress?.lastPosition ?? 0;
          const updatedAt = progress?.updatedAt ? progress.updatedAt.toISOString() : null;

          if (isEnrolled) {
            sequenceLessons.push({
              id: les.id,
              title: les.title,
              isCompleted,
              progressPercent,
              lastPosition,
              updatedAt: progress?.updatedAt ?? null,
            });
          }

          if (isCompleted) {
            courseCompletedCount++;
          }

          if (isEnrolled || (!studentId && isPreview)) {
            totalLessonsCount++;
            if (isCompleted) {
              completedLessonsCount++;
            } else if (progressPercent > 0) {
              inProgressLessonsCount++;
            } else {
              notStartedLessonsCount++;
            }
            if (isBookmarked) {
              bookmarkedLessonsCount++;
            }
            totalProgressSum += progressPercent;
          }

          const flattened: FlattenedLesson = {
            id: les.id,
            title: les.title,
            sortOrder: les.sortOrder,
            chapterId: ch.id,
            chapterTitle: ch.title,
            chapterOrder: ch.sortOrder,
            courseId: c.id,
            courseTitle: c.title,
            courseGrade: grade,
            teacher: c.teacher,
            hasVideo,
            isPreview,
            // Chỉ trả URL video khi đã ghi danh hoặc là bài học thử miễn phí của khóa học
            videoUrl: isEnrolled || isPreview ? trimmedVideoUrl : null,
            hasContent:
              lessonsWithContentSet.has(les.id) ||
              (les._count?.attachments ?? 0) > 0,
            isBookmarked,
            isEnrolled,
            isCompleted,
            progressPercent,
            lastPosition,
            updatedAt,
          };
          allLessons.push(flattened);
          lessonById.set(les.id, flattened);
        }
        if (isEnrolled) {
          sequenceChapters.push({ title: ch.title, lessons: sequenceLessons });
        }
      }

      if (isEnrolled) {
        enrolledCoursesForSequence.push({
          id: c.id,
          title: c.title,
          chapters: sequenceChapters,
        });
        const percent =
          courseLessonsCount > 0
            ? Math.round((courseCompletedCount / courseLessonsCount) * 100)
            : 0;
        enrolledCoursesList.push({
          id: c.id,
          title: c.title,
          grade,
          totalLessons: courseLessonsCount,
          completedLessons: courseCompletedCount,
          progressPercent: percent,
        });
      }
    }

    enrolledCoursesForSequence.sort(
      (a, b) =>
        (enrollmentOrderIndex.get(a.id) ?? Number.MAX_SAFE_INTEGER) -
        (enrollmentOrderIndex.get(b.id) ?? Number.MAX_SAFE_INTEGER),
    );

    // Chọn bài học đầu tiên chưa hoàn thành theo đúng thứ tự lộ trình của khóa đang học gần nhất
    const sequentialTarget = studentId
      ? this.resolveSequentialContinueLesson(enrolledCoursesForSequence)
      : null;
    const recentLesson: FlattenedLesson | null =
      sequentialTarget && sequentialTarget.isInProgress
        ? (lessonById.get(sequentialTarget.lessonId) ?? null)
        : null;

    // Ưu tiên hiển thị bài học thuộc các khóa đã ghi danh lên đầu
    allLessons.sort((a, b) => Number(b.isEnrolled) - Number(a.isEnrolled));

    let filteredLessons = allLessons;
    if (query?.search?.trim()) {
      const s = query.search.trim().toLowerCase();
      filteredLessons = filteredLessons.filter(
        (l) =>
          l.title.toLowerCase().includes(s) ||
          l.chapterTitle.toLowerCase().includes(s) ||
          l.courseTitle.toLowerCase().includes(s),
      );
    }

    const averageProgress =
      totalLessonsCount > 0 ? Math.round(totalProgressSum / totalLessonsCount) : 0;

    return {
      lessons: filteredLessons,
      total: filteredLessons.length,
      recentLesson,
      enrolledCourses: enrolledCoursesList,
      stats: {
        totalLessons: totalLessonsCount,
        completedLessons: completedLessonsCount,
        inProgressLessons: inProgressLessonsCount,
        notStartedLessons: notStartedLessonsCount,
        bookmarkedLessons: bookmarkedLessonsCount,
        averageProgress,
      },
    };
  }

  async getPublicDiscussions(query?: { grade?: string; search?: string; courseId?: string; status?: string }, studentId?: string | null) {
    const whereClause: any = {
      parentId: null,
      lesson: {
        chapter: {
          course: {
            status: 'ACTIVE',
          },
        },
      },
    };

    if (query?.courseId && UUID_REGEX.test(query.courseId)) {
      whereClause.lesson = {
        ...whereClause.lesson,
        chapter: {
          ...whereClause.lesson?.chapter,
          courseId: query.courseId,
        },
      };
    }

    if (query?.grade && query.grade !== 'all') {
      whereClause.lesson = {
        ...whereClause.lesson,
        chapter: {
          ...whereClause.lesson?.chapter,
          course: {
            ...whereClause.lesson?.chapter?.course,
            grade: query.grade,
          },
        },
      };
    }

    if (query?.search?.trim()) {
      const s = query.search.trim();
      whereClause.OR = [
        { content: { contains: s, mode: 'insensitive' } },
        { lesson: { title: { contains: s, mode: 'insensitive' } } },
        { lesson: { chapter: { course: { title: { contains: s, mode: 'insensitive' } } } } },
      ];
    }

    if (query?.status === 'MY_QUESTIONS' && studentId) {
      whereClause.userId = studentId;
    }

    const comments = await this.prisma.comment.findMany({
      where: whereClause,
      orderBy: [
        { isPinned: 'desc' },
        { createdAt: 'desc' },
      ],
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
                    grade: true,
                    teacher: {
                      select: {
                        id: true,
                        fullName: true,
                        avatarUrl: true,
                      },
                    },
                  },
                },
              },
            },
          },
        },
        replies: {
          orderBy: [
            { isPinned: 'desc' },
            { createdAt: 'asc' },
          ],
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
        },
      },
    });

    let formatted = comments.map((c) => {
      const hasTeacherReply = c.replies.some(
        (r) => r.user?.role === 'TEACHER' || r.user?.role === 'ADMIN',
      );
      return {
        id: c.id,
        content: c.content,
        videoTimestamp: c.videoTimestamp,
        isPinned: c.isPinned,
        createdAt: c.createdAt.toISOString(),
        updatedAt: c.updatedAt.toISOString(),
        userId: c.userId,
        user: c.user,
        lessonId: c.lesson.id,
        lessonTitle: c.lesson.title,
        chapterId: c.lesson.chapter.id,
        chapterTitle: c.lesson.chapter.title,
        courseId: c.lesson.chapter.course.id,
        courseTitle: c.lesson.chapter.course.title,
        courseGrade: ['10', '11', '12', 'exam'].includes(
          c.lesson.chapter.course.grade,
        )
          ? c.lesson.chapter.course.grade
          : detectGradeLevel(c.lesson.chapter.course.title),
        teacher: c.lesson.chapter.course.teacher,
        replyCount: c.replies.length,
        hasTeacherReply,
        replies: c.replies.map((r) => ({
          id: r.id,
          content: r.content,
          isPinned: r.isPinned,
          createdAt: r.createdAt.toISOString(),
          updatedAt: r.updatedAt.toISOString(),
          userId: r.userId,
          user: r.user,
        })),
      };
    });

    if (query?.status === 'ANSWERED') {
      formatted = formatted.filter((q) => q.replyCount > 0);
    } else if (query?.status === 'WAITING') {
      formatted = formatted.filter((q) => q.replyCount === 0);
    }

    const totalQuestions = formatted.length;
    const answeredCount = formatted.filter((q) => q.replyCount > 0).length;
    const waitingCount = totalQuestions - answeredCount;

    return {
      questions: formatted,
      total: totalQuestions,
      stats: {
        totalQuestions,
        answeredCount,
        waitingCount,
      },
    };
  }

  async getPublicCourseById(id: string): Promise<
    PublicCourseDto & {
      previewLesson: CoursePreviewLessonDto | null;
      chapters: Array<{
        id: string;
        title: string;
        sortOrder: number;
        lessons: Array<{
          id: string;
          title: string;
          sortOrder: number;
          hasVideo: boolean;
          isPreview: boolean;
        }>;
      }>;
    }
  > {
    if (!UUID_REGEX.test(id)) {
      throw new NotFoundException('Khóa học không tồn tại hoặc mã định danh không hợp lệ.');
    }

    const course = await this.prisma.course.findUnique({
      where: { id },
      select: {
        id: true,
        title: true,
        grade: true,
        description: true,
        thumbnailUrl: true,
        status: true,
        requiresKey: true,
        createdAt: true,
        updatedAt: true,
        teacher: {
          select: {
            id: true,
            fullName: true,
            avatarUrl: true,
          },
        },
        chapters: {
          orderBy: { sortOrder: 'asc' },
          select: {
            id: true,
            title: true,
            sortOrder: true,
            lessons: {
              orderBy: { sortOrder: 'asc' },
              select: {
                id: true,
                title: true,
                sortOrder: true,
                videoUrl: true,
              },
            },
          },
        },
        _count: {
          select: {
            enrollments: true,
          },
        },
      },
    });

    if (!course || course.status !== 'ACTIVE') {
      throw new NotFoundException('Khóa học không tồn tại hoặc đã bị ẩn.');
    }

    const lessonCount = course.chapters.reduce(
      (sum, ch) => sum + ch.lessons.length,
      0,
    );

    const previewLessonId = resolvePreviewLessonId(course.chapters);
    let previewLesson: CoursePreviewLessonDto | null = null;

    const chapters = course.chapters.map((ch, chIdx) => ({
      id: ch.id,
      title: ch.title,
      sortOrder: ch.sortOrder,
      lessonCount: ch.lessons.length,
      lessons: ch.lessons.map((ls, lsIdx) => {
        const cleanVideoUrl = ls.videoUrl?.trim() || null;
        const hasVideo = Boolean(cleanVideoUrl);
        const isPreview = Boolean(cleanVideoUrl && ls.id === previewLessonId);
        if (isPreview && cleanVideoUrl) {
          previewLesson = {
            id: ls.id,
            title: ls.title,
            sortOrder: ls.sortOrder || lsIdx + 1,
            chapterId: ch.id,
            chapterTitle: ch.title,
            chapterOrder: ch.sortOrder || chIdx + 1,
            videoUrl: cleanVideoUrl,
          };
        }
        return {
          id: ls.id,
          title: ls.title,
          sortOrder: ls.sortOrder,
          hasVideo,
          isPreview,
        };
      }),
    }));

    return {
      id: course.id,
      title: course.title,
      description: course.description,
      thumbnailUrl: course.thumbnailUrl,
      status: course.status,
      createdAt: course.createdAt,
      updatedAt: course.updatedAt,
      teacher: {
        id: course.teacher.id,
        fullName: course.teacher.fullName,
        avatarUrl: course.teacher.avatarUrl,
      },
      studentCount: course._count.enrollments,
      chapterCount: course.chapters.length,
      lessonCount,
      grade:
        (course.grade as '10' | '11' | '12' | 'exam' | 'other') ||
        detectGradeLevel(course.title, course.description),
      previewLesson,
      chapters,
    };
  }

  /**
   * Lấy thông tin video học thử công khai (bài học đầu tiên có video của khóa học)
   */
  async getCoursePreview(id: string) {
    const course = await this.getPublicCourseById(id);
    return {
      courseId: course.id,
      courseTitle: course.title,
      lessonCount: course.lessonCount,
      teacher: course.teacher,
      previewLesson: course.previewLesson,
    };
  }

  /**
   * Kiểm tra xem người dùng đã tham gia khóa học hay chưa (hoặc có quyền sở hữu/quản lý)
   */
  async checkStudentEnrollment(
    courseId: string,
    studentId?: string | null,
    userRole?: string | null,
  ): Promise<{
    isEnrolled: boolean;
    enrolledAt?: Date | null;
    isOwner?: boolean;
    role?: string | null;
    teacherEvaluations?: TeacherEvaluationItem[];
  }> {
    if (!studentId || !UUID_REGEX.test(courseId)) {
      return {
        isEnrolled: false,
        enrolledAt: null,
        isOwner: false,
        role: null,
        teacherEvaluations: [],
      };
    }

    if (userRole === 'ADMIN') {
      return {
        isEnrolled: false,
        enrolledAt: null,
        isOwner: false,
        role: 'ADMIN',
        teacherEvaluations: [],
      };
    }

    if (userRole === 'TEACHER') {
      const course = await this.prisma.course.findUnique({
        where: { id: courseId },
        select: { teacherId: true },
      });
      const isOwner = course?.teacherId === studentId;
      return {
        isEnrolled: false,
        enrolledAt: null,
        isOwner,
        role: 'TEACHER',
        teacherEvaluations: [],
      };
    }

    const enrollment = await this.prisma.courseEnrollment.findUnique({
      where: {
        courseId_studentId: {
          courseId,
          studentId,
        },
      },
      select: {
        enrolledAt: true,
        teacherNote: true,
        course: {
          select: {
            teacher: {
              select: {
                id: true,
                fullName: true,
                avatarUrl: true,
              },
            },
          },
        },
      },
    });

    const teacherEvaluations = enrollment
      ? parseTeacherEvaluations(
          enrollment.teacherNote,
          enrollment.course.teacher,
          enrollment.enrolledAt,
        )
      : [];

    return {
      isEnrolled: !!enrollment,
      enrolledAt: enrollment?.enrolledAt ?? null,
      isOwner: false,
      role: 'STUDENT',
      teacherEvaluations,
    };
  }

  /**
   * Học sinh kích hoạt mã Key 1 lần để tham gia khóa học
   * - Xác thực khóa học
   * - Xác thực mã key (chưa dùng usedById = null, chưa hết hạn expiresAt > now)
   * - Dùng transaction để ghi danh và đánh dấu key đã sử dụng
   */
  async enrollWithKey(
    courseId: string,
    studentId: string,
    rawKey: string,
  ): Promise<{
    success: boolean;
    message: string;
    courseId: string;
    enrolledAt: Date;
  }> {
    if (!UUID_REGEX.test(courseId)) {
      throw new BadRequestException('Mã ID khóa học không đúng định dạng UUID.');
    }

    const cleanKey = rawKey?.trim().toUpperCase();
    if (!cleanKey) {
      throw new BadRequestException('Vui lòng nhập mã Key kích hoạt.');
    }

    // 0. Xác thực tài khoản người dùng: Chỉ STUDENT mới có quyền sử dụng mã Key học sinh
    const user = await this.prisma.user.findUnique({
      where: { id: studentId },
      select: {
        id: true,
        role: true,
        fullName: true,
        email: true,
        avatarUrl: true,
      },
    });
    if (!user || user.role !== 'STUDENT') {
      throw new ForbiddenException(
        'Tài khoản Giảng viên / Quản trị viên không áp dụng kích hoạt bằng mã Key dành cho học sinh.',
      );
    }

    // 1. Kiểm tra khóa học có tồn tại và đang hoạt động không
    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
      select: { id: true, title: true, status: true },
    });

    if (!course || course.status !== 'ACTIVE') {
      throw new NotFoundException('Khóa học không tồn tại hoặc đã tạm dừng tiếp nhận học sinh.');
    }

    // 2. Tìm bản ghi mã key trong DB
    const keyRecord = await this.prisma.courseActivationKey.findUnique({
      where: { key: cleanKey },
    });

    if (!keyRecord) {
      throw new NotFoundException(
        'Mã Key kích hoạt không tồn tại trên hệ thống. Vui lòng kiểm tra lại chính xác từng ký tự.',
      );
    }

    // Kiểm tra xem key có thuộc về khóa học này không
    if (keyRecord.courseId !== courseId) {
      throw new BadRequestException(
        'Mã Key này không áp dụng cho khóa học này. Vui lòng kiểm tra lại mã khóa học của bạn.',
      );
    }

    // 3. Kiểm tra xem key đã được sử dụng chưa (Key 1 lần)
    if (keyRecord.usedById) {
      throw new BadRequestException(
        'Mã Key này đã được sử dụng trước đó. Mỗi mã key chỉ có hiệu lực kích hoạt 1 lần duy nhất.',
      );
    }

    // 4. Kiểm tra thời hạn hiệu lực của key (expiresAt)
    const now = new Date();
    if (now > new Date(keyRecord.expiresAt)) {
      throw new BadRequestException(
        'Mã Key này đã hết thời hạn hiệu lực và tự động bị hủy. Vui lòng liên hệ Quản trị viên hoặc Giảng viên để được cấp mã mới.',
      );
    }

    // 5. Thực hiện Transaction: Ghi nhận tham gia khóa học & Đánh dấu key đã dùng
    const result = await this.prisma.$transaction(async (tx) => {
      // Đánh dấu key đã được kích hoạt (sử dụng điều kiện usedById: null để chặn race condition khi nhiều yêu cầu gửi cùng lúc)
      const updateResult = await tx.courseActivationKey.updateMany({
        where: { id: keyRecord.id, usedById: null },
        data: { usedById: studentId },
      });

      if (updateResult.count === 0) {
        throw new BadRequestException(
          'Mã Key này vừa được sử dụng bởi một tài khoản khác. Vui lòng kiểm tra lại.',
        );
      }

      // Tạo hoặc cập nhật bản ghi ghi danh khóa học
      const enrollment = await tx.courseEnrollment.upsert({
        where: {
          courseId_studentId: {
            courseId,
            studentId,
          },
        },
        create: {
          courseId,
          studentId,
        },
        update: {
          enrolledAt: new Date(),
        },
      });

      return { enrollment };
    });

    void this.notificationService
      .emitActivationKeyUsed({
        keyId: keyRecord.id,
        key: keyRecord.key,
        courseId: course.id,
        courseTitle: course.title,
        usedBy: {
          id: user.id,
          fullName: user.fullName,
          email: user.email,
          avatarUrl: user.avatarUrl,
        },
      })
      .catch(() => {
        // Không làm gián đoạn phản hồi kích hoạt khóa học của học viên
      });

    return {
      success: true,
      message: `Chúc mừng bạn đã kích hoạt thành công khóa học "${course.title}"!`,
      courseId,
      enrolledAt: result.enrollment.enrolledAt,
    };
  }

  /**
   * Đăng ký tham gia khóa học miễn phí (1-click Free Enrollment không cần Key)
   */
  async enrollFree(
    courseId: string,
    studentId: string,
  ): Promise<{
    success: boolean;
    message: string;
    courseId: string;
    enrolledAt: Date;
  }> {
    if (!UUID_REGEX.test(courseId)) {
      throw new BadRequestException('Mã ID khóa học không đúng định dạng UUID.');
    }

    // 0. Xác thực tài khoản người dùng: Chỉ STUDENT mới có quyền đăng ký khóa học
    const user = await this.prisma.user.findUnique({
      where: { id: studentId },
      select: { id: true, role: true },
    });
    if (!user || user.role !== 'STUDENT') {
      throw new ForbiddenException(
        'Tài khoản Giảng viên / Quản trị viên không áp dụng đăng ký tham gia khóa học dưới tư cách học sinh.',
      );
    }

    // 1. Kiểm tra khóa học có tồn tại, đang hoạt động và có mở ghi danh miễn phí không
    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
      select: { id: true, title: true, status: true, requiresKey: true },
    });

    if (!course || course.status !== 'ACTIVE') {
      throw new NotFoundException('Khóa học không tồn tại hoặc đã tạm dừng tiếp nhận học sinh.');
    }

    if (course.requiresKey !== false) {
      throw new ForbiddenException(
        'Khóa học này yêu cầu mã kích hoạt (Key) hợp lệ để tham gia.',
      );
    }

    // 2. Kiểm tra nếu học sinh đã từng ghi danh trước đó -> trả về kết quả ngay và giữ nguyên mốc thời gian tham gia ban đầu
    const existingEnrollment = await this.prisma.courseEnrollment.findUnique({
      where: {
        courseId_studentId: {
          courseId,
          studentId,
        },
      },
    });

    if (existingEnrollment) {
      return {
        success: true,
        message: `Bạn đã tham gia khóa học "${course.title}" trước đó. Hãy tiếp tục tiến trình học tập!`,
        courseId,
        enrolledAt: existingEnrollment.enrolledAt,
      };
    }

    // 3. Ghi danh mới học sinh vào khóa học
    const enrollment = await this.prisma.courseEnrollment.create({
      data: {
        courseId,
        studentId,
        enrolledAt: new Date(),
      },
    });

    return {
      success: true,
      message: `Chúc mừng bạn đã đăng ký tham gia khóa học "${course.title}" thành công!`,
      courseId,
      enrolledAt: enrollment.enrolledAt,
    };
  }

  /**
   * Lấy toàn bộ dữ liệu phòng học (Course Learning Room) cho học sinh đã ghi danh
   */
  async getCourseLearningRoom(courseId: string, studentId: string) {
    if (!UUID_REGEX.test(courseId)) {
      throw new BadRequestException('Mã ID khóa học không đúng định dạng.');
    }

    // 1. Chạy đồng thời truy vấn thông tin khóa học (kèm bài học & tiến độ), thông tin user và ghi danh
    const [course, user, foundEnrollment] = await Promise.all([
      this.prisma.course.findUnique({
        where: { id: courseId },
        include: {
          teacher: {
            select: { id: true, fullName: true, avatarUrl: true },
          },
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
                  chapterId: true,
                  attachments: LESSON_ATTACHMENTS_QUERY,
                  bookmarks: {
                    where: { studentId },
                    select: { id: true },
                    take: 1,
                  },
                  progresses: {
                    where: { studentId },
                    select: {
                      isCompleted: true,
                      progressPercent: true,
                      lastPosition: true,
                    },
                    take: 1,
                  },
                },
              },
            },
          },
        },
      }),
      this.prisma.user.findUnique({
        where: { id: studentId },
        select: { id: true, role: true },
      }),
      this.prisma.courseEnrollment.findUnique({
        where: {
          courseId_studentId: {
            courseId,
            studentId,
          },
        },
        select: {
          enrolledAt: true,
          progressPercent: true,
          completedAt: true,
        },
      }),
    ]);

    if (!course || course.status !== 'ACTIVE') {
      throw new NotFoundException('Khóa học không tồn tại hoặc đã tạm dừng phát hành.');
    }

    if (!user) {
      throw new ForbiddenException('Tài khoản người dùng không hợp lệ.');
    }

    // 2. Kiểm tra quyền truy cập (Admin, Giảng viên sở hữu, hoặc Học sinh đã ghi danh)
    let isEnrolled = false;
    let enrollment: {
      enrolledAt: Date;
      progressPercent: number;
      completedAt: Date | null;
    } | null = null;

    if (user.role === 'ADMIN' || course.teacherId === studentId) {
      isEnrolled = true;
      if (foundEnrollment) {
        enrollment = foundEnrollment;
      }
    } else if (foundEnrollment) {
      isEnrolled = true;
      enrollment = foundEnrollment;
    }

    if (!isEnrolled) {
      throw new ForbiddenException(
        'Bạn chưa đăng ký hoặc chưa kích hoạt mã Key tham gia khóa học này. Vui lòng kích hoạt để bắt đầu học tập.',
      );
    }

    // 3. Chuẩn hóa dữ liệu chương mục và bài học từ quan hệ đã nạp sẵn
    let totalLessons = 0;
    let completedLessonsCount = 0;
    let firstUnfinishedLessonId: string | null = null;
    let firstLessonId: string | null = null;

    const formattedChapters = course.chapters.map((ch) => {
      const lessons = ch.lessons.map((ls) => {
        totalLessons++;
        if (!firstLessonId) {
          firstLessonId = ls.id;
        }

        const prog = ls.progresses[0];
        const isCompleted = prog?.isCompleted ?? false;
        if (isCompleted) {
          completedLessonsCount++;
        } else if (!firstUnfinishedLessonId) {
          firstUnfinishedLessonId = ls.id;
        }

        return {
          id: ls.id,
          title: ls.title,
          sortOrder: ls.sortOrder,
          chapterId: ch.id,
          hasVideo: Boolean(ls.videoUrl && ls.videoUrl.trim() !== ''),
          videoUrl: ls.videoUrl,
          content: ls.content,
          attachments: ls.attachments,
          isBookmarked: Boolean(ls.bookmarks && ls.bookmarks.length > 0),
          isCompleted,
          progressPercent: prog?.progressPercent ?? 0,
          lastPosition: prog?.lastPosition ?? 0,
        };
      });

      return {
        id: ch.id,
        title: ch.title,
        sortOrder: ch.sortOrder,
        lessons,
      };
    });

    const progressPercent =
      totalLessons > 0 ? Math.round((completedLessonsCount / totalLessons) * 100) : 0;
    const currentLessonId = firstUnfinishedLessonId || firstLessonId;

    return {
      course: {
        id: course.id,
        title: course.title,
        grade: course.grade,
        description: course.description,
        thumbnailUrl: course.thumbnailUrl,
        teacher: course.teacher,
      },
      enrollment: enrollment
        ? {
            enrolledAt: enrollment.enrolledAt,
            progressPercent: enrollment.progressPercent,
            completedAt: enrollment.completedAt,
          }
        : {
            enrolledAt: new Date(),
            progressPercent,
            completedAt: null,
          },
      chapters: formattedChapters,
      totalLessons,
      completedLessons: completedLessonsCount,
      progressPercent,
      currentLessonId,
    };
  }

  /**
   * Cập nhật tiến độ học tập của học sinh (đánh dấu hoàn thành / lưu vị trí video)
   */
  async updateLessonProgress(
    courseId: string,
    lessonId: string,
    studentId: string,
    data: { isCompleted?: boolean; lastPosition?: number; progressPercent?: number },
  ) {
    if (!UUID_REGEX.test(courseId) || !UUID_REGEX.test(lessonId)) {
      throw new BadRequestException('Mã ID không hợp lệ.');
    }

    // 1. Kiểm tra enrollment & quyền truy cập + bài học thuộc đúng khóa học
    const [enrollment] = await Promise.all([
      this.ensureStudentEnrolled(courseId, studentId),
      this.assertLessonInCourse(courseId, lessonId),
    ]);

    // 1.1. Bắt buộc hoàn thành lần lượt các bài học phía trước trước khi đánh dấu hoàn thành bài sau
    let hasPendingBeforeLesson = false;
    if (data.isCompleted === true) {
      const pendingBeforeLesson = await this.findFirstIncompleteLesson(
        courseId,
        studentId,
        { targetLessonId: lessonId, includeTargetLesson: false },
      );
      if (pendingBeforeLesson) {
        throw new BadRequestException(
          `Vui lòng hoàn thành bài học "${pendingBeforeLesson.title}" trước khi đánh dấu hoàn thành bài này.`,
        );
      }
    } else if (data.progressPercent !== undefined && data.progressPercent > 0) {
      const pendingBeforeLesson = await this.findFirstIncompleteLesson(
        courseId,
        studentId,
        { targetLessonId: lessonId, includeTargetLesson: false },
      );
      hasPendingBeforeLesson = Boolean(pendingBeforeLesson);
    }

    const normalizedProgressPercent =
      data.isCompleted === true
        ? 100
        : hasPendingBeforeLesson
        ? undefined
        : data.progressPercent !== undefined
        ? Math.min(99, Math.max(0, Math.round(data.progressPercent)))
        : undefined;

    // 2. Upsert LessonProgress
    const now = new Date();
    const progress = await this.prisma.lessonProgress.upsert({
      where: {
        studentId_lessonId: {
          studentId,
          lessonId,
        },
      },
      create: {
        studentId,
        lessonId,
        isCompleted: data.isCompleted ?? false,
        lastPosition: data.lastPosition ?? 0,
        progressPercent: normalizedProgressPercent ?? 0,
        completedAt: data.isCompleted ? now : null,
      },
      update: {
        ...(data.isCompleted !== undefined ? { isCompleted: data.isCompleted } : {}),
        ...(data.isCompleted === true
          ? { completedAt: now }
          : data.isCompleted === false
          ? { completedAt: null }
          : {}),
        ...(data.lastPosition !== undefined ? { lastPosition: data.lastPosition } : {}),
        ...(normalizedProgressPercent !== undefined
          ? { progressPercent: normalizedProgressPercent }
          : {}),
      },
    });

    // 3. Chỉ tính lại CourseEnrollment khi trạng thái hoàn thành thay đổi (tránh query thừa mỗi heartbeat video)
    const courseProgressPercent = enrollment
      ? data.isCompleted !== undefined
        ? await this.syncCourseEnrollmentProgress(
            this.prisma,
            courseId,
            studentId,
            now,
          )
        : enrollment.progressPercent
      : 0;

    return {
      lessonProgress: progress,
      courseProgressPercent,
    };
  }

  /**
   * Đồng bộ tiến độ tổng thể của khóa học vào bảng CourseEnrollment
   */
  private async syncCourseEnrollmentProgress(
    db: PrismaService | Prisma.TransactionClient,
    courseId: string,
    studentId: string,
    now: Date,
  ): Promise<number> {
    const [totalLessons, completedCount] = await Promise.all([
      db.lesson.count({
        where: { chapter: { courseId } },
      }),
      db.lessonProgress.count({
        where: {
          studentId,
          lesson: { chapter: { courseId } },
          isCompleted: true,
        },
      }),
    ]);

    const courseProgressPercent =
      totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 0;

    await db.courseEnrollment.updateMany({
      where: { courseId, studentId },
      data: {
        progressPercent: courseProgressPercent,
        completedAt: courseProgressPercent === 100 ? now : null,
      },
    });

    return courseProgressPercent;
  }

  /**
   * Chọn bài học gợi ý tiếp tục theo đúng lộ trình tuần tự trong các khóa đã ghi danh:
   * - Trong mỗi khóa, luôn lấy bài học ĐẦU TIÊN chưa hoàn thành theo thứ tự Chương -> Bài,
   *   không nhảy cóc sang bài phía sau dù học sinh vừa bấm xem trước bài sau.
   * - Ưu tiên khóa đang có hoạt động học gần nhất còn bài chưa hoàn thành.
   */
  private resolveSequentialContinueLesson(
    courses: Array<{
      id: string;
      title: string;
      chapters: Array<{
        title: string;
        lessons: Array<{
          id: string;
          title: string;
          isCompleted?: boolean;
          progressPercent?: number;
          lastPosition?: number;
          updatedAt?: Date | null;
        }>;
      }>;
    }>,
    progressMap?: Map<
      string,
      {
        isCompleted: boolean;
        progressPercent: number;
        lastPosition: number;
        updatedAt: Date | null;
      }
    >,
  ): {
    lessonId: string;
    lessonTitle: string;
    courseId: string;
    courseTitle: string;
    chapterTitle: string;
    progressPercent: number;
    isInProgress: boolean;
  } | null {
    type Candidate = {
      lessonId: string;
      lessonTitle: string;
      courseId: string;
      courseTitle: string;
      chapterTitle: string;
      progressPercent: number;
      isInProgress: boolean;
      latestUpdatedAtMs: number;
    };

    let bestActiveCourseCandidate: Candidate | null = null;
    let firstUnstartedCandidate: Candidate | null = null;

    for (const course of courses) {
      let firstIncomplete: {
        lessonId: string;
        lessonTitle: string;
        chapterTitle: string;
        progressPercent: number;
      } | null = null;
      let latestUpdatedAtMs = 0;
      let hasCourseActivity = false;

      for (const chapter of course.chapters) {
        for (const lesson of chapter.lessons) {
          const mapped = progressMap?.get(lesson.id);
          const isCompleted = mapped ? mapped.isCompleted : Boolean(lesson.isCompleted);
          const rawProgress = mapped
            ? mapped.progressPercent
            : (lesson.progressPercent ?? 0);
          const lastPosition = mapped ? mapped.lastPosition : (lesson.lastPosition ?? 0);
          const updatedAt = mapped ? mapped.updatedAt : (lesson.updatedAt ?? null);
          const updatedAtMs = updatedAt ? updatedAt.getTime() : 0;

          if (updatedAtMs > latestUpdatedAtMs) {
            latestUpdatedAtMs = updatedAtMs;
          }
          if (isCompleted || rawProgress > 0 || lastPosition > 0 || updatedAtMs > 0) {
            hasCourseActivity = true;
          }

          if (!firstIncomplete && !isCompleted) {
            firstIncomplete = {
              lessonId: lesson.id,
              lessonTitle: lesson.title,
              chapterTitle: chapter.title,
              progressPercent: Math.min(99, Math.max(0, rawProgress)),
            };
          }
        }
      }

      if (!firstIncomplete) continue;

      const candidate: Candidate = {
        ...firstIncomplete,
        courseId: course.id,
        courseTitle: course.title,
        isInProgress: hasCourseActivity,
        latestUpdatedAtMs,
      };

      if (hasCourseActivity) {
        if (
          !bestActiveCourseCandidate ||
          candidate.latestUpdatedAtMs > bestActiveCourseCandidate.latestUpdatedAtMs
        ) {
          bestActiveCourseCandidate = candidate;
        }
      } else if (!firstUnstartedCandidate) {
        firstUnstartedCandidate = candidate;
      }
    }

    const picked = bestActiveCourseCandidate ?? firstUnstartedCandidate;
    if (!picked) return null;

    return {
      lessonId: picked.lessonId,
      lessonTitle: picked.lessonTitle,
      courseId: picked.courseId,
      courseTitle: picked.courseTitle,
      chapterTitle: picked.chapterTitle,
      progressPercent: picked.progressPercent,
      isInProgress: picked.isInProgress,
    };
  }

  /**
   * Tìm bài học đầu tiên chưa hoàn thành theo lộ trình tuần tự trong khóa học.
   * - Khi `targetLessonId` được truyền: kiểm tra các bài trước đó (hoặc gồm cả chính bài đó nếu `includeTargetLesson = true`).
   * - Khi không truyền `targetLessonId`: kiểm tra toàn bộ bài giảng trong khóa học.
   */
  private async findFirstIncompleteLesson(
    courseId: string,
    studentId: string,
    options?: { targetLessonId?: string | null; includeTargetLesson?: boolean },
  ): Promise<{ id: string; title: string; remainingCount: number } | null> {
    const orderedLessons = await this.prisma.lesson.findMany({
      where: { chapter: { courseId } },
      select: { id: true, title: true },
      orderBy: [{ chapter: { sortOrder: 'asc' } }, { sortOrder: 'asc' }],
    });

    if (orderedLessons.length === 0) return null;

    let requiredLessons = orderedLessons;
    if (options?.targetLessonId) {
      const targetIdx = orderedLessons.findIndex(
        (item) => item.id === options.targetLessonId,
      );
      if (targetIdx === -1) {
        throw new NotFoundException('Bài giảng không thuộc khóa học này.');
      }
      const sliceEnd = options.includeTargetLesson ? targetIdx + 1 : targetIdx;
      requiredLessons = orderedLessons.slice(0, sliceEnd);
    }

    if (requiredLessons.length === 0) return null;

    const completedRows = await this.prisma.lessonProgress.findMany({
      where: {
        studentId,
        lessonId: { in: requiredLessons.map((item) => item.id) },
        isCompleted: true,
      },
      select: { lessonId: true },
    });

    const completedIds = new Set(completedRows.map((row) => row.lessonId));
    const pendingLessons = requiredLessons.filter(
      (item) => !completedIds.has(item.id),
    );
    if (pendingLessons.length === 0) return null;

    return {
      id: pendingLessons[0].id,
      title: pendingLessons[0].title,
      remainingCount: pendingLessons.length,
    };
  }

  /**
   * Kiểm tra điều kiện hoàn thành các bài học tiên quyết trước khi cho phép làm bài kiểm tra.
   */
  private async resolveAssessmentPrerequisiteBlocker(
    courseId: string,
    lessonId: string | null,
    studentId: string,
  ): Promise<string | null> {
    const pending = await this.findFirstIncompleteLesson(
      courseId,
      studentId,
      lessonId ? { targetLessonId: lessonId, includeTargetLesson: true } : undefined,
    );
    if (!pending) return null;

    if (lessonId) {
      return `Vui lòng hoàn thành bài học "${pending.title}" (và các bài trước đó) trước khi làm bài kiểm tra này.`;
    }

    return `Vui lòng hoàn thành toàn bộ bài giảng trong khóa học trước khi làm bài kiểm tra (còn ${pending.remainingCount} bài chưa học, bắt đầu từ "${pending.title}").`;
  }

  /**
   * Helper: Kiểm tra quyền truy cập khóa học của học sinh (1 query trên fast-path)
   */
  private async ensureStudentEnrolled(courseId: string, studentId: string) {
    const enrollment = await this.prisma.courseEnrollment.findUnique({
      where: {
        courseId_studentId: {
          courseId,
          studentId,
        },
      },
      include: {
        course: {
          select: { teacherId: true, status: true },
        },
      },
    });

    if (enrollment && enrollment.course.status === 'ACTIVE') {
      return enrollment;
    }

    const [course, user] = await Promise.all([
      enrollment
        ? Promise.resolve(enrollment.course)
        : this.prisma.course.findUnique({
            where: { id: courseId },
            select: { teacherId: true, status: true },
          }),
      this.prisma.user.findUnique({
        where: { id: studentId },
        select: { role: true },
      }),
    ]);

    if (!course) {
      throw new NotFoundException('Khóa học không tồn tại.');
    }

    const isStaffOwner = user?.role === 'ADMIN' || course.teacherId === studentId;
    if (isStaffOwner) {
      return enrollment;
    }

    if (course.status !== 'ACTIVE') {
      throw new ForbiddenException('Khóa học hiện không hoạt động.');
    }

    if (!enrollment) {
      throw new ForbiddenException('Bạn chưa đăng ký tham gia khóa học này.');
    }

    return enrollment;
  }

  private async assertLessonInCourse(courseId: string, lessonId: string): Promise<void> {
    const lesson = await this.prisma.lesson.findFirst({
      where: { id: lessonId, chapter: { courseId } },
      select: { id: true },
    });
    if (!lesson) {
      throw new NotFoundException('Bài học không tồn tại trong khóa học này.');
    }
  }

  /**
   * 1. Lấy danh sách các bài tập / đề kiểm tra của khóa học (kèm bài của từng lesson)
   */
  async getStudentAssessments(courseId: string, studentId: string, lessonId?: string) {
    if (!UUID_REGEX.test(courseId)) {
      throw new BadRequestException('Mã ID khóa học không hợp lệ.');
    }
    await this.ensureStudentEnrolled(courseId, studentId);

    const whereClause: { courseId: string; lessonId?: string } = {
      courseId,
    };
    if (lessonId) {
      if (!UUID_REGEX.test(lessonId)) {
        throw new BadRequestException('Mã ID bài học không hợp lệ.');
      }
      whereClause.lessonId = lessonId;
    }

    const assessments = await this.prisma.assessment.findMany({
      where: whereClause,
      orderBy: [{ createdAt: 'asc' }],
      include: {
        lesson: {
          select: { id: true, title: true, sortOrder: true },
        },
        _count: {
          select: { questions: true, submissions: true, attemptDrafts: true },
        },
        submissions: {
          where: { studentId },
          orderBy: { attemptNumber: 'desc' },
          select: {
            id: true,
            attemptNumber: true,
            score: true,
            submittedAt: true,
          },
        },
      },
    });

    const now = new Date();
    const visibleItems: Array<{
      raw: (typeof assessments)[number];
      settings: ReturnType<CourseService['parseAssignSettings']>;
    }> = [];

    for (const a of assessments) {
      const settings = this.parseAssignSettings(a.assignSettings);
      const hasStudentActivity =
        a.submissions.length > 0 ||
        a._count.submissions > 0 ||
        a._count.attemptDrafts > 0;

      if (
        this.isUnpublishedDraft({
          startDate: a.startDate,
          dueDate: a.dueDate,
          settings,
          hasStudentActivity,
        })
      ) {
        continue;
      }
      if (
        settings?.targetType === 'CUSTOM' &&
        a.submissions.length === 0 &&
        !settings.selectedStudentIds.includes(studentId)
      ) {
        continue;
      }
      visibleItems.push({ raw: a, settings });
    }

    return visibleItems.map(({ raw: a, settings }) => {
      const submissions = a.submissions || [];
      const canShowScore = this.resolveCanShowScore(settings, a.dueDate, now);
      const bestScore = canShowScore
        ? submissions.reduce<number | null>((max, s) => {
            if (s.score === null) return max;
            return max === null ? s.score : Math.max(max, s.score);
          }, null)
        : null;

      return {
        id: a.id,
        courseId: a.courseId,
        lessonId: a.lessonId,
        lessonTitle: a.lesson?.title || null,
        title: a.title,
        type: a.type,
        durationMinutes: a.durationMinutes,
        startDate: a.startDate,
        dueDate: a.dueDate,
        totalQuestions: a._count.questions,
        submissionsCount: submissions.length,
        maxAttempts: settings?.maxAttempts ?? null,
        bestScore,
        latestSubmission: submissions[0]
          ? {
              ...submissions[0],
              score: canShowScore ? submissions[0].score : null,
            }
          : null,
      };
    });
  }

  private async assertStudentCanAccessAssessment(params: {
    assessment: {
      id: string;
      startDate: Date | null;
      dueDate: Date | null;
      assignSettings: unknown;
    };
    studentId: string;
    hasKnownActivity?: boolean;
  }) {
    const { assessment, studentId } = params;
    const assignSettings = this.parseAssignSettings(assessment.assignSettings);

    if (
      assignSettings?.targetType === 'CUSTOM' &&
      !assignSettings.selectedStudentIds.includes(studentId)
    ) {
      throw new ForbiddenException(
        'Bạn không nằm trong danh sách học sinh được giao bài kiểm tra này.',
      );
    }

    const mightBeDraft =
      assignSettings?.isPublished === false ||
      (!assessment.startDate &&
        !assessment.dueDate &&
        assignSettings?.isPublished !== true);

    if (mightBeDraft) {
      let hasGlobalActivity = Boolean(params.hasKnownActivity);
      if (!hasGlobalActivity) {
        const [anySub, anyDraft] = await Promise.all([
          this.prisma.assessmentSubmission.findFirst({
            where: { assessmentId: assessment.id },
            select: { id: true },
          }),
          this.prisma.assessmentAttemptDraft.findFirst({
            where: { assessmentId: assessment.id },
            select: { id: true },
          }),
        ]);
        hasGlobalActivity = Boolean(anySub || anyDraft);
      }

      if (
        this.isUnpublishedDraft({
          startDate: assessment.startDate,
          dueDate: assessment.dueDate,
          settings: assignSettings,
          hasStudentActivity: hasGlobalActivity,
        })
      ) {
        throw new ForbiddenException(
          'Bài kiểm tra hiện đang ở trạng thái bản nháp, chưa được giảng viên công bố.',
        );
      }
    }

    return assignSettings;
  }

  private assertExamTimerValid(params: {
    durationMinutes: number | null;
    existingDraft: { startedAt: Date; attemptNumber: number } | null;
    attemptNumber: number;
    nowMs: number;
    missingDraftMessage: string;
    expiredMessage: string;
  }): boolean {
    const isSameAttempt = Boolean(
      params.existingDraft &&
        params.existingDraft.attemptNumber === params.attemptNumber,
    );

    if (params.durationMinutes && params.durationMinutes > 0) {
      if (!isSameAttempt || !params.existingDraft) {
        throw new ForbiddenException(params.missingDraftMessage);
      }
      const deadlineMs =
        params.existingDraft.startedAt.getTime() +
        params.durationMinutes * 60_000 +
        EXAM_TIMER_GRACE_MS;
      if (params.nowMs > deadlineMs) {
        throw new ForbiddenException(params.expiredMessage);
      }
    }

    return isSameAttempt;
  }

  private isUnpublishedDraft(params: {
    startDate: Date | null;
    dueDate: Date | null;
    settings: { isPublished?: boolean } | null;
    hasStudentActivity: boolean;
  }): boolean {
    if (params.hasStudentActivity) return false;
    const hasSchedule = Boolean(params.startDate || params.dueDate);
    if (params.settings?.isPublished === false) return true;
    return !hasSchedule && params.settings?.isPublished !== true;
  }

  private resolveCanShowScore(
    settings: { showScoreImmediately: boolean } | null,
    dueDate: Date | null,
    now = new Date(),
  ): boolean {
    if (!settings || settings.showScoreImmediately) return true;
    return dueDate ? now >= dueDate : false;
  }

  private parseAssignSettings(raw: unknown): {
    targetType: 'ALL' | 'CUSTOM';
    selectedStudentIds: string[];
    shuffleQuestions: boolean;
    shuffleOptions: boolean;
    showScoreImmediately: boolean;
    showSolution: 'IMMEDIATELY' | 'AFTER_DEADLINE' | 'NEVER';
    maxAttempts: number | null;
    enableAntiCheat: boolean;
    isPublished?: boolean;
  } | null {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return null;
    }
    const obj = raw as Record<string, unknown>;
    const rawAttempts = Number(obj.maxAttempts);
    const maxAttempts =
      Number.isFinite(rawAttempts) && rawAttempts >= 1 && rawAttempts < 999
        ? Math.floor(rawAttempts)
        : null;
    const showSolution =
      obj.showSolution === 'AFTER_DEADLINE' || obj.showSolution === 'NEVER'
        ? obj.showSolution
        : 'IMMEDIATELY';
    return {
      targetType: obj.targetType === 'CUSTOM' ? 'CUSTOM' : 'ALL',
      selectedStudentIds: Array.isArray(obj.selectedStudentIds)
        ? obj.selectedStudentIds.filter((id): id is string => typeof id === 'string')
        : [],
      shuffleQuestions:
        typeof obj.shuffleQuestions === 'boolean' ? obj.shuffleQuestions : false,
      shuffleOptions:
        typeof obj.shuffleOptions === 'boolean' ? obj.shuffleOptions : false,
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

  private computeServerRemainingSeconds(
    durationMinutes: number | null,
    dueDate: Date | null,
    startedAt: Date,
  ): number | null {
    const nowMs = Date.now();
    const dueRemaining =
      dueDate !== null
        ? Math.max(0, Math.floor((dueDate.getTime() - nowMs) / 1000))
        : null;

    if (durationMinutes && durationMinutes > 0) {
      const elapsed = Math.max(0, Math.floor((nowMs - startedAt.getTime()) / 1000));
      const durationRemaining = Math.max(0, durationMinutes * 60 - elapsed);
      return dueRemaining !== null
        ? Math.min(durationRemaining, dueRemaining)
        : durationRemaining;
    }
    return dueRemaining;
  }

  private sanitizeViolationLogs(
    rawLogs: unknown,
  ): Array<{ type: 'TAB_SWITCH' | 'FULLSCREEN_EXIT'; timestamp: string; detail?: string }> {
    if (!Array.isArray(rawLogs)) return [];
    return rawLogs
      .filter(
        (item): item is Record<string, unknown> =>
          Boolean(item && typeof item === 'object' && !Array.isArray(item)),
      )
      .slice(-200)
      .map((item) => ({
        type:
          item.type === 'FULLSCREEN_EXIT'
            ? ('FULLSCREEN_EXIT' as const)
            : ('TAB_SWITCH' as const),
        timestamp:
          typeof item.timestamp === 'string' && item.timestamp.trim()
            ? item.timestamp
            : new Date().toISOString(),
        ...(typeof item.detail === 'string' && item.detail.trim()
          ? { detail: item.detail.trim().slice(0, 200) }
          : {}),
      }));
  }

  private mergeViolationLogs(
    existingRaw: unknown,
    incomingRaw: unknown,
  ): Array<{ type: 'TAB_SWITCH' | 'FULLSCREEN_EXIT'; timestamp: string; detail?: string }> {
    const existing = this.sanitizeViolationLogs(existingRaw);
    const incoming = this.sanitizeViolationLogs(incomingRaw);
    const seen = new Set<string>();
    const combined: Array<{
      type: 'TAB_SWITCH' | 'FULLSCREEN_EXIT';
      timestamp: string;
      detail?: string;
    }> = [];
    const appendUnique = (
      list: Array<{ type: 'TAB_SWITCH' | 'FULLSCREEN_EXIT'; timestamp: string; detail?: string }>,
    ) => {
      for (const item of list) {
        const key = `${item.type}|${item.timestamp}|${item.detail || ''}`;
        if (seen.has(key)) continue;
        seen.add(key);
        combined.push(item);
      }
    };
    appendUnique(existing);
    appendUnique(incoming);
    return combined.slice(-200);
  }

  private reconcileAntiCheatMetrics(
    existingDraft: {
      tabSwitchCount: number;
      fullscreenExitCount: number;
      violationLogs: unknown;
    } | null,
    isSameAttempt: boolean,
    incomingAntiCheat?: {
      tabSwitchCount?: number;
      fullscreenExitCount?: number;
      violationLogs?: unknown;
    },
  ) {
    const tabSwitchCount = Math.max(
      isSameAttempt && existingDraft ? existingDraft.tabSwitchCount : 0,
      Math.max(0, Math.floor(Number(incomingAntiCheat?.tabSwitchCount) || 0)),
    );
    const fullscreenExitCount = Math.max(
      isSameAttempt && existingDraft ? existingDraft.fullscreenExitCount : 0,
      Math.max(0, Math.floor(Number(incomingAntiCheat?.fullscreenExitCount) || 0)),
    );
    const violationLogs = this.mergeViolationLogs(
      isSameAttempt && existingDraft ? existingDraft.violationLogs : [],
      incomingAntiCheat?.violationLogs ?? [],
    );
    return { tabSwitchCount, fullscreenExitCount, violationLogs };
  }

  private restoreOrderedQuestions<
    T extends { id: string; options: Array<{ id: string }> },
  >(questions: T[], savedOrderRaw: unknown): T[] {
    if (!Array.isArray(savedOrderRaw) || savedOrderRaw.length === 0) {
      return questions;
    }
    const savedOrder = savedOrderRaw as Array<{
      questionId?: string;
      optionIds?: string[];
    }>;
    const qMap = new Map(questions.map((q) => [q.id, q]));
    const restored: T[] = [];
    const seenQ = new Set<string>();

    for (const entry of savedOrder) {
      if (!entry?.questionId || seenQ.has(entry.questionId)) continue;
      const qObj = qMap.get(entry.questionId);
      if (!qObj) continue;
      seenQ.add(qObj.id);

      if (Array.isArray(entry.optionIds) && entry.optionIds.length > 0) {
        const optMap = new Map(qObj.options.map((o) => [o.id, o]));
        const seenOptIds = new Set<string>();
        const orderedOpts: typeof qObj.options = [];
        for (const oId of entry.optionIds) {
          if (seenOptIds.has(oId)) continue;
          const opt = optMap.get(oId);
          if (opt) {
            seenOptIds.add(oId);
            orderedOpts.push(opt);
          }
        }
        for (const opt of qObj.options) {
          if (!seenOptIds.has(opt.id)) orderedOpts.push(opt);
        }
        restored.push({ ...qObj, options: orderedOpts });
      } else {
        restored.push(qObj);
      }
    }

    for (const qObj of questions) {
      if (!seenQ.has(qObj.id)) restored.push(qObj);
    }
    return restored;
  }

  private shuffleItems<T>(items: T[]): T[] {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = randomInt(0, i + 1);
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  private validateAssessmentSchedule(
    startDate: Date | null,
    dueDate: Date | null,
    submitGraceMs = 0,
  ): void {
    const now = new Date();
    if (startDate && now < startDate) {
      throw new ForbiddenException(
        `Bài kiểm tra chưa đến thời gian mở (mở lúc ${startDate.toLocaleString('vi-VN')}).`,
      );
    }
    if (dueDate && now.getTime() > dueDate.getTime() + submitGraceMs) {
      throw new ForbiddenException(
        `Bài kiểm tra đã quá hạn làm bài (hạn chót ${dueDate.toLocaleString('vi-VN')}).`,
      );
    }
  }

  /**
   * 1b. Lấy thông tin tổng quan & quy định bài thi cho màn hình chờ chuẩn bị (không tạo nháp hay tính giờ)
   */
  async getAssessmentOverview(courseId: string, assessmentId: string, studentId: string) {
    if (!UUID_REGEX.test(courseId) || !UUID_REGEX.test(assessmentId)) {
      throw new BadRequestException('Mã ID không hợp lệ.');
    }
    await this.ensureStudentEnrolled(courseId, studentId);

    const [assessment, submissions, existingDraft] = await Promise.all([
      this.prisma.assessment.findFirst({
        where: { id: assessmentId, courseId },
        include: {
          lesson: {
            select: { id: true, title: true },
          },
          course: {
            select: {
              id: true,
              title: true,
              grade: true,
              teacher: {
                select: { id: true, fullName: true },
              },
            },
          },
          questions: {
            select: { id: true, type: true, score: true },
          },
          _count: {
            select: { submissions: true, attemptDrafts: true },
          },
        },
      }),
      this.prisma.assessmentSubmission.findMany({
        where: { assessmentId, studentId },
        orderBy: { attemptNumber: 'desc' },
        select: {
          id: true,
          attemptNumber: true,
          score: true,
          submittedAt: true,
          createdAt: true,
        },
      }),
      this.prisma.assessmentAttemptDraft.findUnique({
        where: { assessmentId_studentId: { assessmentId, studentId } },
        select: {
          attemptNumber: true,
          startedAt: true,
          updatedAt: true,
        },
      }),
    ]);

    if (!assessment) {
      throw new NotFoundException('Đề thi hoặc bài kiểm tra không tồn tại.');
    }

    const assignSettings = this.parseAssignSettings(assessment.assignSettings);
    const hasGlobalActivity =
      submissions.length > 0 ||
      Boolean(existingDraft) ||
      assessment._count.submissions > 0 ||
      assessment._count.attemptDrafts > 0;
    const isDraft = this.isUnpublishedDraft({
      startDate: assessment.startDate,
      dueDate: assessment.dueDate,
      settings: assignSettings,
      hasStudentActivity: hasGlobalActivity,
    });

    const now = new Date();
    const isNotStartedYet = Boolean(assessment.startDate && now < assessment.startDate);
    const isPastDue = Boolean(assessment.dueDate && now > assessment.dueDate);
    const notTargeted = Boolean(
      assignSettings?.targetType === 'CUSTOM' &&
        !assignSettings.selectedStudentIds.includes(studentId),
    );
    const maxAttempts = assignSettings?.maxAttempts ?? null;
    const isOutOfAttempts = Boolean(maxAttempts && submissions.length >= maxAttempts);
    const hasQuestions = assessment.questions.length > 0;

    let blockedReason: string | null = null;
    if (isDraft) {
      blockedReason = 'Bài kiểm tra hiện đang ở trạng thái bản nháp, chưa được giảng viên công bố.';
    } else if (notTargeted) {
      blockedReason = 'Bạn không nằm trong danh sách học sinh được giao bài kiểm tra này.';
    } else if (!hasQuestions) {
      blockedReason = 'Đề thi hiện chưa có câu hỏi nào. Vui lòng quay lại sau.';
    } else if (isNotStartedYet && assessment.startDate) {
      blockedReason = `Bài kiểm tra chưa đến thời gian mở (mở lúc ${assessment.startDate.toLocaleString('vi-VN')}).`;
    } else if (isPastDue && assessment.dueDate) {
      blockedReason = `Bài kiểm tra đã quá hạn nộp bài (hạn chót ${assessment.dueDate.toLocaleString('vi-VN')}).`;
    } else if (isOutOfAttempts && maxAttempts) {
      blockedReason = `Bạn đã sử dụng hết ${maxAttempts} lượt làm bài cho bài kiểm tra này.`;
    } else {
      blockedReason = await this.resolveAssessmentPrerequisiteBlocker(
        courseId,
        assessment.lessonId,
        studentId,
      );
    }

    const nextAttemptNumber = submissions.length + 1;
    const hasActiveDraft = Boolean(
      !blockedReason &&
        existingDraft &&
        existingDraft.attemptNumber === nextAttemptNumber,
    );

    const canShowScore = this.resolveCanShowScore(
      assignSettings,
      assessment.dueDate,
      now,
    );

    let scoreSum = 0;
    let multipleChoiceCount = 0;
    let essayCount = 0;
    for (const q of assessment.questions) {
      scoreSum += q.score || 0;
      if (q.type === 'TEXT') {
        essayCount += 1;
      } else {
        multipleChoiceCount += 1;
      }
    }
    const rawScoreSum = Math.round(scoreSum * 100) / 100;

    return {
      assessment: {
        id: assessment.id,
        title: assessment.title,
        type: assessment.type,
        durationMinutes: assessment.durationMinutes,
        startDate: assessment.startDate,
        dueDate: assessment.dueDate,
        totalQuestions: assessment.questions.length,
        multipleChoiceCount,
        essayCount,
        totalScore: rawScoreSum > 0 ? rawScoreSum : assessment.questions.length,
      },
      course: {
        id: assessment.course.id,
        title: assessment.course.title,
        grade: assessment.course.grade,
        teacherName: assessment.course.teacher?.fullName || null,
      },
      lesson: assessment.lesson,
      settings: {
        maxAttempts,
        shuffleQuestions: assignSettings?.shuffleQuestions ?? false,
        shuffleOptions: assignSettings?.shuffleOptions ?? false,
        showScoreImmediately: assignSettings?.showScoreImmediately ?? true,
        showSolution: assignSettings?.showSolution ?? 'IMMEDIATELY',
        enableAntiCheat: assignSettings?.enableAntiCheat ?? false,
      },
      studentState: {
        submissionsCount: submissions.length,
        nextAttemptNumber,
        hasActiveDraft,
        activeDraftStartedAt: hasActiveDraft ? existingDraft?.startedAt ?? null : null,
        canTake: !blockedReason,
        blockedReason,
        canShowScore,
        submissions: submissions.map((s) => ({
          id: s.id,
          attemptNumber: s.attemptNumber,
          score: canShowScore ? s.score : null,
          submittedAt: s.submittedAt || s.createdAt,
        })),
      },
    };
  }

  /**
   * 2. Lấy dữ liệu đề thi để học sinh làm bài thi trực tuyến (BẢO MẬT: Ẩn isCorrect, solutionText, solutionFileUrl)
   */
  async getAssessmentForTake(courseId: string, assessmentId: string, studentId: string) {
    if (!UUID_REGEX.test(courseId) || !UUID_REGEX.test(assessmentId)) {
      throw new BadRequestException('Mã ID không hợp lệ.');
    }
    await this.ensureStudentEnrolled(courseId, studentId);

    const [assessment, previousSubmissionsCount, existingDraft] = await Promise.all([
      this.prisma.assessment.findFirst({
        where: {
          id: assessmentId,
          courseId,
        },
        include: {
          lesson: {
            select: { id: true, title: true },
          },
          course: {
            select: { id: true, title: true, grade: true },
          },
          questions: {
            orderBy: { sortOrder: 'asc' },
            select: {
              id: true,
              content: true,
              imageUrl: true,
              type: true,
              score: true,
              sortOrder: true,
              options: {
                orderBy: { sortOrder: 'asc' },
                select: {
                  id: true,
                  content: true,
                  imageUrl: true,
                  sortOrder: true,
                },
              },
            },
          },
        },
      }),
      this.prisma.assessmentSubmission.count({
        where: { assessmentId, studentId },
      }),
      this.prisma.assessmentAttemptDraft.findUnique({
        where: { assessmentId_studentId: { assessmentId, studentId } },
      }),
    ]);

    if (!assessment) {
      throw new NotFoundException('Đề thi hoặc bài kiểm tra không tồn tại.');
    }

    const assignSettings = await this.assertStudentCanAccessAssessment({
      assessment,
      studentId,
      hasKnownActivity: previousSubmissionsCount > 0 || Boolean(existingDraft),
    });

    if (
      assignSettings?.maxAttempts &&
      previousSubmissionsCount >= assignSettings.maxAttempts
    ) {
      throw new ForbiddenException(
        `Bạn đã dùng hết ${assignSettings.maxAttempts} lượt làm bài cho bài kiểm tra này.`,
      );
    }

    this.validateAssessmentSchedule(assessment.startDate, assessment.dueDate);

    const prerequisiteBlocker = await this.resolveAssessmentPrerequisiteBlocker(
      courseId,
      assessment.lessonId,
      studentId,
    );
    if (prerequisiteBlocker) {
      throw new ForbiddenException(prerequisiteBlocker);
    }

    const attemptNumber = previousSubmissionsCount + 1;
    const isResumingDraft = Boolean(
      existingDraft && existingDraft.attemptNumber === attemptNumber,
    );

    let preparedQuestions = assessment.questions;
    let startedAt = new Date();
    let draftPayload: {
      answers: Record<string, unknown>;
      flaggedQuestionIds: string[];
      tabSwitchCount: number;
      fullscreenExitCount: number;
      violationLogs: Array<{
        type: 'TAB_SWITCH' | 'FULLSCREEN_EXIT';
        timestamp: string;
        detail?: string;
      }>;
      updatedAt: string;
    } | null = null;

    if (isResumingDraft && existingDraft) {
      startedAt = existingDraft.startedAt;
      preparedQuestions = this.restoreOrderedQuestions(
        assessment.questions,
        existingDraft.questionOrder,
      );

      draftPayload = {
        answers:
          existingDraft.answers &&
          typeof existingDraft.answers === 'object' &&
          !Array.isArray(existingDraft.answers)
            ? (existingDraft.answers as Record<string, unknown>)
            : {},
        flaggedQuestionIds: Array.isArray(existingDraft.flaggedQuestionIds)
          ? existingDraft.flaggedQuestionIds.filter(
              (id): id is string => typeof id === 'string',
            )
          : [],
        tabSwitchCount: existingDraft.tabSwitchCount ?? 0,
        fullscreenExitCount: existingDraft.fullscreenExitCount ?? 0,
        violationLogs: this.sanitizeViolationLogs(existingDraft.violationLogs),
        updatedAt: existingDraft.updatedAt.toISOString(),
      };
    } else {
      preparedQuestions = assessment.questions.map((q) => ({
        ...q,
        options:
          assignSettings?.shuffleOptions && q.type !== 'TRUE_FALSE' && q.type !== 'TEXT'
            ? this.shuffleItems(q.options)
            : q.options,
      }));

      if (assignSettings?.shuffleQuestions) {
        preparedQuestions = this.shuffleItems(preparedQuestions);
      }

      const questionOrder = preparedQuestions.map((q) => ({
        questionId: q.id,
        optionIds: q.options.map((o) => o.id),
      }));

      const savedDraft = await this.prisma.assessmentAttemptDraft.upsert({
        where: { assessmentId_studentId: { assessmentId, studentId } },
        create: {
          assessmentId,
          studentId,
          attemptNumber,
          startedAt,
          questionOrder: questionOrder as Prisma.InputJsonValue,
          answers: {} as Prisma.InputJsonValue,
          flaggedQuestionIds: [] as Prisma.InputJsonValue,
          tabSwitchCount: 0,
          fullscreenExitCount: 0,
          violationLogs: [] as Prisma.InputJsonValue,
        },
        update: {
          attemptNumber,
          startedAt,
          questionOrder: questionOrder as Prisma.InputJsonValue,
          answers: {} as Prisma.InputJsonValue,
          flaggedQuestionIds: [] as Prisma.InputJsonValue,
          tabSwitchCount: 0,
          fullscreenExitCount: 0,
          violationLogs: [] as Prisma.InputJsonValue,
        },
      });
      startedAt = savedDraft.startedAt;
    }

    const enableAntiCheat =
      assignSettings?.enableAntiCheat ?? assessment.type === 'EXAM';
    const serverRemainingSeconds = this.computeServerRemainingSeconds(
      assessment.durationMinutes,
      assessment.dueDate,
      startedAt,
    );

    return {
      assessment: {
        id: assessment.id,
        courseId: assessment.courseId,
        courseTitle: assessment.course.title,
        courseGrade: assessment.course.grade,
        lessonId: assessment.lessonId,
        lessonTitle: assessment.lesson?.title || null,
        title: assessment.title,
        type: assessment.type,
        durationMinutes: assessment.durationMinutes,
        startDate: assessment.startDate,
        dueDate: assessment.dueDate,
        totalQuestions: assessment.questions.length,
        attemptNumber,
        maxAttempts: assignSettings?.maxAttempts ?? null,
        enableAntiCheat,
        serverStartedAt: startedAt.toISOString(),
        serverRemainingSeconds,
      },
      questions: preparedQuestions,
      draft: draftPayload,
    };
  }

  /**
   * 2.1 Tự động lưu nháp bài làm và nhật ký giám sát thi lên server
   */
  async saveAssessmentDraft(
    courseId: string,
    assessmentId: string,
    studentId: string,
    payload: {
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
  ) {
    if (!UUID_REGEX.test(courseId) || !UUID_REGEX.test(assessmentId)) {
      throw new BadRequestException('Mã ID không hợp lệ.');
    }
    await this.ensureStudentEnrolled(courseId, studentId);

    const [assessment, previousSubmissionsCount, existingDraft] = await Promise.all([
      this.prisma.assessment.findFirst({
        where: { id: assessmentId, courseId },
        select: {
          id: true,
          durationMinutes: true,
          startDate: true,
          dueDate: true,
          assignSettings: true,
        },
      }),
      this.prisma.assessmentSubmission.count({
        where: { assessmentId, studentId },
      }),
      this.prisma.assessmentAttemptDraft.findUnique({
        where: { assessmentId_studentId: { assessmentId, studentId } },
      }),
    ]);

    if (!assessment) {
      throw new NotFoundException('Không tìm thấy bài kiểm tra.');
    }

    const assignSettings = await this.assertStudentCanAccessAssessment({
      assessment,
      studentId,
      hasKnownActivity: previousSubmissionsCount > 0 || Boolean(existingDraft),
    });
    if (
      assignSettings?.maxAttempts &&
      previousSubmissionsCount >= assignSettings.maxAttempts
    ) {
      throw new ForbiddenException('Đã hết lượt làm bài cho bài kiểm tra này.');
    }

    this.validateAssessmentSchedule(assessment.startDate, assessment.dueDate, 60_000);

    const attemptNumber = previousSubmissionsCount + 1;
    const isSameAttempt = this.assertExamTimerValid({
      durationMinutes: assessment.durationMinutes,
      existingDraft,
      attemptNumber,
      nowMs: Date.now(),
      missingDraftMessage: 'Vui lòng mở phòng thi chính thức trước khi lưu bài làm.',
      expiredMessage: 'Đã hết thời gian làm bài cho phép.',
    });

    const {
      tabSwitchCount: nextTabSwitchCount,
      fullscreenExitCount: nextFullscreenExitCount,
      violationLogs: mergedLogs,
    } = this.reconcileAntiCheatMetrics(existingDraft, isSameAttempt, payload?.antiCheat);

    const sanitizedFlags = Array.isArray(payload?.flaggedQuestionIds)
      ? Array.from(
          new Set(
            payload.flaggedQuestionIds.filter((id): id is string => typeof id === 'string'),
          ),
        )
      : isSameAttempt && existingDraft && Array.isArray(existingDraft.flaggedQuestionIds)
        ? existingDraft.flaggedQuestionIds
        : [];

    const nextAnswers =
      payload?.answers && typeof payload.answers === 'object' && !Array.isArray(payload.answers)
        ? payload.answers
        : isSameAttempt && existingDraft?.answers
          ? existingDraft.answers
          : {};

    const saved = await this.prisma.assessmentAttemptDraft.upsert({
      where: { assessmentId_studentId: { assessmentId, studentId } },
      create: {
        assessmentId,
        studentId,
        attemptNumber,
        answers: nextAnswers as Prisma.InputJsonValue,
        flaggedQuestionIds: sanitizedFlags as Prisma.InputJsonValue,
        tabSwitchCount: nextTabSwitchCount,
        fullscreenExitCount: nextFullscreenExitCount,
        violationLogs: mergedLogs as Prisma.InputJsonValue,
      },
      update: {
        attemptNumber,
        answers: nextAnswers as Prisma.InputJsonValue,
        flaggedQuestionIds: sanitizedFlags as Prisma.InputJsonValue,
        tabSwitchCount: nextTabSwitchCount,
        fullscreenExitCount: nextFullscreenExitCount,
        violationLogs: mergedLogs as Prisma.InputJsonValue,
      },
    });

    const serverRemainingSeconds = this.computeServerRemainingSeconds(
      assessment.durationMinutes,
      assessment.dueDate,
      saved.startedAt,
    );

    return {
      savedAt: saved.updatedAt.toISOString(),
      serverRemainingSeconds,
      tabSwitchCount: saved.tabSwitchCount,
      fullscreenExitCount: saved.fullscreenExitCount,
    };
  }

  /**
   * 3. Học sinh nộp bài thi - Chấm điểm tự động và lưu lịch sử
   */
  async submitAssessment(
    courseId: string,
    assessmentId: string,
    studentId: string,
    data: {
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
  ) {
    if (!UUID_REGEX.test(courseId) || !UUID_REGEX.test(assessmentId)) {
      throw new BadRequestException('Mã ID không hợp lệ.');
    }
    await this.ensureStudentEnrolled(courseId, studentId);

    const assessment = await this.prisma.assessment.findFirst({
      where: { id: assessmentId, courseId },
      include: {
        course: {
          select: { id: true, title: true, teacherId: true },
        },
        questions: {
          orderBy: { sortOrder: 'asc' },
          include: {
            options: true,
          },
        },
      },
    });

    if (!assessment) {
      throw new NotFoundException('Đề thi không tồn tại trong khóa học này.');
    }

    const assignSettings = await this.assertStudentCanAccessAssessment({
      assessment,
      studentId,
    });

    this.validateAssessmentSchedule(assessment.startDate, assessment.dueDate, 30_000);

    const prerequisiteBlocker = await this.resolveAssessmentPrerequisiteBlocker(
      courseId,
      assessment.lessonId,
      studentId,
    );
    if (prerequisiteBlocker) {
      throw new ForbiddenException(prerequisiteBlocker);
    }

    const {
      submissionAnswersData,
      finalScore,
      correctCount,
      wrongCount,
      skippedCount,
    } = this.gradeAssessmentAnswers(assessment.questions, data?.answers);

    const now = new Date();

    let submission: { id: string };
    let nextAttemptNumber: number;
    try {
      const txResult = await this.prisma.$transaction(
        async (tx) => {
          const [submissionCount, lastSubmission, existingDraft] = await Promise.all([
            tx.assessmentSubmission.count({
              where: { assessmentId, studentId },
            }),
            tx.assessmentSubmission.findFirst({
              where: { assessmentId, studentId },
              orderBy: { attemptNumber: 'desc' },
              select: { attemptNumber: true },
            }),
            tx.assessmentAttemptDraft.findUnique({
              where: { assessmentId_studentId: { assessmentId, studentId } },
            }),
          ]);
          if (
            assignSettings?.maxAttempts &&
            submissionCount >= assignSettings.maxAttempts
          ) {
            throw new ForbiddenException(
              `Bạn đã dùng hết ${assignSettings.maxAttempts} lượt làm bài cho bài kiểm tra này.`,
            );
          }

          const attemptNum = (lastSubmission?.attemptNumber ?? 0) + 1;
          const isMatchingDraft = this.assertExamTimerValid({
            durationMinutes: assessment.durationMinutes,
            existingDraft,
            attemptNumber: attemptNum,
            nowMs: now.getTime(),
            missingDraftMessage:
              'Phiên làm bài không hợp lệ. Vui lòng bắt đầu bài kiểm tra từ phòng thi.',
            expiredMessage: 'Đã hết thời gian làm bài theo quy định của đề thi.',
          });

          const {
            tabSwitchCount: finalTabSwitchCount,
            fullscreenExitCount: finalFullscreenExitCount,
            violationLogs: finalViolationLogs,
          } = this.reconcileAntiCheatMetrics(existingDraft, isMatchingDraft, data?.antiCheat);

          const createdSubmission = await tx.assessmentSubmission.create({
            data: {
              assessmentId,
              studentId,
              attemptNumber: attemptNum,
              score: finalScore,
              tabSwitchCount: finalTabSwitchCount,
              fullscreenExitCount: finalFullscreenExitCount,
              violationLogs: finalViolationLogs as Prisma.InputJsonValue,
              submittedAt: now,
              answers: {
                create: submissionAnswersData,
              },
            },
          });

          if (existingDraft) {
            await tx.assessmentAttemptDraft.delete({
              where: { id: existingDraft.id },
            });
          }

          // Nếu bài tập này gắn liền với 1 lesson và đạt >= 5.0, tự động đánh dấu hoàn thành lesson đó nếu chưa hoàn thành
          if (assessment.lessonId && finalScore >= 5.0) {
            await tx.lessonProgress.upsert({
              where: {
                studentId_lessonId: {
                  studentId,
                  lessonId: assessment.lessonId,
                },
              },
              create: {
                studentId,
                lessonId: assessment.lessonId,
                isCompleted: true,
                progressPercent: 100,
                completedAt: now,
              },
              update: {
                isCompleted: true,
                progressPercent: 100,
                completedAt: now,
              },
            });

            await this.syncCourseEnrollmentProgress(tx, courseId, studentId, now);
          }

          return { submission: createdSubmission, nextAttemptNumber: attemptNum };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
      submission = txResult.submission;
      nextAttemptNumber = txResult.nextAttemptNumber;
    } catch (err: unknown) {
      if (err instanceof ForbiddenException || err instanceof BadRequestException) {
        throw err;
      }
      const code = (err as { code?: string })?.code;
      if (code === 'P2002' || code === 'P2034') {
        throw new BadRequestException(
          'Bài nộp của bạn đang được xử lý hoặc lượt thi vừa xung đột. Vui lòng tải lại kết quả.',
        );
      }
      throw err;
    }

    await this.notifyTeacherOnSubmission({
      teacherId: assessment.course?.teacherId,
      studentId,
      assessmentId,
      assessmentTitle: assessment.title,
      courseTitle: assessment.course?.title,
      submissionId: submission.id,
      finalScore,
    });

    const canShowScoreNow =
      !assignSettings ||
      assignSettings.showScoreImmediately ||
      (assessment.dueDate ? now >= assessment.dueDate : false);

    return {
      submissionId: submission.id,
      attemptNumber: nextAttemptNumber,
      score: canShowScoreNow ? finalScore : null,
      showScoreImmediately: canShowScoreNow,
      totalQuestions: assessment.questions.length,
      correctCount: canShowScoreNow ? correctCount : 0,
      wrongCount: canShowScoreNow ? wrongCount : 0,
      skippedCount,
      submittedAt: now,
    };
  }

  private gradeAssessmentAnswers(
    questions: Array<{
      id: string;
      type: string;
      score: number;
      options: Array<{ id: string; isCorrect: boolean }>;
    }>,
    rawAnswers?: Array<{
      questionId: string;
      selectedOptionId?: string;
      selectedOptionIds?: string[];
      answerText?: string;
      answerImageUrl?: string;
    }>,
  ) {
    const userAnswersMap = new Map<
      string,
      {
        selectedOptionId?: string;
        selectedOptionIds?: string[];
        answerText?: string;
        answerImageUrl?: string;
      }
    >();
    if (Array.isArray(rawAnswers)) {
      for (const ans of rawAnswers) {
        if (ans?.questionId) {
          userAnswersMap.set(ans.questionId, {
            selectedOptionId: ans.selectedOptionId,
            selectedOptionIds: ans.selectedOptionIds,
            answerText: ans.answerText,
            answerImageUrl: ans.answerImageUrl,
          });
        }
      }
    }

    let totalRawPossibleScore = 0;
    let earnedRawScore = 0;
    let correctCount = 0;
    let wrongCount = 0;
    let skippedCount = 0;

    const submissionAnswersData: Array<{
      questionId: string;
      selectedOptionId: string | null;
      answerText: string | null;
      answerImageUrl: string | null;
      score: number;
    }> = [];

    for (const q of questions) {
      const qWeight = q.score > 0 ? q.score : 1;
      totalRawPossibleScore += qWeight;

      const userAns = userAnswersMap.get(q.id);
      let qScoreEarned = 0;
      let sanitizedSelectedOptionId: string | null = null;
      let sanitizedAnswerText: string | null = null;
      let sanitizedAnswerImageUrl: string | null = null;

      if (q.type === 'TEXT') {
        const trimmedText = userAns?.answerText?.trim() || null;
        const rawImage = userAns?.answerImageUrl?.trim() || '';
        const validImage =
          rawImage && (/^https?:\/\//i.test(rawImage) || rawImage.startsWith('/'))
            ? rawImage.slice(0, 500)
            : null;
        if (!trimmedText && !validImage) {
          skippedCount++;
        } else {
          sanitizedAnswerText = trimmedText;
          sanitizedAnswerImageUrl = validImage;
        }
      } else if (q.type === 'MULTIPLE_CHOICE') {
        const optionIdSet = new Set(q.options.map((opt) => opt.id));
        const rawIds = Array.isArray(userAns?.selectedOptionIds)
          ? userAns.selectedOptionIds
          : userAns?.selectedOptionId
            ? [userAns.selectedOptionId]
            : [];
        const validIds = Array.from(
          new Set(rawIds.filter((id) => typeof id === 'string' && optionIdSet.has(id))),
        );

        if (validIds.length === 0) {
          skippedCount++;
        } else {
          sanitizedSelectedOptionId = validIds[0];
          sanitizedAnswerText = JSON.stringify(validIds);
          const correctIds = q.options.filter((opt) => opt.isCorrect).map((opt) => opt.id);
          const validSet = new Set(validIds);
          const isExactMatch =
            correctIds.length > 0 &&
            validIds.length === correctIds.length &&
            correctIds.every((id) => validSet.has(id));
          if (isExactMatch) {
            qScoreEarned = qWeight;
            earnedRawScore += qWeight;
            correctCount++;
          } else {
            wrongCount++;
          }
        }
      } else {
        const rawSelectedOptionId = userAns?.selectedOptionId || null;
        if (!rawSelectedOptionId) {
          skippedCount++;
        } else {
          const matchingOption = q.options.find((opt) => opt.id === rawSelectedOptionId);
          if (matchingOption) {
            sanitizedSelectedOptionId = matchingOption.id;
            if (matchingOption.isCorrect) {
              qScoreEarned = qWeight;
              earnedRawScore += qWeight;
              correctCount++;
            } else {
              wrongCount++;
            }
          } else {
            skippedCount++;
          }
        }
      }

      submissionAnswersData.push({
        questionId: q.id,
        selectedOptionId: sanitizedSelectedOptionId,
        answerText: sanitizedAnswerText,
        answerImageUrl: sanitizedAnswerImageUrl,
        score: qScoreEarned,
      });
    }

    const finalScore =
      totalRawPossibleScore > 0
        ? Math.round((earnedRawScore / totalRawPossibleScore) * 10 * 10) / 10
        : 0;

    return {
      submissionAnswersData,
      finalScore,
      correctCount,
      wrongCount,
      skippedCount,
    };
  }

  private async notifyTeacherOnSubmission(params: {
    teacherId?: string;
    studentId: string;
    assessmentId: string;
    assessmentTitle: string;
    courseTitle?: string;
    submissionId: string;
    finalScore: number;
  }): Promise<void> {
    if (!params.teacherId || params.teacherId === params.studentId) {
      return;
    }
    try {
      const student = await this.prisma.user.findUnique({
        where: { id: params.studentId },
        select: { fullName: true },
      });
      const studentName = student?.fullName || 'Học sinh';
      const courseTitle = params.courseTitle || 'Khóa học';
      await this.notificationService.createNotification({
        userId: params.teacherId,
        title: 'Bài nộp kiểm tra mới',
        content: `Học sinh ${studentName} vừa nộp bài "${params.assessmentTitle}" trong khóa "${courseTitle}". Điểm tự động: ${params.finalScore}/10.`,
        targetUrl: `/lecturer/results?assessmentId=${params.assessmentId}&submissionId=${params.submissionId}`,
      });
    } catch {
      // Bỏ qua lỗi gửi notification để không làm gián đoạn nộp bài
    }
  }

  /**
   * 4. Xem kết quả chi tiết của lần thi (Đáp án đúng/sai, lời giải chi tiết, file viết tay)
   */
  async getAssessmentResult(
    courseId: string,
    assessmentId: string,
    submissionId: string,
    studentId: string,
  ) {
    if (!UUID_REGEX.test(courseId) || !UUID_REGEX.test(assessmentId) || !UUID_REGEX.test(submissionId)) {
      throw new BadRequestException('Mã ID không hợp lệ.');
    }
    await this.ensureStudentEnrolled(courseId, studentId);

    const submission = await this.prisma.assessmentSubmission.findFirst({
      where: {
        id: submissionId,
        assessmentId,
        assessment: {
          courseId,
        },
      },
      include: {
        assessment: {
          include: {
            course: {
              select: { id: true, title: true, grade: true, teacherId: true },
            },
            lesson: {
              select: { id: true, title: true },
            },
            questions: {
              orderBy: { sortOrder: 'asc' },
              include: {
                options: {
                  orderBy: { sortOrder: 'asc' },
                },
              },
            },
          },
        },
        answers: true,
      },
    });

    if (!submission) {
      throw new NotFoundException('Không tìm thấy kết quả bài thi.');
    }

    // Bảo mật: Chỉ học sinh sở hữu hoặc ADMIN / Giảng viên phụ trách mới được xem kết quả
    let isStaffViewer = false;
    if (submission.studentId !== studentId) {
      const user = await this.prisma.user.findUnique({
        where: { id: studentId },
        select: { role: true },
      });
      const isTeacherOfCourse =
        user?.role === 'TEACHER' && submission.assessment.course.teacherId === studentId;
      if (user?.role !== 'ADMIN' && !isTeacherOfCourse) {
        throw new ForbiddenException('Bạn không có quyền xem kết quả của học sinh khác.');
      }
      isStaffViewer = true;
    }

    const assignSettings = this.parseAssignSettings(submission.assessment.assignSettings);
    const now = new Date();
    const isPastDeadline = submission.assessment.dueDate
      ? now >= submission.assessment.dueDate
      : false;
    const canViewScore =
      isStaffViewer ||
      !assignSettings ||
      assignSettings.showScoreImmediately ||
      isPastDeadline;
    const canViewSolution =
      isStaffViewer ||
      !assignSettings ||
      assignSettings.showSolution === 'IMMEDIATELY' ||
      (assignSettings.showSolution === 'AFTER_DEADLINE' && isPastDeadline);

    const answersMap = new Map<string, (typeof submission.answers)[0]>();
    for (const ans of submission.answers) {
      answersMap.set(ans.questionId, ans);
    }

    let correctCount = 0;
    let wrongCount = 0;
    let skippedCount = 0;

    const detailedQuestions = submission.assessment.questions.map((q) => {
      const userAns = answersMap.get(q.id);
      const selectedOptionId = userAns?.selectedOptionId || null;
      const selectedOptionIds = this.parseSelectedOptionIds(
        selectedOptionId,
        userAns?.answerText,
        q.type,
      );
      const textAns = q.type === 'TEXT' ? userAns?.answerText || null : null;
      const answerImageUrl = q.type === 'TEXT' ? userAns?.answerImageUrl || null : null;
      const isAnswered =
        q.type === 'TEXT'
          ? Boolean(textAns?.trim() || answerImageUrl?.trim())
          : selectedOptionIds.length > 0;
      const scoreAwarded = userAns?.score ?? 0;
      const isCorrect =
        q.type === 'TEXT'
          ? scoreAwarded >= (q.score > 0 ? q.score : 1) - 0.001
          : scoreAwarded > 0;

      if (!isAnswered) {
        skippedCount++;
      } else if (isCorrect) {
        correctCount++;
      } else if (q.type !== 'TEXT') {
        wrongCount++;
      }

      return {
        id: q.id,
        content: q.content,
        imageUrl: q.imageUrl,
        type: q.type,
        score: q.score,
        scoreAwarded: canViewScore ? scoreAwarded : null,
        sortOrder: q.sortOrder,
        solutionText: canViewSolution ? q.solutionText : null,
        solutionFileUrl: canViewSolution ? q.solutionFileUrl : null,
        selectedOptionId,
        selectedOptionIds,
        answerText: textAns,
        answerImageUrl,
        isCorrect: canViewScore ? isCorrect : false,
        options: q.options.map((opt) => ({
          id: opt.id,
          content: opt.content,
          imageUrl: opt.imageUrl,
          isCorrect: canViewSolution ? opt.isCorrect : false,
          sortOrder: opt.sortOrder,
        })),
      };
    });

    return {
      submission: {
        id: submission.id,
        attemptNumber: submission.attemptNumber,
        score: canViewScore ? submission.score : null,
        feedback: submission.feedback || null,
        submittedAt: submission.submittedAt,
        createdAt: submission.createdAt,
        canViewScore,
        canViewSolution,
      },
      assessment: {
        id: submission.assessment.id,
        courseId: submission.assessment.courseId,
        courseTitle: submission.assessment.course.title,
        lessonId: submission.assessment.lessonId,
        lessonTitle: submission.assessment.lesson?.title || null,
        title: submission.assessment.title,
        type: submission.assessment.type,
        durationMinutes: submission.assessment.durationMinutes,
        totalQuestions: submission.assessment.questions.length,
        maxAttempts: assignSettings?.maxAttempts ?? null,
      },
      stats: {
        totalQuestions: submission.assessment.questions.length,
        correctCount: canViewScore ? correctCount : 0,
        wrongCount: canViewScore ? wrongCount : 0,
        skippedCount,
      },
      questions: detailedQuestions,
    };
  }

  /**
   * 5. Lịch sử các lần thi của học sinh cho bài kiểm tra này
   */
  async getAssessmentHistory(courseId: string, assessmentId: string, studentId: string) {
    if (!UUID_REGEX.test(courseId) || !UUID_REGEX.test(assessmentId)) {
      throw new BadRequestException('Mã ID không hợp lệ.');
    }
    await this.ensureStudentEnrolled(courseId, studentId);

    const [submissions, assessment] = await Promise.all([
      this.prisma.assessmentSubmission.findMany({
        where: {
          assessmentId,
          studentId,
        },
        orderBy: {
          attemptNumber: 'desc',
        },
        select: {
          id: true,
          attemptNumber: true,
          score: true,
          submittedAt: true,
          createdAt: true,
        },
      }),
      this.prisma.assessment.findFirst({
        where: { id: assessmentId, courseId },
        select: {
          id: true,
          title: true,
          type: true,
          durationMinutes: true,
          dueDate: true,
          assignSettings: true,
          _count: {
            select: { questions: true },
          },
        },
      }),
    ]);

    const assignSettings = assessment
      ? this.parseAssignSettings(assessment.assignSettings)
      : null;
    const canShowScore = assessment
      ? this.resolveCanShowScore(assignSettings, assessment.dueDate)
      : false;

    return {
      assessment: assessment
        ? {
            id: assessment.id,
            title: assessment.title,
            type: assessment.type,
            durationMinutes: assessment.durationMinutes,
            totalQuestions: assessment._count.questions,
            canShowScore,
          }
        : null,
      history: submissions.map((s) => ({
        ...s,
        score: canShowScore ? s.score : null,
      })),
    };
  }

  /**
   * Bước 4.1: Lấy danh sách thảo luận / hỏi đáp Q&A của bài học
   */
  async getLessonComments(courseId: string, lessonId: string) {
    const [lesson, comments] = await Promise.all([
      this.prisma.lesson.findFirst({
        where: { id: lessonId, chapter: { courseId, course: { status: 'ACTIVE' } } },
        select: { id: true, title: true },
      }),
      this.prisma.comment.findMany({
        where: {
          lessonId,
          parentId: null,
        },
        orderBy: [
          { isPinned: 'desc' },
          { createdAt: 'desc' },
        ],
        include: {
          user: {
            select: {
              id: true,
              fullName: true,
              avatarUrl: true,
              role: true,
            },
          },
          replies: {
            orderBy: [
              { isPinned: 'desc' },
              { createdAt: 'asc' },
            ],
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
          },
        },
      }),
    ]);

    if (!lesson) {
      throw new NotFoundException('Không tìm thấy bài học hoặc bài học không thuộc khóa học này.');
    }

    const totalQuestions = comments.length;

    // Helper tính mốc thời gian để sắp xếp ưu tiên:
    // Nếu câu hỏi có câu trả lời từ Giảng viên/Quản trị viên, lấy thời điểm trả lời mới nhất của Giảng viên.
    // Ngược lại, lấy thời điểm tạo câu hỏi gốc.
    const parseTime = (dateVal: string | Date | undefined | null): number => {
      if (!dateVal) return 0;
      const t = new Date(dateVal).getTime();
      return isNaN(t) ? 0 : t;
    };

    const getCommentSortTime = (c: (typeof comments)[0]): number => {
      const teacherReplies = (c.replies || []).filter(
        (r) => r.user?.role === 'TEACHER' || r.user?.role === 'ADMIN',
      );
      if (teacherReplies.length > 0) {
        const latestTeacherTime = Math.max(
          ...teacherReplies.map((r) => parseTime(r.createdAt)),
        );
        return Math.max(parseTime(c.createdAt), latestTeacherTime);
      }
      return parseTime(c.createdAt);
    };

    const sortTimeMap = new Map<string, number>();
    for (const c of comments) {
      sortTimeMap.set(c.id, getCommentSortTime(c));
    }

    const sortedComments = [...comments].sort((a, b) => {
      // 1. Ưu tiên bài thảo luận được ghim lên đầu
      if (a.isPinned && !b.isPinned) return -1;
      if (!a.isPinned && b.isPinned) return 1;

      // 2. Ưu tiên câu hỏi giảng viên mới vừa trả lời (hoặc câu hỏi mới đặt)
      const timeA = sortTimeMap.get(a.id) ?? 0;
      const timeB = sortTimeMap.get(b.id) ?? 0;
      if (timeB !== timeA) {
        return timeB - timeA;
      }

      // 3. Cuối cùng sắp theo thời điểm tạo câu hỏi
      return parseTime(b.createdAt) - parseTime(a.createdAt);
    });

    return {
      lessonId,
      lessonTitle: lesson.title,
      totalQuestions,
      comments: sortedComments.map((c) => ({
        ...c,
        replyCount: c.replies.length,
      })),
    };
  }

  /**
   * Bước 4.1: Đặt câu hỏi mới hoặc phản hồi phân cấp (Nested Reply) kèm videoTimestamp
   */
  async createLessonComment(
    courseId: string,
    lessonId: string,
    userId: string,
    userRole: string,
    dto: { content: string; parentId?: string; videoTimestamp?: number | null },
  ) {
    if (!dto.content || !dto.content.trim()) {
      throw new BadRequestException('Nội dung bình luận không được để trống.');
    }

    const isTeacherOrAdmin = userRole === 'TEACHER' || userRole === 'ADMIN';

    const [enrollment, lesson, parentComment] = await Promise.all([
      !isTeacherOrAdmin
        ? this.prisma.courseEnrollment.findUnique({
            where: {
              courseId_studentId: {
                courseId,
                studentId: userId,
              },
            },
            select: { courseId: true },
          })
        : Promise.resolve(null),
      this.prisma.lesson.findFirst({
        where: { id: lessonId, chapter: { courseId } },
        select: {
          id: true,
          title: true,
          chapter: {
            select: {
              course: {
                select: {
                  id: true,
                  title: true,
                  teacherId: true,
                  status: true,
                },
              },
            },
          },
        },
      }),
      dto.parentId
        ? this.prisma.comment.findFirst({
            where: { id: dto.parentId, lessonId },
            select: { id: true, userId: true, parentId: true },
          })
        : Promise.resolve(null),
    ]);

    if (!lesson) {
      throw new NotFoundException('Bài học không tồn tại trong khóa học này.');
    }

    const courseMeta = lesson.chapter?.course;
    if (userRole === 'ADMIN') {
      // Admin allowed
    } else if (userRole === 'TEACHER') {
      if (courseMeta?.teacherId !== userId) {
        throw new ForbiddenException(
          'Bạn không phải giảng viên phụ trách khóa học này nên không thể phản hồi thảo luận.',
        );
      }
    } else {
      if (courseMeta?.status !== 'ACTIVE' || !enrollment) {
        throw new ForbiddenException(
          'Bạn cần ghi danh vào khóa học đang hoạt động để tham gia thảo luận.',
        );
      }
    }
    if (dto.parentId && !parentComment) {
      throw new NotFoundException('Câu hỏi gốc không tồn tại hoặc đã bị xóa.');
    }

    // Nếu reply vào một reply, tự động gán vào parentId gốc để tránh lồng cấp quá sâu
    const actualParentId = parentComment
      ? parentComment.parentId || parentComment.id
      : null;

    let parsedTimestamp: number | null = null;
    if (typeof dto.videoTimestamp === 'number' && !isNaN(dto.videoTimestamp) && dto.videoTimestamp >= 0) {
      parsedTimestamp = Math.floor(dto.videoTimestamp);
    }

    const created = await this.prisma.comment.create({
      data: {
        lessonId,
        userId,
        parentId: actualParentId,
        content: dto.content.trim(),
        videoTimestamp: parsedTimestamp,
        isPinned: false,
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
      },
    });

    // Tạo thông báo cho học sinh & giảng viên
    try {
      const rawName = created.user?.fullName || 'Học sinh';
      const role = created.user?.role || userRole;
      let replierTitle = rawName;
      if (role === 'TEACHER') {
        replierTitle = `Giảng viên ${rawName}`;
      } else if (role === 'ADMIN') {
        replierTitle = `Quản trị viên ${rawName}`;
      }

      // Trích dẫn ngắn nội dung câu trả lời (tối đa 80 ký tự)
      const cleanContent = dto.content.trim().replace(/\s+/g, ' ');
      const shortReply = cleanContent.length > 80 ? `${cleanContent.slice(0, 80)}...` : cleanContent;

      const teacherId = lesson.chapter?.course?.teacherId;
      const isCommentFromTeacher = teacherId === userId;
      const teacherAlreadyNotifiedAsParent = parentComment && parentComment.userId === teacherId;

      const notificationsToCreate: Array<{
        userId: string;
        title: string;
        content: string;
        targetUrl: string;
        isRead: boolean;
      }> = [];

      // 1. Nếu là trả lời bình luận của người khác -> Gửi thông báo tới người đặt câu hỏi gốc
      if (parentComment && parentComment.userId !== userId) {
        const isRecipientTeacher = parentComment.userId === teacherId;
        const recipientTargetUrl = isRecipientTeacher
          ? `/lecturer/discussions?courseId=${courseId}&commentId=${actualParentId || created.id}`
          : `/courses/${courseId}/learn/${lessonId}?tab=discussion&commentId=${created.id}`;

        notificationsToCreate.push({
          userId: parentComment.userId,
          title: 'Phản hồi bình luận mới',
          content: `${replierTitle} đã trả lời bình luận của bạn trong bài học "${lesson.title}": "${shortReply}"`,
          targetUrl: recipientTargetUrl,
          isRead: false,
        });
      }

      // 2. Thông báo thời gian thực tới Giảng viên phụ trách khóa học khi có bình luận / câu hỏi mới từ học sinh
      if (teacherId && !isCommentFromTeacher && !teacherAlreadyNotifiedAsParent) {
        const isNewQuestion = !dto.parentId;
        const notifTitle = isNewQuestion
          ? 'Học sinh đặt câu hỏi mới'
          : 'Bình luận mới trong bài học';
        const notifContent = isNewQuestion
          ? `Học sinh ${rawName} vừa đặt câu hỏi trong bài học "${lesson.title}": "${shortReply}"`
          : `Học sinh ${rawName} vừa bình luận trong bài học "${lesson.title}": "${shortReply}"`;

        // Giảng viên luôn được điều hướng về trang Quản lý Hỏi đáp & Thảo luận của giảng viên
        const teacherTargetUrl = `/lecturer/discussions?courseId=${courseId}&commentId=${actualParentId || created.id}`;

        notificationsToCreate.push({
          userId: teacherId,
          title: notifTitle,
          content: notifContent,
          targetUrl: teacherTargetUrl,
          isRead: false,
        });
      }

      if (notificationsToCreate.length > 0) {
        await this.notificationService.createNotifications(
          notificationsToCreate.map(({ userId: recipientId, title, content, targetUrl }) => ({
            userId: recipientId,
            title,
            content,
            targetUrl,
          })),
        );
      }
    } catch {
      // Bỏ qua lỗi notification không làm fail việc tạo comment
    }

    return created;
  }

  /**
   * Bước 4.1: Ghim / Bỏ ghim câu trả lời chuẩn xác hoặc câu hỏi quan trọng (Chỉ Giảng viên & Admin)
   */
  async togglePinComment(
    courseId: string,
    lessonId: string,
    commentId: string,
    userId: string,
    userRole: string,
  ) {
    // Chạy song song truy vấn khóa học, người thao tác và bình luận
    const [course, actorUser, comment] = await Promise.all([
      this.prisma.course.findUnique({
        where: { id: courseId },
        select: {
          title: true,
          teacherId: true,
          teacher: {
            select: {
              fullName: true,
            },
          },
        },
      }),
      this.prisma.user.findUnique({
        where: { id: userId },
        select: { fullName: true, role: true },
      }),
      this.prisma.comment.findFirst({
        where: { id: commentId, lessonId },
        select: {
          id: true,
          isPinned: true,
          userId: true,
          content: true,
          videoTimestamp: true,
          lesson: {
            select: {
              title: true,
              chapter: {
                select: {
                  title: true,
                },
              },
            },
          },
          parent: {
            select: {
              id: true,
              userId: true,
              content: true,
              videoTimestamp: true,
            },
          },
        },
      }),
    ]);

    if (!course) {
      throw new NotFoundException('Khóa học không tồn tại.');
    }

    const isTeacher = userRole === 'TEACHER' && course.teacherId === userId;
    const isAdmin = userRole === 'ADMIN';

    if (!isTeacher && !isAdmin) {
      throw new ForbiddenException(
        'Chỉ giảng viên phụ trách khóa học hoặc Quản trị viên mới có quyền ghim câu trả lời hữu ích.',
      );
    }

    if (!comment) {
      throw new NotFoundException('Không tìm thấy bình luận cần thao tác.');
    }

    const updated = await this.prisma.comment.update({
      where: { id: commentId },
      data: {
        isPinned: !comment.isPinned,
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
      },
    });

    // Tự động gửi thông báo tới học sinh khi giảng viên ghim câu trả lời / câu hỏi
    if (updated.isPinned) {
      try {
        const recipientIds = new Set<string>();
        if (comment.parent?.userId && comment.parent.userId !== userId) {
          recipientIds.add(comment.parent.userId);
        }
        if (comment.userId !== userId) {
          recipientIds.add(comment.userId);
        }

        if (recipientIds.size > 0) {
          const actorName =
            actorUser?.fullName || course.teacher?.fullName || 'Giảng viên';
          const actorTitle =
            actorUser?.role === 'ADMIN' || userRole === 'ADMIN'
              ? `Quản trị viên ${actorName}`
              : `Giảng viên ${actorName}`;

          const truncate = (raw: string, maxLen: number) => {
            const clean = raw.trim().replace(/\s+/g, ' ');
            return clean.length > maxLen ? `${clean.slice(0, maxLen)}...` : clean;
          };

          const shortPinned = truncate(comment.content, 70);
          const chapterTitle = comment.lesson?.chapter?.title;
          const lessonTitle = comment.lesson?.title || 'Bài học';
          const timestampSec =
            comment.videoTimestamp ?? comment.parent?.videoTimestamp ?? null;
          const timestampSuffix =
            typeof timestampSec === 'number' && !isNaN(timestampSec) && timestampSec >= 0
              ? ` (Mốc [${Math.floor(timestampSec / 60)
                  .toString()
                  .padStart(2, '0')}:${Math.floor(timestampSec % 60)
                  .toString()
                  .padStart(2, '0')}])`
              : '';

          const locationText = chapterTitle
            ? `bài "${lessonTitle}"${timestampSuffix} (${chapterTitle}) — khóa "${course.title}"`
            : `bài "${lessonTitle}"${timestampSuffix} — khóa "${course.title}"`;

          const isReplyPinned = Boolean(comment.parent);
          const notifTitle = isReplyPinned
            ? 'Giảng viên đã ghim lời giải chuẩn xác'
            : 'Giảng viên đã ghim câu hỏi thảo luận';
          const notifContent = isReplyPinned
            ? `${actorTitle} đã ghim câu trả lời "${shortPinned}" cho câu hỏi "${truncate(comment.parent!.content, 45)}" tại ${locationText}.`
            : `${actorTitle} đã ghim câu hỏi "${shortPinned}" tại ${locationText}.`;

          const targetUrl = `/courses/${courseId}/learn/${lessonId}?tab=discussion&commentId=${updated.id}`;

          await this.notificationService.createNotifications(
            Array.from(recipientIds).map((recipientId) => ({
              userId: recipientId,
              title: notifTitle,
              content: notifContent,
              targetUrl,
            })),
          );
        }
      } catch {
        // Bỏ qua lỗi gửi thông báo để không làm gián đoạn thao tác ghim
      }
    }

    return updated;
  }

  /**
   * Bước 4.1: Xóa bình luận (Tác giả, Giảng viên hoặc Admin)
   */
  async deleteLessonComment(
    courseId: string,
    lessonId: string,
    commentId: string,
    userId: string,
    userRole: string,
  ) {
    // Chạy song song truy vấn khóa học và bình luận
    const [course, comment] = await Promise.all([
      this.prisma.course.findUnique({
        where: { id: courseId },
        select: { teacherId: true },
      }),
      this.prisma.comment.findFirst({
        where: { id: commentId, lessonId },
        select: { id: true, userId: true },
      }),
    ]);

    if (!course) {
      throw new NotFoundException('Khóa học không tồn tại.');
    }

    if (!comment) {
      throw new NotFoundException('Không tìm thấy bình luận.');
    }

    const isAuthor = comment.userId === userId;
    const isTeacher = userRole === 'TEACHER' && course.teacherId === userId;
    const isAdmin = userRole === 'ADMIN';

    if (!isAuthor && !isTeacher && !isAdmin) {
      throw new ForbiddenException('Bạn không có quyền xóa bình luận này.');
    }

    await this.prisma.comment.delete({
      where: { id: commentId },
    });

    return { success: true, message: 'Đã xóa bình luận thành công.' };
  }

  // ==========================================================================
  // BƯỚC 4.3: GHI CHÚ BÀI HỌC & ĐÁNH DẤU MỐC THỜI GIAN (LESSON TIMELINE NOTES)
  // ==========================================================================

  /**
   * Lấy danh sách ghi chú của học sinh trong bài học (Sắp xếp theo mốc thời gian video)
   */
  async getLessonNotes(courseId: string, lessonId: string, studentId: string) {
    const [, , notes] = await Promise.all([
      this.ensureStudentEnrolled(courseId, studentId),
      this.assertLessonInCourse(courseId, lessonId),
      this.prisma.lessonNote.findMany({
        where: {
          lessonId,
          studentId,
        },
        orderBy: [
          { videoTimestamp: 'asc' },
          { createdAt: 'asc' },
        ],
        select: {
          id: true,
          lessonId: true,
          studentId: true,
          videoTimestamp: true,
          content: true,
          createdAt: true,
          updatedAt: true,
        },
      }),
    ]);

    return notes;
  }

  /**
   * Tạo mới một mốc ghi chú cho học sinh trong bài học
   */
  async createLessonNote(
    courseId: string,
    lessonId: string,
    studentId: string,
    dto: { content: string; videoTimestamp?: number | null },
  ) {
    const trimmedContent = (dto.content || '').trim();
    if (!trimmedContent) {
      throw new BadRequestException('Nội dung ghi chú không được để trống.');
    }

    await Promise.all([
      this.ensureStudentEnrolled(courseId, studentId),
      this.assertLessonInCourse(courseId, lessonId),
    ]);

    return this.prisma.lessonNote.create({
      data: {
        studentId,
        lessonId,
        content: trimmedContent,
        videoTimestamp:
          dto.videoTimestamp !== undefined && dto.videoTimestamp !== null
            ? Math.max(0, Math.floor(dto.videoTimestamp))
            : null,
      },
      select: {
        id: true,
        lessonId: true,
        studentId: true,
        videoTimestamp: true,
        content: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  }

  /**
   * Cập nhật ghi chú của học sinh
   */
  async updateLessonNote(
    noteId: string,
    studentId: string,
    dto: { content?: string; videoTimestamp?: number | null },
  ) {
    const note = await this.prisma.lessonNote.findUnique({
      where: { id: noteId },
    });

    if (!note || note.studentId !== studentId) {
      throw new NotFoundException('Ghi chú không tồn tại hoặc bạn không có quyền sửa.');
    }

    if (dto.content !== undefined && !dto.content.trim()) {
      throw new BadRequestException('Nội dung ghi chú không được để trống.');
    }

    return this.prisma.lessonNote.update({
      where: { id: noteId },
      data: {
        ...(dto.content !== undefined ? { content: dto.content.trim() } : {}),
        ...(dto.videoTimestamp !== undefined
          ? {
              videoTimestamp:
                dto.videoTimestamp !== null
                  ? Math.max(0, Math.floor(dto.videoTimestamp))
                  : null,
            }
          : {}),
      },
      select: {
        id: true,
        lessonId: true,
        studentId: true,
        videoTimestamp: true,
        content: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  }

  /**
   * Xóa ghi chú của học sinh
   */
  async deleteLessonNote(noteId: string, studentId: string) {
    const note = await this.prisma.lessonNote.findUnique({
      where: { id: noteId },
    });

    if (!note || note.studentId !== studentId) {
      throw new NotFoundException('Ghi chú không tồn tại hoặc bạn không có quyền xóa.');
    }

    await this.prisma.lessonNote.delete({
      where: { id: noteId },
    });

    return { success: true, message: 'Đã xóa ghi chú thành công.' };
  }

  /**
   * Kiểm tra học sinh có quyền truy cập đề thi trước khi upload ảnh bài làm tự luận
   */
  async assertStudentAssessmentAccess(
    courseId: string,
    assessmentId: string,
    studentId: string,
  ): Promise<void> {
    if (!UUID_REGEX.test(courseId) || !UUID_REGEX.test(assessmentId)) {
      throw new BadRequestException('Mã ID không hợp lệ.');
    }
    const [, assessment] = await Promise.all([
      this.ensureStudentEnrolled(courseId, studentId),
      this.prisma.assessment.findFirst({
        where: { id: assessmentId, courseId },
        select: {
          id: true,
          lessonId: true,
          startDate: true,
          dueDate: true,
          assignSettings: true,
        },
      }),
    ]);
    if (!assessment) {
      throw new NotFoundException('Đề thi hoặc bài kiểm tra không tồn tại.');
    }

    await this.assertStudentCanAccessAssessment({
      assessment,
      studentId,
    });
    this.validateAssessmentSchedule(assessment.startDate, assessment.dueDate, 30_000);

    const prerequisiteBlocker = await this.resolveAssessmentPrerequisiteBlocker(
      courseId,
      assessment.lessonId,
      studentId,
    );
    if (prerequisiteBlocker) {
      throw new ForbiddenException(prerequisiteBlocker);
    }
  }

  /**
   * Đánh dấu / Bỏ đánh dấu bài học yêu thích
   */
  async toggleLessonBookmark(
    courseId: string,
    lessonId: string,
    studentId: string,
  ): Promise<{ lessonId: string; isBookmarked: boolean }> {
    if (!UUID_REGEX.test(courseId) || !UUID_REGEX.test(lessonId)) {
      throw new BadRequestException('Mã ID không hợp lệ.');
    }

    const [, , existing] = await Promise.all([
      this.ensureStudentEnrolled(courseId, studentId),
      this.assertLessonInCourse(courseId, lessonId),
      this.prisma.lessonBookmark.findUnique({
        where: { studentId_lessonId: { studentId, lessonId } },
        select: { id: true },
      }),
    ]);

    if (existing) {
      await this.prisma.lessonBookmark.delete({ where: { id: existing.id } });
      return { lessonId, isBookmarked: false };
    }

    await this.prisma.lessonBookmark.create({
      data: { studentId, lessonId },
    });
    return { lessonId, isBookmarked: true };
  }

  private parseSelectedOptionIds(
    selectedOptionId?: string | null,
    answerText?: string | null,
    questionType?: string,
  ): string[] {
    if (questionType === 'MULTIPLE_CHOICE' && answerText) {
      try {
        const parsed = JSON.parse(answerText) as unknown;
        if (Array.isArray(parsed)) {
          return parsed.filter((item): item is string => typeof item === 'string');
        }
      } catch {
        // Keep single selected option fallback
      }
    }
    return selectedOptionId ? [selectedOptionId] : [];
  }

  /**
   * Tổng hợp kho câu hỏi học sinh đã làm sai để ôn tập / làm lại
   */
  async getStudentWrongQuestions(studentId: string, courseId?: string) {
    if (courseId && !UUID_REGEX.test(courseId)) {
      throw new BadRequestException('Mã khóa học không hợp lệ.');
    }

    const submissions = await this.prisma.assessmentSubmission.findMany({
      where: {
        studentId,
        submittedAt: { not: null },
        assessment: {
          ...(courseId ? { courseId } : {}),
          course: { status: 'ACTIVE' },
        },
      },
      orderBy: [{ submittedAt: 'desc' }, { createdAt: 'desc' }],
      include: {
        assessment: {
          select: {
            id: true,
            title: true,
            type: true,
            dueDate: true,
            assignSettings: true,
            course: { select: { id: true, title: true } },
          },
        },
        answers: {
          where: {
            question: { type: { not: 'TEXT' } },
            OR: [{ selectedOptionId: { not: null } }, { answerText: { not: null } }],
          },
          select: {
            selectedOptionId: true,
            answerText: true,
            score: true,
            question: {
              select: {
                id: true,
                content: true,
                imageUrl: true,
                type: true,
                score: true,
                solutionText: true,
                solutionFileUrl: true,
                options: {
                  orderBy: { sortOrder: 'asc' },
                  select: {
                    id: true,
                    content: true,
                    imageUrl: true,
                    isCorrect: true,
                    sortOrder: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    const now = new Date();
    const courseOptionsMap = new Map<string, { id: string; title: string }>();
    const wrongByQuestionId = new Map<
      string,
      {
        questionId: string;
        questionContent: string;
        questionImageUrl: string | null;
        questionType: string;
        questionScore: number;
        courseId: string;
        courseTitle: string;
        assessmentId: string;
        assessmentTitle: string;
        wrongCount: number;
        lastAttemptAt: string;
        selectedOptionId: string | null;
        selectedOptionIds: string[];
        solutionText: string | null;
        solutionFileUrl: string | null;
        options: Array<{
          id: string;
          content: string;
          imageUrl: string | null;
          isCorrect: boolean;
          sortOrder: number;
        }>;
      }
    >();

    for (const sub of submissions) {
      const a = sub.assessment;
      courseOptionsMap.set(a.course.id, a.course);

      const assignSettings = this.parseAssignSettings(a.assignSettings);
      const isPastDeadline = Boolean(a.dueDate && now >= a.dueDate);
      const canViewScore =
        !assignSettings || assignSettings.showScoreImmediately || isPastDeadline;
      const canViewSolution =
        !assignSettings ||
        assignSettings.showSolution === 'IMMEDIATELY' ||
        (assignSettings.showSolution === 'AFTER_DEADLINE' && isPastDeadline);

      if (!canViewScore || !canViewSolution || assignSettings?.showSolution === 'NEVER') {
        continue;
      }

      for (const ans of sub.answers) {
        const q = ans.question;
        const selectedOptionIds = this.parseSelectedOptionIds(
          ans.selectedOptionId,
          ans.answerText,
          q.type,
        );

        if (selectedOptionIds.length === 0) continue;

        const qWeight = q.score > 0 ? q.score : 1;
        const isWrong = (ans.score ?? 0) < qWeight - 0.001;
        if (!isWrong) continue;

        const existing = wrongByQuestionId.get(q.id);
        if (existing) {
          existing.wrongCount += 1;
          continue;
        }

        wrongByQuestionId.set(q.id, {
          questionId: q.id,
          questionContent: q.content,
          questionImageUrl: q.imageUrl,
          questionType: q.type,
          questionScore: q.score,
          courseId: a.course.id,
          courseTitle: a.course.title,
          assessmentId: a.id,
          assessmentTitle: a.title,
          wrongCount: 1,
          lastAttemptAt: (sub.submittedAt || sub.createdAt).toISOString(),
          selectedOptionId: ans.selectedOptionId,
          selectedOptionIds,
          solutionText: q.solutionText,
          solutionFileUrl: q.solutionFileUrl,
          options: q.options.map((opt) => ({
            id: opt.id,
            content: opt.content,
            imageUrl: opt.imageUrl,
            isCorrect: opt.isCorrect,
            sortOrder: opt.sortOrder,
          })),
        });
      }
    }

    const items = Array.from(wrongByQuestionId.values());
    return {
      totalWrongQuestions: items.length,
      totalSubmissions: submissions.length,
      submittedCourseIds: Array.from(courseOptionsMap.keys()),
      courses: Array.from(courseOptionsMap.values()),
      items,
    };
  }

  /**
   * Tổng kết khóa học & Tự động cấp chứng nhận khi học sinh hoàn thành 100% bài giảng và đạt điểm tối thiểu
   */
  async getCourseCertificate(courseId: string, studentId: string) {
    if (!UUID_REGEX.test(courseId)) {
      throw new BadRequestException('Mã ID khóa học không hợp lệ.');
    }
    await this.ensureStudentEnrolled(courseId, studentId);

    const minimumPassingScore = 5.0;

    const [course, student, lessons, assessments, submissions, existingCertificate] =
      await Promise.all([
        this.prisma.course.findUnique({
          where: { id: courseId },
          select: {
            id: true,
            title: true,
            grade: true,
            teacher: { select: { id: true, fullName: true } },
          },
        }),
        this.prisma.user.findUnique({
          where: { id: studentId },
          select: { id: true, fullName: true, email: true },
        }),
        this.prisma.lesson.findMany({
          where: { chapter: { courseId } },
          select: {
            id: true,
            progresses: {
              where: { studentId, isCompleted: true },
              select: { lessonId: true },
              take: 1,
            },
          },
        }),
        this.prisma.assessment.findMany({
          where: { courseId },
          select: {
            id: true,
            title: true,
            startDate: true,
            dueDate: true,
            assignSettings: true,
          },
        }),
        this.prisma.assessmentSubmission.findMany({
          where: {
            studentId,
            submittedAt: { not: null },
            assessment: { courseId },
          },
          select: { assessmentId: true, score: true },
        }),
        this.prisma.courseCertificate.findUnique({
          where: { studentId_courseId: { studentId, courseId } },
        }),
      ]);

    if (!course || !student) {
      throw new NotFoundException('Không tìm thấy thông tin khóa học hoặc học sinh.');
    }

    const totalLessons = lessons.length;
    const completedLessons = lessons.filter((l) => l.progresses.length > 0).length;
    const lessonProgressPercent =
      totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;

    const bestScoreByAssessment = new Map<string, number>();
    for (const sub of submissions) {
      if (typeof sub.score !== 'number') continue;
      const current = bestScoreByAssessment.get(sub.assessmentId);
      if (current === undefined || sub.score > current) {
        bestScoreByAssessment.set(sub.assessmentId, sub.score);
      }
    }

    const applicableAssessments = assessments.filter((a) => {
      const hasSubmitted = bestScoreByAssessment.has(a.id);
      if (hasSubmitted) return true;
      const settings = this.parseAssignSettings(a.assignSettings);
      if (
        this.isUnpublishedDraft({
          startDate: a.startDate,
          dueDate: a.dueDate,
          settings,
          hasStudentActivity: false,
        })
      ) {
        return false;
      }
      if (settings?.targetType === 'CUSTOM') {
        return settings.selectedStudentIds.includes(studentId);
      }
      return true;
    });

    const now = new Date();
    const visibleAssessments = applicableAssessments.filter((a) => {
      const settings = this.parseAssignSettings(a.assignSettings);
      return this.resolveCanShowScore(settings, a.dueDate, now);
    });
    const totalAssessments = applicableAssessments.length;
    const completedScores = visibleAssessments
      .map((a) => bestScoreByAssessment.get(a.id))
      .filter((score): score is number => typeof score === 'number');
    const completedAssessments = completedScores.length;
    const averageAssessmentScore =
      completedScores.length > 0
        ? Math.round(
            (completedScores.reduce((sum, s) => sum + s, 0) / completedScores.length) * 10,
          ) / 10
        : null;

    const lessonsCompletedAll = totalLessons > 0 && completedLessons >= totalLessons;
    const assessmentRequirementMet =
      totalAssessments === 0 ||
      (completedAssessments > 0 &&
        (averageAssessmentScore ?? 0) >= minimumPassingScore);
    const isEligible = lessonsCompletedAll && assessmentRequirementMet;

    let certificate = existingCertificate;
    const needsUpsert =
      !existingCertificate ||
      existingCertificate.completedLessons !== completedLessons ||
      existingCertificate.totalLessons !== totalLessons ||
      existingCertificate.averageScore !== averageAssessmentScore;

    if (isEligible && needsUpsert) {
      const generatedCode = `TKU-CERT-${randomBytes(4).toString('hex').toUpperCase()}`;
      certificate = await this.prisma.courseCertificate.upsert({
        where: { studentId_courseId: { studentId, courseId } },
        create: {
          studentId,
          courseId,
          certificateCode: generatedCode,
          completedLessons,
          totalLessons,
          averageScore: averageAssessmentScore,
        },
        update: {
          completedLessons,
          totalLessons,
          averageScore: averageAssessmentScore,
        },
      });
    }

    return {
      isEligible,
      minimumPassingScore,
      lessonsCompletedAll,
      assessmentRequirementMet,
      summary: {
        totalLessons,
        completedLessons,
        lessonProgressPercent,
        totalAssessments,
        completedAssessments,
        averageAssessmentScore,
      },
      certificate: certificate
        ? {
            id: certificate.id,
            certificateCode: certificate.certificateCode,
            issuedAt: certificate.issuedAt.toISOString(),
            studentName: student.fullName,
            studentEmail: student.email,
            courseId: course.id,
            courseTitle: course.title,
            courseGrade: course.grade,
            teacherName: course.teacher.fullName,
            completedLessons: certificate.completedLessons,
            totalLessons: certificate.totalLessons,
            averageScore: certificate.averageScore,
          }
        : null,
    };
  }

  /**
   * Danh sách chứng nhận đã đạt của học sinh
   */
  async getStudentCertificates(studentId: string) {
    const rows = await this.prisma.courseCertificate.findMany({
      where: { studentId },
      orderBy: { issuedAt: 'desc' },
      include: {
        course: {
          select: {
            id: true,
            title: true,
            grade: true,
            teacher: { select: { fullName: true } },
          },
        },
        student: { select: { fullName: true } },
      },
    });

    return rows.map((row) => ({
      id: row.id,
      certificateCode: row.certificateCode,
      issuedAt: row.issuedAt.toISOString(),
      courseId: row.course.id,
      courseTitle: row.course.title,
      courseGrade: row.course.grade,
      teacherName: row.course.teacher.fullName,
      studentName: row.student.fullName,
      completedLessons: row.completedLessons,
      totalLessons: row.totalLessons,
      averageScore: row.averageScore,
    }));
  }

  /**
   * Thống kê chuỗi ngày học (Study Streak), mục tiêu học tập tuần và gợi ý tiếp tục bài học gần nhất
   */
  async getStudentStudySummary(studentId: string) {
    const VN_OFFSET_MS = 7 * 60 * 60 * 1000;
    const DAY_MS = 86_400_000;
    const toVnDayKey = (date: Date): string =>
      new Date(date.getTime() + VN_OFFSET_MS).toISOString().slice(0, 10);

    const now = new Date();
    const todayKey = toVnDayKey(now);
    const yesterdayKey = toVnDayKey(new Date(now.getTime() - DAY_MS));

    // Xác định thứ Hai đầu tuần hiện tại (theo giờ VN)
    const shiftedNow = new Date(now.getTime() + VN_OFFSET_MS);
    const daysSinceMonday = (shiftedNow.getUTCDay() + 6) % 7;
    const mondayUtcMs =
      Date.UTC(
        shiftedNow.getUTCFullYear(),
        shiftedNow.getUTCMonth(),
        shiftedNow.getUTCDate() - daysSinceMonday,
      ) - VN_OFFSET_MS;
    const weekStart = new Date(mondayUtcMs);

    const weekDayKeys = Array.from({ length: 7 }, (_, i) =>
      toVnDayKey(new Date(mondayUtcMs + i * DAY_MS)),
    );

    const [student, progresses, submissions, enrollments] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: studentId },
        select: { weeklyGoalLessons: true },
      }),
      this.prisma.lessonProgress.findMany({
        where: { studentId },
        orderBy: { updatedAt: 'desc' },
        select: {
          lessonId: true,
          isCompleted: true,
          progressPercent: true,
          lastPosition: true,
          completedAt: true,
          updatedAt: true,
        },
      }),
      this.prisma.assessmentSubmission.findMany({
        where: { studentId, submittedAt: { not: null } },
        select: {
          submittedAt: true,
          assessment: { select: { durationMinutes: true } },
        },
      }),
      this.prisma.courseEnrollment.findMany({
        where: {
          studentId,
          course: { status: 'ACTIVE' },
        },
        orderBy: { enrolledAt: 'desc' },
        select: {
          course: {
            select: {
              id: true,
              title: true,
              chapters: {
                orderBy: { sortOrder: 'asc' },
                select: {
                  title: true,
                  lessons: {
                    orderBy: { sortOrder: 'asc' },
                    select: { id: true, title: true },
                  },
                },
              },
            },
          },
        },
      }),
    ]);

    const activeDaysSet = new Set<string>();
    let weeklyCompletedLessons = 0;
    let weeklyVideoMinutes = 0;

    for (const p of progresses) {
      if (p.updatedAt) {
        activeDaysSet.add(toVnDayKey(p.updatedAt));
      }
      if (p.completedAt) {
        activeDaysSet.add(toVnDayKey(p.completedAt));
      }
      if (p.isCompleted && (p.completedAt || p.updatedAt) >= weekStart) {
        weeklyCompletedLessons++;
        weeklyVideoMinutes += Math.max(5, Math.round((p.lastPosition || 300) / 60));
      } else if (!p.isCompleted && p.updatedAt >= weekStart && p.lastPosition > 0) {
        weeklyVideoMinutes += Math.max(1, Math.round(p.lastPosition / 60));
      }
    }

    let weeklyAssessmentsCount = 0;
    for (const sub of submissions) {
      if (!sub.submittedAt) continue;
      activeDaysSet.add(toVnDayKey(sub.submittedAt));
      if (sub.submittedAt >= weekStart) {
        weeklyAssessmentsCount++;
        weeklyVideoMinutes += Math.max(
          5,
          Math.min(45, sub.assessment.durationMinutes ?? 10),
        );
      }
    }

    // Tính longest streak & current streak (ngày liên tiếp tính đến hôm nay hoặc hôm qua)
    const sortedDayMs = Array.from(activeDaysSet)
      .sort()
      .map((k) => new Date(`${k}T00:00:00Z`).getTime());

    let longestStreakDays = 0;
    let currentRun = 0;
    for (let i = 0; i < sortedDayMs.length; i++) {
      if (i === 0 || sortedDayMs[i] - sortedDayMs[i - 1] === DAY_MS) {
        currentRun++;
      } else {
        currentRun = 1;
      }
      if (currentRun > longestStreakDays) {
        longestStreakDays = currentRun;
      }
    }

    let currentStreakDays = 0;
    const studiedToday = activeDaysSet.has(todayKey);
    if (studiedToday || activeDaysSet.has(yesterdayKey)) {
      let cursorMs = new Date(
        `${studiedToday ? todayKey : yesterdayKey}T00:00:00Z`,
      ).getTime();
      while (activeDaysSet.has(new Date(cursorMs).toISOString().slice(0, 10))) {
        currentStreakDays++;
        cursorMs -= DAY_MS;
      }
    }

    // Chọn bài học gợi ý tiếp tục theo đúng lộ trình tuần tự trong các khóa đã ghi danh:
    // 1) Bài đầu tiên chưa hoàn thành của khóa đang học gần nhất
    // 2) Bài đầu tiên của khóa mới ghi danh chưa bắt đầu
    // 3) Fallback bài gần nhất để ôn lại nếu đã hoàn thành 100% các khóa
    const progressMap = new Map(
      progresses.map((p) => [
        p.lessonId,
        {
          isCompleted: p.isCompleted,
          progressPercent: p.progressPercent,
          lastPosition: p.lastPosition,
          updatedAt: p.updatedAt,
        },
      ]),
    );
    let continueLesson = this.resolveSequentialContinueLesson(
      enrollments.map((e) => e.course),
      progressMap,
    );

    if (!continueLesson && progresses.length > 0) {
      const anyActiveProgress = await this.prisma.lessonProgress.findFirst({
        where: {
          studentId,
          lesson: { chapter: { course: { status: 'ACTIVE' } } },
        },
        orderBy: { updatedAt: 'desc' },
        select: {
          progressPercent: true,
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
      });
      if (anyActiveProgress) {
        continueLesson = {
          lessonId: anyActiveProgress.lesson.id,
          lessonTitle: anyActiveProgress.lesson.title,
          courseId: anyActiveProgress.lesson.chapter.course.id,
          courseTitle: anyActiveProgress.lesson.chapter.course.title,
          chapterTitle: anyActiveProgress.lesson.chapter.title,
          progressPercent: anyActiveProgress.progressPercent,
          isInProgress: false,
        };
      }
    }

    const weeklyGoalLessons = student?.weeklyGoalLessons ?? 5;
    const weeklyGoalPercent =
      weeklyGoalLessons > 0
        ? Math.min(100, Math.round((weeklyCompletedLessons / weeklyGoalLessons) * 100))
        : 0;

    return {
      currentStreakDays,
      longestStreakDays,
      studiedToday,
      weeklyGoalLessons,
      weeklyCompletedLessons,
      weeklyGoalPercent,
      weeklyAssessmentsCount,
      weeklyStudyMinutes: weeklyVideoMinutes,
      weekDays: weekDayKeys.map((key, idx) => ({
        date: key,
        label: idx === 6 ? 'CN' : `T${idx + 2}`,
        active: activeDaysSet.has(key),
        isToday: key === todayKey,
      })),
      continueLesson,
    };
  }

  /**
   * Cập nhật mục tiêu số bài học hoàn thành mỗi tuần cho học sinh
   */
  async updateStudentWeeklyGoal(studentId: string, weeklyGoalLessons: number) {
    if (!Number.isFinite(weeklyGoalLessons)) {
      throw new BadRequestException('Mục tiêu tuần phải là số nguyên hợp lệ.');
    }
    const clampedGoal = Math.min(30, Math.max(1, Math.round(weeklyGoalLessons)));
    const updated = await this.prisma.user.update({
      where: { id: studentId },
      data: { weeklyGoalLessons: clampedGoal },
      select: { weeklyGoalLessons: true },
    });
    return { weeklyGoalLessons: updated.weeklyGoalLessons };
  }

  private async ensureLessonAndEnrollment(
    courseId: string,
    lessonId: string,
    userId: string,
    userRole?: string,
  ) {
    const [enrollment, lesson] = await Promise.all([
      userRole === 'ADMIN'
        ? Promise.resolve(null)
        : this.prisma.courseEnrollment.findUnique({
            where: { courseId_studentId: { courseId, studentId: userId } },
          }),
      this.prisma.lesson.findFirst({
        where: { id: lessonId, chapter: { courseId } },
        select: {
          id: true,
          title: true,
          chapter: {
            select: {
              course: {
                select: {
                  id: true,
                  title: true,
                  teacherId: true,
                },
              },
            },
          },
        },
      }),
    ]);

    if (!lesson) {
      throw new NotFoundException('Không tìm thấy bài học trong khóa học này.');
    }

    const isModerator =
      userRole === 'ADMIN' ||
      (userRole === 'TEACHER' && lesson.chapter?.course?.teacherId === userId);
    if (!enrollment && !isModerator) {
      throw new ForbiddenException('Bạn cần tham gia khóa học để xem hoặc gửi phản hồi bài giảng.');
    }

    return lesson;
  }

  private async buildLessonFeedbackPayload(lessonId: string, userId: string) {
    const [mine, commentRows] = await Promise.all([
      this.prisma.lessonFeedback.findFirst({
        where: { lessonId, studentId: userId },
        orderBy: { updatedAt: 'desc' },
        select: {
          understanding: true,
          rating: true,
          comment: true,
          updatedAt: true,
        },
      }),
      this.prisma.lessonFeedback.findMany({
        where: { lessonId, comment: { not: null } },
        orderBy: { createdAt: 'desc' },
        take: 60,
        select: {
          id: true,
          studentId: true,
          understanding: true,
          rating: true,
          comment: true,
          createdAt: true,
          updatedAt: true,
          student: {
            select: {
              id: true,
              fullName: true,
              avatarUrl: true,
              role: true,
            },
          },
        },
      }),
    ]);

    return {
      myFeedback: mine
        ? {
            understanding: mine.understanding,
            rating: mine.rating,
            comment: mine.comment,
            updatedAt: mine.updatedAt.toISOString(),
          }
        : null,
      feedbacks: commentRows
        .filter((row) => Boolean(row.comment?.trim()))
        .map((row) => ({
          id: row.id,
          studentId: row.studentId,
          understanding: row.understanding,
          rating: row.rating,
          comment: row.comment as string,
          createdAt: row.createdAt.toISOString(),
          updatedAt: row.updatedAt.toISOString(),
          student: {
            id: row.student.id,
            fullName: row.student.fullName,
            avatarUrl: row.student.avatarUrl,
            role: row.student.role,
          },
        })),
    };
  }

  async getLessonFeedback(
    courseId: string,
    lessonId: string,
    userId: string,
    userRole?: string,
  ) {
    await this.ensureLessonAndEnrollment(courseId, lessonId, userId, userRole);
    return this.buildLessonFeedbackPayload(lessonId, userId);
  }

  async upsertLessonFeedback(
    courseId: string,
    lessonId: string,
    studentId: string,
    payload: { understanding?: string; comment?: string; rating?: number },
  ) {
    const lesson = await this.ensureLessonAndEnrollment(
      courseId,
      lessonId,
      studentId,
    );

    const understanding =
      payload?.understanding === 'NEED_EXPLANATION'
        ? LessonUnderstanding.NEED_EXPLANATION
        : LessonUnderstanding.EASY;
    const comment = payload?.comment?.trim() || null;
    const parsedRating = Number(payload?.rating);
    const rating =
      Number.isFinite(parsedRating) && parsedRating >= 1 && parsedRating <= 5
        ? Math.round(parsedRating)
        : null;

    let shouldNotifyTeacher = true;
    let studentNameFromFeedback: string | null = null;

    const existingVote = !comment
      ? await this.prisma.lessonFeedback.findFirst({
          where: { lessonId, studentId, comment: null },
          orderBy: { updatedAt: 'desc' },
          select: { id: true },
        })
      : null;

    if (existingVote) {
      shouldNotifyTeacher = false;
      await this.prisma.lessonFeedback.update({
        where: { id: existingVote.id },
        data: {
          understanding,
          ...(rating !== null ? { rating } : {}),
        },
      });
    } else {
      const created = await this.prisma.lessonFeedback.create({
        data: {
          lessonId,
          studentId,
          understanding,
          rating,
          comment,
        },
        select: {
          student: { select: { fullName: true } },
        },
      });
      studentNameFromFeedback = created.student?.fullName ?? null;
    }

    // Tự động đẩy thông báo real-time tới giảng viên khi học viên gửi góp ý mới
    try {
      const teacherId = lesson.chapter?.course?.teacherId;
      if (shouldNotifyTeacher && teacherId && teacherId !== studentId) {
        const studentName = studentNameFromFeedback || 'Học sinh';
        const courseTitle = lesson.chapter?.course?.title || 'Khóa học';
        const isNeedExplanation =
          understanding === LessonUnderstanding.NEED_EXPLANATION;
        const statusLabel = isNeedExplanation
          ? 'Cần giải thích thêm'
          : 'Dễ hiểu';
        const ratingLabel = rating !== null ? ` • ${rating}/5 sao` : '';
        const shortComment =
          comment && comment.length > 90
            ? `${comment.slice(0, 90)}...`
            : comment;

        await this.notificationService.createNotification({
          userId: teacherId,
          title: isNeedExplanation
            ? 'Phản hồi bài giảng: Cần giải thích thêm'
            : 'Phản hồi bài giảng mới',
          content: `Học sinh ${studentName} đã góp ý bài "${lesson.title}" (${courseTitle}) • ${statusLabel}${ratingLabel}${
            shortComment ? `: "${shortComment}"` : '.'
          }`,
          targetUrl: '/lecturer/feedbacks',
        });
      }
    } catch {
      // Bỏ qua lỗi gửi notification để không làm gián đoạn việc lưu góp ý
    }

    return this.buildLessonFeedbackPayload(lessonId, studentId);
  }

  async deleteLessonFeedback(
    courseId: string,
    lessonId: string,
    feedbackId: string,
    requesterId: string,
    requesterRole?: string,
  ) {
    const lesson = await this.ensureLessonAndEnrollment(
      courseId,
      lessonId,
      requesterId,
      requesterRole,
    );

    const target = await this.prisma.lessonFeedback.findFirst({
      where: { id: feedbackId, lessonId },
      select: { id: true, studentId: true },
    });
    if (!target) {
      throw new NotFoundException('Không tìm thấy góp ý bài giảng cần xóa.');
    }

    const isModerator =
      requesterRole === 'ADMIN' ||
      (requesterRole === 'TEACHER' &&
        lesson.chapter?.course?.teacherId === requesterId);
    if (target.studentId !== requesterId && !isModerator) {
      throw new ForbiddenException('Bạn không có quyền xóa góp ý của người khác.');
    }

    await this.prisma.lessonFeedback.delete({
      where: { id: feedbackId },
    });

    return this.buildLessonFeedbackPayload(lessonId, requesterId);
  }

  async getCourseReviews(courseId: string, studentId?: string | null) {
    const [course, reviewAgg, myReviewRow, reviews] = await Promise.all([
      this.prisma.course.findFirst({
        where: { id: courseId, status: 'ACTIVE' },
        select: { id: true },
      }),
      this.prisma.courseReview.aggregate({
        where: { courseId },
        _avg: { rating: true },
        _count: { _all: true },
      }),
      studentId
        ? this.prisma.courseReview.findUnique({
            where: { courseId_studentId: { courseId, studentId } },
            select: { id: true, rating: true, comment: true, updatedAt: true },
          })
        : Promise.resolve(null),
      this.prisma.courseReview.findMany({
        where: { courseId },
        orderBy: { updatedAt: 'desc' },
        take: 50,
        include: {
          student: {
            select: { id: true, fullName: true, avatarUrl: true },
          },
        },
      }),
    ]);

    if (!course) {
      throw new NotFoundException('Không tìm thấy khóa học.');
    }

    const totalReviews = reviewAgg._count._all;
    const averageRating =
      totalReviews > 0 && reviewAgg._avg.rating !== null
        ? Math.round(reviewAgg._avg.rating * 10) / 10
        : null;

    return {
      averageRating,
      totalReviews,
      myReview: myReviewRow
        ? {
            id: myReviewRow.id,
            rating: myReviewRow.rating,
            comment: myReviewRow.comment,
            updatedAt: myReviewRow.updatedAt.toISOString(),
          }
        : null,
      reviews: reviews.map((r) => ({
        id: r.id,
        studentId: r.student.id,
        studentName: r.student.fullName,
        studentAvatarUrl: r.student.avatarUrl,
        rating: r.rating,
        comment: r.comment,
        updatedAt: r.updatedAt.toISOString(),
      })),
    };
  }

  async upsertCourseReview(
    courseId: string,
    studentId: string,
    payload: { rating?: number; comment?: string },
  ) {
    const enrollment = await this.prisma.courseEnrollment.findUnique({
      where: { courseId_studentId: { courseId, studentId } },
    });
    if (!enrollment) {
      throw new ForbiddenException('Bạn cần tham gia khóa học để gửi đánh giá.');
    }

    const rawRating = Number(payload?.rating);
    if (!Number.isFinite(rawRating) || rawRating < 1 || rawRating > 5) {
      throw new BadRequestException('Điểm đánh giá khóa học phải từ 1 đến 5 sao.');
    }
    const rating = Math.round(rawRating);
    const comment = payload?.comment?.trim() || null;

    await this.prisma.courseReview.upsert({
      where: { courseId_studentId: { courseId, studentId } },
      create: {
        courseId,
        studentId,
        rating,
        comment,
      },
      update: {
        rating,
        comment,
      },
    });

    return this.getCourseReviews(courseId, studentId);
  }

  /**
   * Tra cứu và xác thực công khai chứng nhận hoàn thành khóa học theo mã chứng nhận
   */
  async verifyCertificateByCode(rawCode: string) {
    const code = (rawCode || '').trim().toUpperCase();
    if (!code || code.length < 6) {
      return {
        valid: false,
        message: 'Mã xác thực chứng chỉ không hợp lệ.',
        certificate: null,
      };
    }

    const cert = await this.prisma.courseCertificate.findUnique({
      where: {
        certificateCode: code,
      },
      include: {
        student: { select: { fullName: true } },
        course: {
          select: {
            id: true,
            title: true,
            grade: true,
            teacher: { select: { fullName: true } },
          },
        },
      },
    });

    if (!cert) {
      return {
        valid: false,
        message: `Không tìm thấy chứng nhận mang mã "${code}" trên hệ thống TKU Academy.`,
        certificate: null,
      };
    }

    return {
      valid: true,
      message: 'Chứng nhận hợp lệ và được cấp chính thức bởi TKU Academy.',
      certificate: {
        certificateCode: cert.certificateCode,
        studentName: cert.student.fullName,
        courseId: cert.course.id,
        courseTitle: cert.course.title,
        courseGrade: cert.course.grade,
        teacherName: cert.course.teacher.fullName,
        completedLessons: cert.completedLessons,
        totalLessons: cert.totalLessons,
        averageScore: cert.averageScore,
        issuedAt: cert.issuedAt.toISOString(),
      },
    };
  }

  private async getStudentPracticeBankWhere(
    studentId: string,
    courseId?: string,
    topic?: string,
  ): Promise<{
    enrolledCourses: Array<{ id: string; title: string }>;
    where: Prisma.QuestionBankItemWhereInput;
  }> {
    const enrollments = await this.prisma.courseEnrollment.findMany({
      where: { studentId },
      include: { course: { select: { id: true, title: true } } },
    });
    const enrolledCourses = enrollments.map((e) => e.course);
    const enrolledIds = enrolledCourses.map((c) => c.id);

    const accessClause: Prisma.QuestionBankItemWhereInput =
      courseId && courseId !== 'ALL'
        ? UUID_REGEX.test(courseId) && enrolledIds.includes(courseId)
          ? { courseId }
          : { id: { in: [] } }
        : {
            OR: [
              ...(enrolledIds.length > 0 ? [{ courseId: { in: enrolledIds } }] : []),
              { courseId: null, isShared: true },
            ],
          };

    const where: Prisma.QuestionBankItemWhereInput = {
      AND: [
        accessClause,
        { type: { in: ['SINGLE_CHOICE', 'MULTIPLE_CHOICE', 'TRUE_FALSE'] } },
        ...(topic && topic !== 'ALL'
          ? [{ topic: { equals: topic.trim(), mode: 'insensitive' as const } }]
          : []),
      ],
    };

    return { enrolledCourses, where };
  }

  /**
   * Thống kê ngân hàng câu hỏi luyện tập theo chuyên đề & 4 mức độ cho học sinh tự sinh đề
   */
  async getStudentPracticeBankMeta(
    studentId: string,
    courseId?: string,
    topic?: string,
  ) {
    const { enrolledCourses, where } = await this.getStudentPracticeBankWhere(
      studentId,
      courseId,
      topic,
    );

    const rows = await this.prisma.questionBankItem.findMany({
      where,
      select: {
        id: true,
        topic: true,
        difficulty: true,
      },
    });

    const byDifficulty: Record<QuestionDifficulty, number> = {
      RECOGNITION: 0,
      UNDERSTANDING: 0,
      APPLICATION: 0,
      HIGH_APPLICATION: 0,
    };
    const topicSet = new Set<string>();
    for (const row of rows) {
      if (byDifficulty[row.difficulty] !== undefined) {
        byDifficulty[row.difficulty] += 1;
      }
      if (row.topic.trim()) topicSet.add(row.topic.trim());
    }

    return {
      totalAvailable: rows.length,
      courses: enrolledCourses,
      topics: Array.from(topicSet).sort((a, b) => a.localeCompare(b, 'vi')),
      byDifficulty,
    };
  }

  /**
   * Học sinh tự tạo đề luyện tập tương tác theo Ma trận độ khó
   */
  async generateStudentPracticeExam(
    studentId: string,
    payload: {
      courseId?: string;
      topic?: string;
      matrix?: Partial<Record<QuestionDifficulty, number>>;
    },
  ) {
    const { where } = await this.getStudentPracticeBankWhere(
      studentId,
      payload.courseId,
      payload.topic,
    );

    const levels: QuestionDifficulty[] = [
      'RECOGNITION',
      'UNDERSTANDING',
      'APPLICATION',
      'HIGH_APPLICATION',
    ];
    const requested = levels.map((lvl) => ({
      level: lvl,
      count: Math.max(0, Math.min(25, Math.floor(Number(payload.matrix?.[lvl]) || 0))),
    }));
    const totalRequested = requested.reduce((s, r) => s + r.count, 0);
    if (totalRequested <= 0) {
      throw new BadRequestException('Vui lòng chọn ít nhất 1 câu hỏi trong ma trận độ khó.');
    }

    const candidates = await this.prisma.questionBankItem.findMany({
      where,
      include: {
        course: { select: { title: true } },
        options: { orderBy: { sortOrder: 'asc' } },
      },
    });

    const buckets: Record<QuestionDifficulty, typeof candidates> = {
      RECOGNITION: [],
      UNDERSTANDING: [],
      APPLICATION: [],
      HIGH_APPLICATION: [],
    };
    for (const c of candidates) {
      buckets[c.difficulty]?.push(c);
    }

    const picked: typeof candidates = [];
    const shortages: Array<{ difficulty: QuestionDifficulty; requested: number; picked: number }> = [];
    const breakdown: Record<QuestionDifficulty, number> = {
      RECOGNITION: 0,
      UNDERSTANDING: 0,
      APPLICATION: 0,
      HIGH_APPLICATION: 0,
    };

    let remainingBudget = 40;
    for (const req of requested) {
      if (req.count <= 0 || remainingBudget <= 0) continue;
      const target = Math.min(req.count, remainingBudget);
      const chosen = this.shuffleItems(buckets[req.level]).slice(0, target);
      picked.push(...chosen);
      breakdown[req.level] = chosen.length;
      remainingBudget -= chosen.length;
      if (chosen.length < req.count) {
        shortages.push({
          difficulty: req.level,
          requested: req.count,
          picked: chosen.length,
        });
      }
    }

    if (picked.length === 0) {
      throw new BadRequestException(
        'Ngân hàng câu hỏi hiện chưa có câu hỏi trắc nghiệm khớp chuyên đề/khóa học bạn chọn.',
      );
    }

    return {
      totalRequested,
      totalGenerated: picked.length,
      breakdown,
      shortages,
      questions: picked.map((q, idx) => ({
        id: q.id,
        sortOrder: idx + 1,
        topic: q.topic,
        difficulty: q.difficulty,
        courseTitle: q.course?.title ?? 'Ngân hàng dùng chung',
        type: q.type,
        content: q.content,
        imageUrl: q.imageUrl,
        solutionText: q.solutionText,
        solutionFileUrl: q.solutionFileUrl,
        options: q.options.map((o) => ({
          id: o.id,
          content: o.content,
          imageUrl: o.imageUrl,
          isCorrect: o.isCorrect,
          sortOrder: o.sortOrder,
        })),
      })),
    };
  }

  /**
   * Lấy danh sách thẻ ghi nhớ nhanh (Flashcards) của bài học kèm tiến độ nhớ của học sinh
   */
  async getStudentLessonFlashcards(
    courseId: string,
    lessonId: string,
    studentId: string,
  ) {
    if (!UUID_REGEX.test(courseId) || !UUID_REGEX.test(lessonId)) {
      throw new BadRequestException('Mã khóa học hoặc bài học không hợp lệ.');
    }
    await this.ensureStudentEnrolled(courseId, studentId);

    const lesson = await this.prisma.lesson.findFirst({
      where: { id: lessonId, chapter: { courseId } },
      select: { id: true, title: true },
    });
    if (!lesson) {
      throw new NotFoundException('Không tìm thấy bài học trong khóa học.');
    }

    const cards = await this.prisma.lessonFlashcard.findMany({
      where: { lessonId },
      orderBy: { sortOrder: 'asc' },
      include: {
        progresses: {
          where: { studentId },
          select: { isMastered: true, reviewCount: true, lastReviewedAt: true },
        },
      },
    });

    const flashcards = cards.map((c) => {
      const prog = c.progresses[0];
      return {
        id: c.id,
        lessonId: c.lessonId,
        frontText: c.frontText,
        backText: c.backText,
        hint: c.hint,
        imageUrl: c.imageUrl,
        sortOrder: c.sortOrder,
        isMastered: Boolean(prog?.isMastered),
        reviewCount: prog?.reviewCount ?? 0,
        lastReviewedAt: prog?.lastReviewedAt ? prog.lastReviewedAt.toISOString() : null,
      };
    });

    const masteredCount = flashcards.filter((c) => c.isMastered).length;
    return {
      lessonId: lesson.id,
      lessonTitle: lesson.title,
      totalCount: flashcards.length,
      masteredCount,
      flashcards,
    };
  }

  /**
   * Cập nhật tiến độ học thẻ Flashcard của học sinh (Đã nhớ / Cần ôn lại)
   */
  async updateStudentFlashcardProgress(
    courseId: string,
    lessonId: string,
    flashcardId: string,
    studentId: string,
    isMastered: boolean,
  ) {
    if (!UUID_REGEX.test(courseId) || !UUID_REGEX.test(lessonId) || !UUID_REGEX.test(flashcardId)) {
      throw new BadRequestException('Mã định danh không hợp lệ.');
    }
    await this.ensureStudentEnrolled(courseId, studentId);

    const card = await this.prisma.lessonFlashcard.findFirst({
      where: { id: flashcardId, lessonId, lesson: { chapter: { courseId } } },
      select: { id: true },
    });
    if (!card) {
      throw new NotFoundException('Không tìm thấy thẻ ghi nhớ.');
    }

    const saved = await this.prisma.flashcardProgress.upsert({
      where: { studentId_flashcardId: { studentId, flashcardId } },
      create: {
        studentId,
        flashcardId,
        isMastered: Boolean(isMastered),
        reviewCount: 1,
        lastReviewedAt: new Date(),
      },
      update: {
        isMastered: Boolean(isMastered),
        reviewCount: { increment: 1 },
        lastReviewedAt: new Date(),
      },
    });

    return {
      flashcardId: saved.flashcardId,
      isMastered: saved.isMastered,
      reviewCount: saved.reviewCount,
      lastReviewedAt: saved.lastReviewedAt.toISOString(),
    };
  }

  private resolveAttachmentMimeType(
    fileType: string,
    fileUrl: string,
    title: string,
  ): {
    contentType: string;
    extension: string | null;
  } {
    const cleanPath = `${fileUrl.split('?')[0].split('#')[0]} ${title}`.toLowerCase();
    if (fileType === 'pdf' || cleanPath.includes('.pdf')) {
      return { contentType: 'application/pdf', extension: 'pdf' };
    }
    if (cleanPath.includes('.pptx') || fileType === 'slide') {
      return {
        contentType:
          'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        extension: 'pptx',
      };
    }
    if (cleanPath.includes('.ppt')) {
      return { contentType: 'application/vnd.ms-powerpoint', extension: 'ppt' };
    }
    if (cleanPath.includes('.docx')) {
      return {
        contentType:
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        extension: 'docx',
      };
    }
    if (cleanPath.includes('.doc') || fileType === 'doc') {
      return { contentType: 'application/msword', extension: 'doc' };
    }
    if (cleanPath.includes('.xlsx')) {
      return {
        contentType:
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        extension: 'xlsx',
      };
    }
    if (cleanPath.includes('.zip')) {
      return { contentType: 'application/zip', extension: 'zip' };
    }
    return { contentType: 'application/octet-stream', extension: null };
  }

  /**
   * Tải luồng tệp tài liệu / slide đính kèm đã xác thực qua server
   * (dùng chữ ký Cloudinary SDK đối với tệp lưu trên Cloudinary để tránh lỗi 401 ACL).
   */
  async getCourseAttachmentFile(
    courseId: string,
    attachmentId: string,
    userId: string,
    userRole: string,
  ): Promise<{ buffer: Buffer; contentType: string; filename: string }> {
    if (!UUID_REGEX.test(courseId) || !UUID_REGEX.test(attachmentId)) {
      throw new BadRequestException('Mã khóa học hoặc tệp đính kèm không hợp lệ.');
    }

    if (userRole === 'STUDENT') {
      await this.ensureStudentEnrolled(courseId, userId);
    } else if (userRole === 'TEACHER') {
      const courseOwner = await this.prisma.course.findUnique({
        where: { id: courseId },
        select: { teacherId: true },
      });
      if (!courseOwner) {
        throw new NotFoundException('Không tìm thấy khóa học.');
      }
      if (courseOwner.teacherId !== userId) {
        throw new ForbiddenException('Bạn không có quyền truy cập tài liệu của khóa học này.');
      }
    } else if (userRole !== 'ADMIN') {
      throw new ForbiddenException('Bạn không có quyền truy cập tài liệu này.');
    }

    const attachment = await this.prisma.lessonAttachment.findFirst({
      where: {
        id: attachmentId,
        lesson: { chapter: { courseId } },
      },
      select: {
        id: true,
        title: true,
        fileUrl: true,
        fileType: true,
      },
    });

    if (!attachment) {
      throw new NotFoundException('Không tìm thấy tài liệu đính kèm trong khóa học.');
    }

    await assertSafeAttachmentFetchUrl(attachment.fileUrl);

    const signedUrl = this.cloudinaryService.resolveSignedDownloadUrl(attachment.fileUrl);
    const fetchTargetUrl = signedUrl ?? attachment.fileUrl;
    if (signedUrl && signedUrl !== attachment.fileUrl) {
      await assertSafeAttachmentFetchUrl(signedUrl);
    }

    let upstreamRes: Awaited<ReturnType<typeof fetch>>;
    try {
      upstreamRes = await fetch(fetchTargetUrl, {
        redirect: 'error',
        signal: AbortSignal.timeout(20_000),
      });
    } catch {
      throw new BadGatewayException('Không thể kết nối tới máy chủ lưu trữ tài liệu.');
    }

    if (!upstreamRes.ok) {
      throw new BadGatewayException(
        `Không thể tải tệp từ máy chủ lưu trữ (HTTP ${upstreamRes.status}).`,
      );
    }

    const contentLengthHeader = upstreamRes.headers.get('content-length');
    if (contentLengthHeader) {
      const parsedLen = Number(contentLengthHeader);
      if (Number.isFinite(parsedLen) && parsedLen > MAX_PROXY_ATTACHMENT_BYTES) {
        throw new BadRequestException('Tệp đính kèm vượt quá kích thước cho phép (tối đa 35MB).');
      }
    }

    const rawBuffer = Buffer.from(await upstreamRes.arrayBuffer());
    if (rawBuffer.byteLength > MAX_PROXY_ATTACHMENT_BYTES) {
      throw new BadRequestException('Tệp đính kèm vượt quá kích thước cho phép (tối đa 35MB).');
    }
    const { contentType, extension } = this.resolveAttachmentMimeType(
      attachment.fileType,
      attachment.fileUrl,
      attachment.title,
    );

    const safeBaseName =
      attachment.title.trim().replace(/[\\/:*?"<>|]+/g, '_') || 'tai_lieu_bai_hoc';
    const filename =
      extension && !safeBaseName.toLowerCase().endsWith(`.${extension}`)
        ? `${safeBaseName}.${extension}`
        : safeBaseName;

    return {
      buffer: rawBuffer,
      contentType,
      filename,
    };
  }
}
