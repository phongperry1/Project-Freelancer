import { authService } from './auth.service';
import type { TeacherEvaluationItem } from './course.service';
import type {
  LessonAttachmentFileType,
  LessonAttachmentRecord,
} from '../utils/lessonAttachments';

export type { TeacherEvaluationItem };

const API_BASE_URL =
  import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api/v1';

export type LessonAttachmentDto = LessonAttachmentRecord;

export interface LessonAttachmentPayload {
  title: string;
  fileUrl: string;
  fileType?: LessonAttachmentFileType;
  fileSize?: number | null;
}

export interface LessonSummary {
  id: string;
  title: string;
  sortOrder: number;
  durationMinutes?: number | null;
  videoUrl?: string | null;
  content?: string | null;
  flashcardCount?: number;
  attachments?: LessonAttachmentDto[];
}

export interface ChapterSummary {
  id: string;
  title: string;
  sortOrder: number;
  lessonCount: number;
  lessons: LessonSummary[];
}

export type LessonItem = LessonSummary;
export type ChapterItem = ChapterSummary;

export type AssessmentType = 'QUIZ' | 'TEST' | 'EXAM';
export type QuestionType =
  | 'SINGLE_CHOICE'
  | 'MULTIPLE_CHOICE'
  | 'TRUE_FALSE'
  | 'TEXT';
export type AssignmentStatus = 'DRAFT' | 'ASSIGNED' | 'CLOSED';

export interface QuestionOption {
  id: string;
  content: string;
  imageUrl?: string | null;
  isCorrect: boolean;
}

export interface QuestionItem {
  id: string;
  content: string;
  imageUrl?: string | null;
  type: QuestionType;
  score: number;
  options: QuestionOption[];
  solutionText: string;
  solutionFileUrl?: string | null;
  sortOrder: number;
}

export interface AssignSettings {
  targetType: 'ALL' | 'CUSTOM';
  selectedStudentIds: string[];
  startDate: string;
  dueDate: string;
  durationMinutes: number;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  showScoreImmediately: boolean;
  showSolution: 'IMMEDIATELY' | 'AFTER_DEADLINE' | 'NEVER';
  maxAttempts: number;
  enableAntiCheat?: boolean;
  isPublished?: boolean;
}

export interface AssignmentItem {
  id: string;
  title: string;
  type: AssessmentType;
  courseId: string;
  courseTitle: string;
  lessonId?: string | null;
  lessonTitle?: string | null;
  chapterTitle?: string | null;
  durationMinutes: number | null;
  status: AssignmentStatus;
  statusText?: string;
  totalScore: number;
  questionCount: number;
  assignedStudentsCount: number;
  submittedCount: number;
  startDate: string | null;
  dueDate: string | null;
  createdAt: string;
  updatedAt: string;
  questions: QuestionItem[];
  assignSettings?: AssignSettings;
}

export function isUuid(val?: string | null): val is string {
  return Boolean(
    val &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        val,
      ),
  );
}

export function distributeScoresEqually(
  questions: QuestionItem[],
  totalTarget = 10,
): QuestionItem[] {
  const count = questions.length;
  if (count === 0) return [];

  const baseScore = Math.floor((totalTarget / count) * 100) / 100;
  let remainderCents = Math.round((totalTarget - baseScore * count) * 100);

  return questions.map((q) => {
    let score = baseScore;
    if (remainderCents > 0) {
      score = Math.round((score + 0.01) * 100) / 100;
      remainderCents -= 1;
    }
    return {
      ...q,
      score,
    };
  });
}

export interface CourseStudentItem {
  id: string;
  fullName: string;
  email: string;
  avatarUrl?: string | null;
  enrolledAt?: string;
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
  teacherNote?: string;
  teacherEvaluations?: TeacherEvaluationItem[];
}

export interface StudentSubmissionAnswer {
  questionId: string;
  questionNumber: number;
  questionContent: string;
  questionType?: QuestionType;
  selectedOptionId?: string | null;
  selectedOptionContent?: string | null;
  answerImageUrl?: string | null;
  correctOptionId?: string | null;
  correctOptionContent?: string | null;
  isCorrect: boolean;
  scoreAwarded: number;
  questionScore: number;
  solutionText?: string | null;
}

export interface StudentSubmissionDetail {
  id: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  studentCode?: string;
  studentClass?: string;
  avatarUrl?: string | null;
  attemptNumber: number;
  score: number;
  totalScore: number;
  percentage: number;
  correctCount: number;
  totalQuestions: number;
  timeSpentMinutes: number;
  submittedAt: string;
  isLate: boolean;
  status: 'SUBMITTED' | 'GRADED' | 'NOT_SUBMITTED';
  statusText: string;
  gradeTier: 'EXCELLENT' | 'GOOD' | 'FAIR' | 'AVERAGE' | 'WEAK';
  gradeTierText: string;
  feedback?: string;
  tabSwitchCount?: number;
  fullscreenExitCount?: number;
  violationLogs?: Array<{
    type: 'TAB_SWITCH' | 'FULLSCREEN_EXIT';
    timestamp: string;
    detail?: string;
  }>;
  answers: StudentSubmissionAnswer[];
}

export interface QuestionAccuracyStat {
  questionId: string;
  questionNumber: number;
  content: string;
  score: number;
  type: QuestionType;
  correctCount: number;
  totalAttempts: number;
  correctRate: number;
  difficulty: 'EASY' | 'MEDIUM' | 'HARD';
  difficultyText: string;
}

export interface GradeDistributionItem {
  range: string;
  label: string;
  count: number;
  percent: number;
  color: string;
}

export interface AssessmentResultsSummary {
  assessment: AssignmentItem;
  totalStudents: number;
  submittedCount: number;
  unsubmittedCount: number;
  submissionRate: number;
  averageScore: number;
  highestScore: number;
  lowestScore: number;
  passRate: number;
  passedCount: number;
  failedCount: number;
  gradeDistribution: GradeDistributionItem[];
  questionStats: QuestionAccuracyStat[];
  submissions: StudentSubmissionDetail[];
}

export interface LecturerCourseItem {
  id: string;
  title: string;
  description?: string | null;
  thumbnailUrl?: string | null;
  status: 'ACTIVE' | 'HIDDEN';
  statusText: string;
  studentCount: number;
  studentsCount?: number;
  chapterCount: number;
  chaptersCount?: number;
  lessonCount: number;
  updatedAt: string;
  createdAt: string;
  chapters?: ChapterSummary[];
  symbol?: string;
  symbolType?: 'blue' | 'purple' | 'teal';
  progressPercent?: number;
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

export interface LecturerDashboardStats {
  totalCourses: number;
  publishedCourses: number;
  draftCourses: number;
  totalStudents: number;
  newStudentsThisMonth: number;
  pendingGrading: number;
  essayCount: number;
  quizCount: number;
  averageProgress: number;
  progressChange: number;
}

export interface LecturerActivityItem {
  day: string;
  graded: number;
  submitted: number;
}

export interface LecturerSubmissionItem {
  id: string;
  studentName: string;
  studentClass?: string;
  studentInitials?: string;
  examTitle: string;
  submittedAt: string;
  status: 'pending' | 'recheck';
  statusText: string;
}

export interface LecturerTaskItem {
  id: string;
  title: string;
  context: string;
  dueText: string;
  dueType: 'urgent' | 'today' | 'normal';
  completed: boolean;
}

export interface LecturerDashboardData {
  stats: LecturerDashboardStats;
  courses: LecturerCourseItem[];
  activities: LecturerActivityItem[];
  submissions: LecturerSubmissionItem[];
  tasks: LecturerTaskItem[];
}

const emptyCoursesResponse: LecturerCoursesResponse = {
  stats: {
    totalCourses: 0,
    activeCourses: 0,
    hiddenCourses: 0,
    totalStudents: 0,
    totalLessons: 0,
  },
  courses: [],
};

class LecturerService {
  private hasAuthSession(): boolean {
    return Boolean(authService.getStoredToken() || authService.hasSession());
  }

  private async fetchWithBootRetry(
    input: string,
    init?: RequestInit,
    maxRetries = 6,
    delayMs = 1500,
  ): Promise<Response> {
    let hasRetried401 = false;
    const headers = new Headers(init?.headers);
    if (!headers.has('Authorization')) {
      const validToken = await authService.getValidToken();
      if (!validToken) {
        throw new Error('Bạn chưa đăng nhập hoặc phiên làm việc đã hết hạn.');
      }
      headers.set('Authorization', `Bearer ${validToken}`);
    }
    let requestInit: RequestInit = {
      ...init,
      headers,
      credentials: init?.credentials ?? 'include',
    };

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        const res = await fetch(input, requestInit);

        if (res.status === 401 && !hasRetried401) {
          hasRetried401 = true;
          const refreshRes = await authService.refreshTokens();
          if (refreshRes?.accessToken) {
            const newHeaders = new Headers(requestInit.headers);
            newHeaders.set('Authorization', `Bearer ${refreshRes.accessToken}`);
            requestInit = { ...requestInit, headers: newHeaders };
            continue;
          }
        }

        if ([500, 502, 503, 504].includes(res.status) && attempt < maxRetries) {
          await new Promise((resolve) => setTimeout(resolve, delayMs));
          continue;
        }
        return res;
      } catch (err) {
        if (attempt < maxRetries) {
          await new Promise((resolve) => setTimeout(resolve, delayMs));
          continue;
        }
        throw err;
      }
    }
    throw new Error('Connection timeout to backend server');
  }

  private async requestLecturerJson<T>(
    input: string,
    init: RequestInit,
    fallbackError: string,
    maxRetries = 6,
  ): Promise<T> {
    const headers = new Headers(init.headers);
    if (
      init.body !== undefined &&
      !(init.body instanceof FormData) &&
      !headers.has('Content-Type')
    ) {
      headers.set('Content-Type', 'application/json');
    }

    const res = await this.fetchWithBootRetry(
      input,
      { ...init, headers },
      maxRetries,
    );

    if (!res.ok) {
      const err = (await res.json().catch(() => null)) as {
        message?: string;
      } | null;
      throw new Error(err?.message || fallbackError);
    }

    return (await res.json()) as T;
  }

  async getDashboardData(): Promise<LecturerDashboardData> {
    const json = await this.requestLecturerJson<LecturerDashboardData | null>(
      `${API_BASE_URL}/lecturer/dashboard`,
      { method: 'GET' },
      'Không thể tải dữ liệu bảng điều khiển.',
    );
    if (!json) {
      throw new Error('Dữ liệu bảng điều khiển không hợp lệ.');
    }
    return json;
  }

  async getAssignedCourses(): Promise<LecturerCoursesResponse> {
    const json = await this.requestLecturerJson<LecturerCoursesResponse | null>(
      `${API_BASE_URL}/lecturer/courses`,
      { method: 'GET' },
      'Không thể tải danh sách khóa học.',
    );
    return json || emptyCoursesResponse;
  }

  async getMyCourses(): Promise<LecturerCoursesResponse> {
    return this.getAssignedCourses();
  }

  async getCourseDetail(courseId: string): Promise<LecturerCourseItem> {
    return this.requestLecturerJson<LecturerCourseItem>(
      `${API_BASE_URL}/lecturer/courses/${courseId}`,
      { method: 'GET' },
      'Không thể tải thông tin khóa học và giáo trình.',
    );
  }

  async addChapter(courseId: string, title: string): Promise<ChapterSummary> {
    return this.requestLecturerJson<ChapterSummary>(
      `${API_BASE_URL}/lecturer/courses/${courseId}/chapters`,
      {
        method: 'POST',
        body: JSON.stringify({ title }),
      },
      'Không thể tạo chương mới.',
      1,
    );
  }

  async updateChapter(chapterId: string, title: string): Promise<ChapterSummary> {
    return this.requestLecturerJson<ChapterSummary>(
      `${API_BASE_URL}/lecturer/chapters/${chapterId}`,
      {
        method: 'PUT',
        body: JSON.stringify({ title }),
      },
      'Không thể cập nhật chương.',
      1,
    );
  }

  async deleteChapter(chapterId: string): Promise<{ success: boolean; message?: string }> {
    return this.requestLecturerJson<{ success: boolean; message?: string }>(
      `${API_BASE_URL}/lecturer/chapters/${chapterId}`,
      { method: 'DELETE' },
      'Không thể xóa chương học.',
      1,
    );
  }

  async addLesson(
    chapterId: string,
    data: {
      title: string;
      content?: string | null;
      videoUrl?: string | null;
      attachments?: LessonAttachmentPayload[];
    },
  ): Promise<LessonSummary> {
    return this.requestLecturerJson<LessonSummary>(
      `${API_BASE_URL}/lecturer/chapters/${chapterId}/lessons`,
      {
        method: 'POST',
        body: JSON.stringify(data),
      },
      'Không thể thêm bài học.',
      1,
    );
  }

  async updateLesson(
    lessonId: string,
    data: {
      title?: string;
      content?: string | null;
      videoUrl?: string | null;
      attachments?: LessonAttachmentPayload[];
    },
  ): Promise<LessonSummary> {
    return this.requestLecturerJson<LessonSummary>(
      `${API_BASE_URL}/lecturer/lessons/${lessonId}`,
      {
        method: 'PUT',
        body: JSON.stringify(data),
      },
      'Không thể cập nhật bài học.',
      1,
    );
  }

  async deleteLesson(lessonId: string): Promise<{ success: boolean; message?: string }> {
    return this.requestLecturerJson<{ success: boolean; message?: string }>(
      `${API_BASE_URL}/lecturer/lessons/${lessonId}`,
      { method: 'DELETE' },
      'Không thể xóa bài học.',
      1,
    );
  }

  async uploadVideo(file: File): Promise<{ url: string }> {
    const formData = new FormData();
    formData.append('video', file);

    return this.requestLecturerJson<{ url: string }>(
      `${API_BASE_URL}/lecturer/upload/video`,
      {
        method: 'POST',
        body: formData,
      },
      'Không thể tải lên video bài giảng.',
      1,
    );
  }

  private async uploadFileToEndpoint(
    file: File,
    endpoint: string,
    allowedTypes: string[],
    invalidTypeMsg: string,
    fallbackError: string,
  ): Promise<{ url: string }> {
    if (!file) {
      throw new Error('Vui lòng chọn tệp hợp lệ.');
    }
    if (!allowedTypes.includes(file.type)) {
      throw new Error(invalidTypeMsg);
    }
    if (file.size > 10 * 1024 * 1024) {
      throw new Error('Dung lượng tệp vượt quá giới hạn 10MB.');
    }

    const formData = new FormData();
    formData.append('file', file);

    return this.requestLecturerJson<{ url: string }>(
      `${API_BASE_URL}${endpoint}`,
      {
        method: 'POST',
        body: formData,
      },
      fallbackError,
      1,
    );
  }

  async uploadSolutionFile(file: File): Promise<{ url: string }> {
    return this.uploadFileToEndpoint(
      file,
      '/lecturer/upload/solution',
      ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf'],
      'Định dạng tệp không hợp lệ. Vui lòng chọn ảnh JPG, PNG, WEBP hoặc tài liệu PDF.',
      'Không thể tải lên tệp lời giải viết tay.',
    );
  }

  async uploadQuestionImage(file: File): Promise<{ url: string }> {
    return this.uploadFileToEndpoint(
      file,
      '/lecturer/upload/question-image',
      ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
      'Chỉ chấp nhận tệp hình ảnh (JPG, PNG, WEBP, GIF).',
      'Không thể tải lên hình ảnh minh họa.',
    );
  }

  async uploadDocument(file: File): Promise<{ url: string; originalname: string }> {
    if (!file) {
      throw new Error('Vui lòng chọn tệp tài liệu để tải lên.');
    }
    if (file.size > 30 * 1024 * 1024) {
      throw new Error('Dung lượng tệp tài liệu vượt quá giới hạn cho phép (tối đa 30MB).');
    }

    const formData = new FormData();
    formData.append('file', file);

    return this.requestLecturerJson<{ url: string; originalname: string }>(
      `${API_BASE_URL}/lecturer/upload/document`,
      {
        method: 'POST',
        body: formData,
      },
      'Không thể tải lên tệp tài liệu bài giảng.',
      1,
    );
  }

  private mapApiToAssignment(item: {
    id: string;
    title?: string;
    type?: AssessmentType;
    courseId: string;
    courseTitle?: string;
    course?: { title?: string };
    lessonId?: string | null;
    lessonTitle?: string | null;
    lesson?: { title?: string; chapter?: { title?: string } };
    chapterTitle?: string | null;
    durationMinutes?: number | null;
    status?: AssignmentStatus;
    statusText?: string;
    totalScore?: number;
    questionCount?: number;
    assignedStudentsCount?: number;
    submittedCount?: number;
    startDate?: string | null;
    dueDate?: string | null;
    assignSettings?: AssignSettings | null;
    createdAt?: string;
    updatedAt?: string;
    questions?: Array<{
      id?: string;
      content?: string;
      imageUrl?: string | null;
      type?: QuestionType;
      score?: number;
      sortOrder?: number;
      solutionText?: string | null;
      solutionFileUrl?: string | null;
      options?: Array<{
        id?: string;
        content?: string;
        imageUrl?: string | null;
        isCorrect?: boolean;
      }>;
    }>;
  }): AssignmentItem {
    const questions: QuestionItem[] = (item.questions || []).map((q, idx) => ({
      id: q.id || `q-${idx + 1}`,
      content: q.content || '',
      imageUrl: q.imageUrl || null,
      type: q.type || 'SINGLE_CHOICE',
      score: Number(q.score) || 1,
      sortOrder: q.sortOrder || idx + 1,
      solutionText: q.solutionText || '',
      solutionFileUrl: q.solutionFileUrl || null,
      options: (q.options || []).map((opt, optIdx) => ({
        id: opt.id || `opt-${optIdx + 1}`,
        content: opt.content || '',
        imageUrl: opt.imageUrl || null,
        isCorrect: Boolean(opt.isCorrect),
      })),
    }));

    const rawTotal = questions.reduce(
      (sum, q) => sum + (Number(q.score) || 0),
      0,
    );
    const totalScore = Math.round(rawTotal * 100) / 100;

    return {
      id: item.id,
      title: item.title || '',
      type: item.type || 'QUIZ',
      courseId: item.courseId,
      courseTitle: item.courseTitle || item.course?.title || 'Khóa học',
      lessonId: item.lessonId || null,
      lessonTitle: item.lessonTitle || item.lesson?.title || null,
      chapterTitle: item.chapterTitle || item.lesson?.chapter?.title || null,
      durationMinutes: item.durationMinutes ?? 15,
      status: item.status || 'DRAFT',
      statusText:
        item.statusText ||
        (item.status === 'ASSIGNED'
          ? 'Đang mở'
          : item.status === 'CLOSED'
            ? 'Đã đóng'
            : 'Bản nháp'),
      totalScore: item.totalScore ?? totalScore,
      questionCount: item.questionCount ?? questions.length,
      assignedStudentsCount: item.assignedStudentsCount ?? 0,
      submittedCount: item.submittedCount ?? 0,
      startDate: item.startDate || null,
      dueDate: item.dueDate || null,
      createdAt: item.createdAt || new Date().toISOString(),
      updatedAt: item.updatedAt || new Date().toISOString(),
      questions,
      ...(item.assignSettings ? { assignSettings: item.assignSettings } : {}),
    };
  }

  async getAssessments(courseId?: string): Promise<AssignmentItem[]> {
    if (!this.hasAuthSession()) return [];
    const url = `${API_BASE_URL}/lecturer/assessments${
      courseId ? `?courseId=${encodeURIComponent(courseId)}` : ''
    }`;
    try {
      const res = await this.fetchWithBootRetry(url, { method: 'GET' });
      if (!res.ok) {
        return [];
      }
      const data = await res.json();
      return Array.isArray(data) ? data.map((d) => this.mapApiToAssignment(d)) : [];
    } catch {
      return [];
    }
  }

  async getAssessmentById(id: string): Promise<AssignmentItem | null> {
    if (!id || !this.hasAuthSession()) return null;
    try {
      const res = await this.fetchWithBootRetry(`${API_BASE_URL}/lecturer/assessments/${id}`, {
        method: 'GET',
      });
      if (!res.ok) {
        return null;
      }
      const data = await res.json();
      return data ? this.mapApiToAssignment(data) : null;
    } catch {
      return null;
    }
  }

  async getCourseStudents(courseId: string): Promise<CourseStudentItem[]> {
    if (!courseId || !this.hasAuthSession()) return [];
    try {
      const res = await this.fetchWithBootRetry(
        `${API_BASE_URL}/lecturer/courses/${courseId}/students`,
        { method: 'GET' },
      );
      if (!res.ok) return [];
      const data = await res.json();
      return Array.isArray(data) ? data : [];
    } catch {
      return [];
    }
  }

  async createAssessment(data: {
    title: string;
    type: AssessmentType;
    courseId: string;
    lessonId?: string | null;
    durationMinutes?: number | null;
  }): Promise<AssignmentItem> {
    const payload = {
      title: data.title.trim(),
      type: data.type,
      courseId: data.courseId,
      lessonId: data.lessonId || null,
      durationMinutes: data.durationMinutes ?? 15,
      questions: [
        {
          content: 'Nội dung câu hỏi số 1...',
          type: 'SINGLE_CHOICE',
          score: 10,
          sortOrder: 1,
          solutionText: '',
          options: [
            { content: 'Lựa chọn A', isCorrect: true, sortOrder: 1 },
            { content: 'Lựa chọn B', isCorrect: false, sortOrder: 2 },
            { content: 'Lựa chọn C', isCorrect: false, sortOrder: 3 },
            { content: 'Lựa chọn D', isCorrect: false, sortOrder: 4 },
          ],
        },
      ],
    };

    const created = await this.requestLecturerJson<Parameters<LecturerService['mapApiToAssignment']>[0]>(
      `${API_BASE_URL}/lecturer/assessments`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      'Không thể tạo bài tập.',
      1,
    );
    return this.mapApiToAssignment(created);
  }

  async saveAssessment(
    assignment: AssignmentItem,
    options?: {
      notifyStudents?: boolean;
      targetStudentIds?: string[];
      keepalive?: boolean;
      skipQuestions?: boolean;
    },
  ): Promise<AssignmentItem> {
    const payload = {
      title: assignment.title.trim(),
      type: assignment.type,
      courseId: assignment.courseId,
      lessonId: assignment.lessonId || null,
      durationMinutes: assignment.durationMinutes,
      startDate: assignment.startDate,
      dueDate: assignment.dueDate,
      ...(assignment.assignSettings !== undefined
        ? { assignSettings: assignment.assignSettings }
        : {}),
      ...(options?.notifyStudents !== undefined
        ? { notifyStudents: options.notifyStudents }
        : {}),
      targetStudentIds: options?.targetStudentIds,
      ...(options?.skipQuestions
        ? {}
        : {
            questions: assignment.questions.map((q, idx) => ({
              ...(isUuid(q.id) ? { id: q.id } : {}),
              content: q.content,
              imageUrl: q.imageUrl?.trim() || null,
              type: q.type,
              score: Number(q.score) || 1,
              sortOrder: idx + 1,
              solutionText: q.solutionText || null,
              solutionFileUrl: q.solutionFileUrl || null,
              options: q.options.map((opt, optIdx) => ({
                ...(isUuid(opt.id) ? { id: opt.id } : {}),
                content: opt.content,
                imageUrl: opt.imageUrl?.trim() || null,
                isCorrect: Boolean(opt.isCorrect),
                sortOrder: optIdx + 1,
              })),
            })),
          }),
    };

    const updated = await this.requestLecturerJson<Parameters<LecturerService['mapApiToAssignment']>[0]>(
      `${API_BASE_URL}/lecturer/assessments/${assignment.id}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
        ...(options?.keepalive ? { keepalive: true } : {}),
      },
      'Không thể lưu bài tập.',
      1,
    );
    return this.mapApiToAssignment(updated);
  }

  async updateAssessment(
    id: string,
    data: {
      title?: string;
      type?: AssessmentType;
      courseId?: string;
      lessonId?: string | null;
      durationMinutes?: number | null;
      startDate?: string | null;
      dueDate?: string | null;
    },
  ): Promise<AssignmentItem> {
    const updated = await this.requestLecturerJson<Parameters<LecturerService['mapApiToAssignment']>[0]>(
      `${API_BASE_URL}/lecturer/assessments/${id}`,
      {
        method: 'PUT',
        body: JSON.stringify(data),
      },
      'Không thể cập nhật bài tập.',
      1,
    );
    return this.mapApiToAssignment(updated);
  }

  async deleteAssessment(id: string): Promise<boolean> {
    if (!id || !this.hasAuthSession()) return false;
    try {
      const res = await this.fetchWithBootRetry(
        `${API_BASE_URL}/lecturer/assessments/${id}`,
        { method: 'DELETE' },
        1,
      );
      return res.ok;
    } catch {
      return false;
    }
  }

  async notifyStudentsAboutAssessment(
    assessmentId: string,
    options?: { targetStudentIds?: string[]; force?: boolean; customMessage?: string },
  ): Promise<{ success: boolean; notifiedCount: number; message: string }> {
    return this.requestLecturerJson<{ success: boolean; notifiedCount: number; message: string }>(
      `${API_BASE_URL}/lecturer/assessments/${assessmentId}/notify`,
      {
        method: 'POST',
        body: JSON.stringify(options || {}),
      },
      'Không thể gửi thông báo.',
      1,
    );
  }

  async getAssessmentResults(
    assessmentId: string,
  ): Promise<AssessmentResultsSummary | null> {
    if (!assessmentId || !this.hasAuthSession()) return null;

    try {
      const res = await this.fetchWithBootRetry(
        `${API_BASE_URL}/lecturer/assessments/${assessmentId}/results`,
        { method: 'GET' },
      );
      if (!res.ok) {
        return null;
      }
      const data = await res.json();
      return data as AssessmentResultsSummary;
    } catch {
      return null;
    }
  }

  async getMonitoredStudents(
    courseId?: string,
  ): Promise<MonitoredStudentsResponse> {
    const emptyResponse: MonitoredStudentsResponse = {
      summary: {
        totalStudents: 0,
        activeStudents: 0,
        completedStudents: 0,
        atRiskStudents: 0,
        averageProgress: 0,
      },
      students: [],
    };
    if (!this.hasAuthSession()) return emptyResponse;

    const url = `${API_BASE_URL}/lecturer/students${
      courseId && courseId !== 'ALL'
        ? `?courseId=${encodeURIComponent(courseId)}`
        : ''
    }`;

    const data = await this.requestLecturerJson<MonitoredStudentsResponse | null>(
      url,
      { method: 'GET' },
      'Không thể tải danh sách học sinh.',
    );
    return data || emptyResponse;
  }

  async getStudentProgress(
    studentId: string,
    courseId: string,
  ): Promise<StudentProgressDetailResponse | null> {
    if (!studentId || !courseId || !this.hasAuthSession()) return null;

    return this.requestLecturerJson<StudentProgressDetailResponse>(
      `${API_BASE_URL}/lecturer/students/${encodeURIComponent(
        studentId,
      )}/progress?courseId=${encodeURIComponent(courseId)}`,
      { method: 'GET' },
      'Không thể tải tiến độ học tập của học sinh.',
    );
  }

  async saveStudentProgressNote(
    studentId: string,
    courseId: string,
    note: string,
    noteId?: string,
  ): Promise<{
    success: boolean;
    teacherNote: string;
    teacherEvaluations: TeacherEvaluationItem[];
  }> {
    return this.requestLecturerJson<{
      success: boolean;
      teacherNote: string;
      teacherEvaluations: TeacherEvaluationItem[];
    }>(
      `${API_BASE_URL}/lecturer/students/${encodeURIComponent(studentId)}/progress-note`,
      {
        method: 'PATCH',
        body: JSON.stringify({ courseId, note, ...(noteId ? { noteId } : {}) }),
      },
      'Không thể lưu nhận xét học sinh.',
      1,
    );
  }

  async deleteStudentProgressNote(
    studentId: string,
    courseId: string,
    noteId: string,
  ): Promise<{
    success: boolean;
    teacherNote: string;
    teacherEvaluations: TeacherEvaluationItem[];
  }> {
    return this.requestLecturerJson<{
      success: boolean;
      teacherNote: string;
      teacherEvaluations: TeacherEvaluationItem[];
    }>(
      `${API_BASE_URL}/lecturer/students/${encodeURIComponent(studentId)}/progress-note/${encodeURIComponent(noteId)}?courseId=${encodeURIComponent(courseId)}`,
      {
        method: 'DELETE',
      },
      'Không thể xóa nhận xét học sinh.',
      1,
    );
  }

  async gradeSubmission(
    submissionId: string,
    grades: Array<{ questionId: string; score: number }>,
    feedback: string,
  ): Promise<{ success: boolean; submissionId: string; score: number; feedback: string }> {
    return this.requestLecturerJson<{
      success: boolean;
      submissionId: string;
      score: number;
      feedback: string;
    }>(
      `${API_BASE_URL}/lecturer/submissions/${submissionId}/grade`,
      {
        method: 'PUT',
        body: JSON.stringify({ grades, feedback: feedback.trim() }),
      },
      'Không thể lưu điểm và lời phê.',
      1,
    );
  }

  async saveSubmissionFeedback(
    submissionId: string,
    feedback: string,
  ): Promise<boolean> {
    try {
      const res = await this.fetchWithBootRetry(
        `${API_BASE_URL}/lecturer/submissions/${submissionId}/feedback`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ feedback: feedback.trim() }),
        },
        1,
      );
      if (res.ok) {
        try {
          localStorage.setItem(`tku_feedback_${submissionId}`, feedback.trim());
        } catch (err) {
          void err;
        }
        return true;
      }
      return false;
    } catch {
      try {
        localStorage.setItem(`tku_feedback_${submissionId}`, feedback.trim());
        return true;
      } catch {
        return false;
      }
    }
  }

  async getLecturerDiscussions(params?: {
    courseId?: string;
    status?: string;
    search?: string;
  }): Promise<LecturerDiscussionsResponse> {
    if (!this.hasAuthSession()) {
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
    const query = new URLSearchParams();
    if (params?.courseId) query.append('courseId', params.courseId);
    if (params?.status) query.append('status', params.status);
    if (params?.search) query.append('search', params.search);

    return this.requestLecturerJson<LecturerDiscussionsResponse>(
      `${API_BASE_URL}/lecturer/discussions?${query.toString()}`,
      { method: 'GET' },
      'Không thể tải danh sách thảo luận học sinh.',
    );
  }

  async replyDiscussion(
    courseId: string,
    lessonId: string,
    parentId: string,
    content: string,
    videoTimestamp?: number | null,
  ) {
    return this.requestLecturerJson(
      `${API_BASE_URL}/courses/${courseId}/lessons/${lessonId}/comments`,
      {
        method: 'POST',
        body: JSON.stringify({
          content,
          parentId,
          videoTimestamp: videoTimestamp ?? null,
        }),
      },
      'Không thể gửi câu trả lời.',
      1,
    );
  }

  async getQuestionBank(params?: {
    courseId?: string;
    topic?: string;
    difficulty?: string;
    type?: string;
    search?: string;
    scope?: 'ALL' | 'MINE' | 'SHARED';
  }): Promise<QuestionBankResponse> {
    const query = new URLSearchParams();
    if (params?.courseId && params.courseId !== 'ALL') {
      query.append('courseId', params.courseId);
    }
    if (params?.topic && params.topic !== 'ALL') {
      query.append('topic', params.topic);
    }
    if (params?.difficulty && params.difficulty !== 'ALL') {
      query.append('difficulty', params.difficulty);
    }
    if (params?.type && params.type !== 'ALL') {
      query.append('type', params.type);
    }
    if (params?.search?.trim()) {
      query.append('search', params.search.trim());
    }
    if (params?.scope) {
      query.append('scope', params.scope);
    }
    const qs = query.toString();
    return this.requestLecturerJson<QuestionBankResponse>(
      `${API_BASE_URL}/lecturer/question-bank${qs ? `?${qs}` : ''}`,
      { method: 'GET' },
      'Không thể tải ngân hàng câu hỏi.',
      1,
    );
  }

  async createQuestionBankItem(
    payload: UpsertQuestionBankPayload,
  ): Promise<QuestionBankItem> {
    return this.requestLecturerJson<QuestionBankItem>(
      `${API_BASE_URL}/lecturer/question-bank`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      'Không thể tạo câu hỏi vào ngân hàng.',
      1,
    );
  }

  async updateQuestionBankItem(
    itemId: string,
    payload: Partial<UpsertQuestionBankPayload>,
  ): Promise<QuestionBankItem> {
    return this.requestLecturerJson<QuestionBankItem>(
      `${API_BASE_URL}/lecturer/question-bank/${encodeURIComponent(itemId)}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
      'Không thể cập nhật câu hỏi trong ngân hàng.',
      1,
    );
  }

  async deleteQuestionBankItem(itemId: string): Promise<{ success: boolean }> {
    return this.requestLecturerJson<{ success: boolean }>(
      `${API_BASE_URL}/lecturer/question-bank/${encodeURIComponent(itemId)}`,
      { method: 'DELETE' },
      'Không thể xóa câu hỏi khỏi ngân hàng.',
      1,
    );
  }

  async importAssessmentQuestionsToBank(payload: {
    assessmentId: string;
    topic: string;
    difficulty?: QuestionDifficultyLevel;
    isShared?: boolean;
    questionIds?: string[];
  }): Promise<{ importedCount: number }> {
    return this.requestLecturerJson<{ importedCount: number }>(
      `${API_BASE_URL}/lecturer/question-bank/import-from-assessment`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      'Không thể lưu câu hỏi từ bài kiểm tra vào ngân hàng.',
      1,
    );
  }

  async pickFromQuestionBank(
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
    assessment: AssignmentItem;
  }> {
    return this.requestLecturerJson<{
      addedCount: number;
      breakdown: Record<QuestionDifficultyLevel, number>;
      shortages: Array<{
        difficulty: QuestionDifficultyLevel;
        requested: number;
        picked: number;
      }>;
      assessment: AssignmentItem;
    }>(
      `${API_BASE_URL}/lecturer/assessments/${encodeURIComponent(assessmentId)}/pick-from-bank`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      'Không thể bốc câu hỏi từ ngân hàng vào đề.',
      1,
    );
  }

  async getLessonFlashcards(lessonId: string): Promise<{
    lessonTitle: string;
    courseTitle: string;
    flashcards: LessonFlashcardItem[];
  }> {
    return this.requestLecturerJson(
      `${API_BASE_URL}/lecturer/lessons/${encodeURIComponent(lessonId)}/flashcards`,
      { method: 'GET' },
      'Không thể tải danh sách thẻ ghi nhớ.',
      1,
    );
  }

  async saveLessonFlashcards(
    lessonId: string,
    flashcards: LessonFlashcardInput[],
  ): Promise<{
    lessonTitle: string;
    courseTitle: string;
    flashcards: LessonFlashcardItem[];
  }> {
    return this.requestLecturerJson(
      `${API_BASE_URL}/lecturer/lessons/${encodeURIComponent(lessonId)}/flashcards`,
      {
        method: 'PUT',
        body: JSON.stringify({ flashcards }),
      },
      'Không thể lưu danh sách thẻ ghi nhớ.',
      1,
    );
  }

  async autoGenerateLessonFlashcards(lessonId: string): Promise<{
    suggestions: LessonFlashcardInput[];
    usedAi: boolean;
  }> {
    return this.requestLecturerJson(
      `${API_BASE_URL}/lecturer/lessons/${encodeURIComponent(lessonId)}/flashcards/auto-generate`,
      { method: 'POST' },
      'Không thể tạo gợi ý thẻ ghi nhớ tự động.',
      1,
    );
  }

  async getCourseGradebook(
    courseId: string,
    month?: string,
  ): Promise<CourseGradebookExportResponse> {
    const qs = month ? `?month=${encodeURIComponent(month)}` : '';
    return this.requestLecturerJson<CourseGradebookExportResponse>(
      `${API_BASE_URL}/lecturer/courses/${encodeURIComponent(courseId)}/gradebook${qs}`,
      { method: 'GET' },
      'Không thể tải dữ liệu bảng điểm khóa học.',
      1,
    );
  }

  async getFeedbackAnalytics(params?: {
    courseId?: string;
    understanding?: 'ALL' | 'EASY' | 'NEED_EXPLANATION';
  }): Promise<LecturerFeedbackAnalyticsResponse> {
    const query = new URLSearchParams();
    if (params?.courseId && params.courseId !== 'ALL') {
      query.append('courseId', params.courseId);
    }
    if (params?.understanding && params.understanding !== 'ALL') {
      query.append('understanding', params.understanding);
    }
    const qs = query.toString();
    return this.requestLecturerJson<LecturerFeedbackAnalyticsResponse>(
      `${API_BASE_URL}/lecturer/feedbacks${qs ? `?${qs}` : ''}`,
      { method: 'GET' },
      'Không thể tải dữ liệu phản hồi bài giảng.',
      1,
    );
  }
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

export interface QuestionBankItem {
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
  items: QuestionBankItem[];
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
  options?: Array<{ content: string; imageUrl?: string | null; isCorrect: boolean; sortOrder?: number }>;
}

export interface LessonFlashcardInput {
  id?: string;
  frontText: string;
  backText: string;
  hint?: string | null;
  imageUrl?: string | null;
}

export interface LessonFlashcardItem {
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

export interface LecturerDiscussionReply {
  id: string;
  content: string;
  videoTimestamp?: number | null;
  isPinned: boolean;
  createdAt: string;
  user: {
    id: string;
    fullName: string;
    avatarUrl?: string | null;
    role: string;
  };
}

export interface LecturerDiscussionQuestion {
  id: string;
  content: string;
  videoTimestamp?: number | null;
  isPinned: boolean;
  createdAt: string;
  updatedAt: string;
  student: {
    id: string;
    fullName: string;
    avatarUrl?: string | null;
    role: string;
  };
  course: {
    id: string;
    title: string;
  };
  lesson: {
    id: string;
    title: string;
  };
  chapter: {
    id: string;
    title: string;
  };
  repliesCount: number;
  hasTeacherReply: boolean;
  replies: LecturerDiscussionReply[];
}

export interface LecturerDiscussionsResponse {
  stats: {
    totalQuestions: number;
    unansweredCount: number;
    answeredCount: number;
    timestampedCount: number;
  };
  questions: LecturerDiscussionQuestion[];
  courses: Array<{ id: string; title: string }>;
}

export const lecturerService = new LecturerService();
