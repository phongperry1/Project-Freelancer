import { authService } from './auth.service';

export interface PublicCourseTeacher {
  id: string;
  fullName: string;
  avatarUrl?: string | null;
}

export interface PublicCourseItem {
  id: string;
  title: string;
  description?: string | null;
  thumbnailUrl?: string | null;
  status: string;
  createdAt: string;
  updatedAt: string;
  teacher: PublicCourseTeacher;
  studentCount: number;
  chapterCount: number;
  lessonCount: number;
  grade: '10' | '11' | '12' | 'exam' | 'other';
  isEnrolled?: boolean;
}

export interface LessonNoteItem {
  id: string;
  lessonId: string;
  studentId: string;
  videoTimestamp: number | null;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateLessonNotePayload {
  content: string;
  videoTimestamp?: number | null;
}

export interface UpdateLessonNotePayload {
  content?: string;
  videoTimestamp?: number | null;
}

export interface StudentLessonItem {
  id: string;
  title: string;
  sortOrder: number;
  chapterId: string;
  chapterTitle: string;
  chapterOrder: number;
  courseId: string;
  courseTitle: string;
  courseGrade: '10' | '11' | '12' | 'exam' | 'other';
  teacher: PublicCourseTeacher;
  hasVideo: boolean;
  videoUrl?: string | null;
  hasContent: boolean;
  isEnrolled: boolean;
  isCompleted: boolean;
  progressPercent: number;
  lastPosition: number;
  updatedAt?: string | null;
}

export interface StudentEnrolledCourseItem {
  id: string;
  title: string;
  grade: string;
  totalLessons: number;
  completedLessons: number;
  progressPercent: number;
}

export interface StudentLessonsOverviewResponse {
  lessons: StudentLessonItem[];
  total: number;
  recentLesson: StudentLessonItem | null;
  enrolledCourses: StudentEnrolledCourseItem[];
  stats: {
    totalLessons: number;
    completedLessons: number;
    inProgressLessons: number;
    notStartedLessons: number;
    averageProgress: number;
  };
}

export interface PublicCoursesResponse {
  courses: PublicCourseItem[];
  total: number;
}

export interface PublicCourseDetailLesson {
  id: string;
  title: string;
  sortOrder: number;
}

export interface PublicCourseDetailChapter {
  id: string;
  title: string;
  sortOrder: number;
  lessons: PublicCourseDetailLesson[];
}

export interface PublicCourseDetailResponse extends PublicCourseItem {
  chapters: PublicCourseDetailChapter[];
}

export interface LearningLessonItem {
  id: string;
  title: string;
  sortOrder: number;
  chapterId: string;
  hasVideo: boolean;
  videoUrl?: string | null;
  content?: string | null;
  isCompleted: boolean;
  progressPercent: number;
  lastPosition: number;
}

export interface LearningChapterItem {
  id: string;
  title: string;
  sortOrder: number;
  lessons: LearningLessonItem[];
}

export interface CourseLearningRoomResponse {
  course: {
    id: string;
    title: string;
    grade: string;
    description: string | null;
    thumbnailUrl: string | null;
    teacher: PublicCourseTeacher;
  };
  enrollment: {
    enrolledAt: string;
    progressPercent: number;
    completedAt: string | null;
  };
  chapters: LearningChapterItem[];
  totalLessons: number;
  completedLessons: number;
  progressPercent: number;
  currentLessonId: string | null;
}

export interface StudentAssessmentItem {
  id: string;
  courseId: string;
  lessonId: string | null;
  lessonTitle: string | null;
  title: string;
  type: 'QUIZ' | 'TEST' | 'EXAM';
  durationMinutes: number | null;
  startDate: string | null;
  dueDate: string | null;
  totalQuestions: number;
  submissionsCount: number;
  bestScore: number | null;
  latestSubmission: {
    id: string;
    attemptNumber: number;
    score: number | null;
    submittedAt: string | null;
  } | null;
}

export interface CommentUser {
  id: string;
  fullName: string;
  avatarUrl?: string | null;
  role: 'STUDENT' | 'TEACHER' | 'ADMIN';
}

export interface LessonCommentItem {
  id: string;
  lessonId: string;
  userId: string;
  parentId?: string | null;
  content: string;
  videoTimestamp?: number | null;
  isPinned: boolean;
  createdAt: string;
  updatedAt: string;
  user: CommentUser;
  replies?: LessonCommentItem[];
  replyCount?: number;
}

export interface LessonCommentsResponse {
  lessonId: string;
  lessonTitle: string;
  totalQuestions: number;
  comments: LessonCommentItem[];
}

export interface CreateCommentPayload {
  content: string;
  parentId?: string;
  videoTimestamp?: number | null;
}

export interface PublicDiscussionReply {
  id: string;
  content: string;
  isPinned: boolean;
  createdAt: string;
  updatedAt: string;
  userId: string;
  user: CommentUser;
}

export interface PublicDiscussionItem {
  id: string;
  content: string;
  videoTimestamp?: number | null;
  isPinned: boolean;
  createdAt: string;
  updatedAt: string;
  userId: string;
  user: CommentUser;
  lessonId: string;
  lessonTitle: string;
  chapterId: string;
  chapterTitle: string;
  courseId: string;
  courseTitle: string;
  courseGrade: '10' | '11' | '12' | 'exam' | 'other';
  teacher: PublicCourseTeacher;
  replyCount: number;
  hasTeacherReply: boolean;
  replies: PublicDiscussionReply[];
}

export interface PublicDiscussionsResponse {
  questions: PublicDiscussionItem[];
  total: number;
  stats: {
    totalQuestions: number;
    answeredCount: number;
    waitingCount: number;
  };
}

export interface LessonAiMessage {
  id: string;
  sessionId?: string;
  question: string;
  answer: string;
  createdAt: string;
}

export interface LessonAiSessionItem {
  sessionId: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messageCount: number;
}

export interface LessonAiSessionsResponse {
  lessonId: string;
  lessonTitle: string;
  totalSessions: number;
  sessions: LessonAiSessionItem[];
}

export interface LessonAiHistoryResponse {
  lessonId: string;
  lessonTitle: string;
  activeSessionId?: string | null;
  totalMessages: number;
  history: LessonAiMessage[];
}

export interface TakeAssessmentQuestionOption {
  id: string;
  content: string;
  sortOrder: number;
}

export interface TakeAssessmentQuestion {
  id: string;
  content: string;
  type: 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE' | 'TRUE_FALSE' | 'TEXT';
  score: number;
  sortOrder: number;
  options: TakeAssessmentQuestionOption[];
}

export interface TakeAssessmentResponse {
  assessment: {
    id: string;
    courseId: string;
    courseTitle: string;
    courseGrade: string;
    lessonId: string | null;
    lessonTitle: string | null;
    title: string;
    type: 'QUIZ' | 'TEST' | 'EXAM';
    durationMinutes: number | null;
    startDate: string | null;
    dueDate: string | null;
    totalQuestions: number;
    attemptNumber: number;
  };
  questions: TakeAssessmentQuestion[];
}

export interface SubmitAssessmentPayload {
  answers: Array<{
    questionId: string;
    selectedOptionId?: string;
    selectedOptionIds?: string[];
    answerText?: string;
  }>;
}

export interface SubmitAssessmentResponse {
  submissionId: string;
  attemptNumber: number;
  score: number;
  totalQuestions: number;
  correctCount: number;
  wrongCount: number;
  skippedCount: number;
  submittedAt: string;
}

export interface AssessmentResultQuestionOption {
  id: string;
  content: string;
  isCorrect: boolean;
  sortOrder: number;
}

export interface AssessmentResultQuestion {
  id: string;
  content: string;
  type: 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE' | 'TRUE_FALSE' | 'TEXT';
  score: number;
  sortOrder: number;
  solutionText: string | null;
  solutionFileUrl: string | null;
  selectedOptionId: string | null;
  selectedOptionIds?: string[];
  answerText: string | null;
  isCorrect: boolean;
  options: AssessmentResultQuestionOption[];
}

export interface AssessmentResultResponse {
  submission: {
    id: string;
    attemptNumber: number;
    score: number | null;
    feedback?: string | null;
    submittedAt: string | null;
    createdAt: string;
  };
  assessment: {
    id: string;
    courseId: string;
    courseTitle: string;
    lessonId: string | null;
    lessonTitle: string | null;
    title: string;
    type: 'QUIZ' | 'TEST' | 'EXAM';
    durationMinutes: number | null;
    totalQuestions: number;
  };
  stats: {
    totalQuestions: number;
    correctCount: number;
    wrongCount: number;
    skippedCount: number;
  };
  questions: AssessmentResultQuestion[];
}

export interface AssessmentHistoryItem {
  id: string;
  attemptNumber: number;
  score: number | null;
  submittedAt: string | null;
  createdAt: string;
}

export interface AssessmentHistoryResponse {
  assessment: {
    id: string;
    title: string;
    type: 'QUIZ' | 'TEST' | 'EXAM';
    durationMinutes: number | null;
    totalQuestions: number;
  } | null;
  history: AssessmentHistoryItem[];
}

const RAW_API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api/v1';
const API_BASE_URL = RAW_API_URL.replace(/\/+$/, '');

async function requestCourseJson<T>(
  url: string,
  init: RequestInit,
  fallbackError: string | ((status: number) => string),
  options?: { optionalAuth?: boolean; unauthenticatedMessage?: string },
): Promise<T> {
  const response = await authService.fetchWithAuth(
    url,
    {
      ...init,
      headers: {
        Accept: 'application/json',
        ...(init.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...init.headers,
      },
    },
    options,
  );

  const payload = (await response.json().catch(() => null)) as
    | (T & { message?: string })
    | { message?: string }
    | null;

  if (!response.ok) {
    const defaultMessage =
      typeof fallbackError === 'function' ? fallbackError(response.status) : fallbackError;
    throw new Error(
      (payload && typeof payload === 'object' && 'message' in payload ? payload.message : undefined) ||
        defaultMessage,
    );
  }

  return payload as T;
}

export const courseService = {
  async getPublicCourses(params?: {
    grade?: string;
    search?: string;
  }): Promise<PublicCoursesResponse> {
    const searchParams = new URLSearchParams();
    if (params?.grade && params.grade !== 'all') {
      searchParams.set('grade', params.grade);
    }
    if (params?.search?.trim()) {
      searchParams.set('search', params.search.trim());
    }

    const queryString = searchParams.toString();
    const url = `${API_BASE_URL}/courses${queryString ? `?${queryString}` : ''}`;

    return requestCourseJson<PublicCoursesResponse>(
      url,
      { method: 'GET' },
      (status) => `Không thể tải danh sách khóa học (Mã lỗi: ${status})`,
      { optionalAuth: true },
    );
  },

  async getPublicCourseById(id: string): Promise<PublicCourseDetailResponse> {
    const url = `${API_BASE_URL}/courses/${encodeURIComponent(id)}`;

    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
    });

    if (!response.ok) {
      const errorJson = (await response.json().catch(() => null)) as {
        message?: string;
      } | null;
      throw new Error(
        errorJson?.message || `Không thể tải thông tin khóa học (Mã lỗi: ${response.status})`,
      );
    }

    return (await response.json()) as PublicCourseDetailResponse;
  },

  async checkMyEnrollment(
    courseId: string,
  ): Promise<{ isEnrolled: boolean; enrolledAt?: string | null }> {
    const url = `${API_BASE_URL}/courses/${encodeURIComponent(courseId)}/my-enrollment`;
    const response = await authService.fetchWithAuth(
      url,
      {
        method: 'GET',
        headers: { Accept: 'application/json' },
      },
      { optionalAuth: true },
    );

    if (!response.ok) {
      return { isEnrolled: false, enrolledAt: null };
    }

    return (await response.json()) as {
      isEnrolled: boolean;
      enrolledAt?: string | null;
    };
  },

  async enrollWithKey(
    courseId: string,
    key: string,
  ): Promise<{
    success: boolean;
    message: string;
    courseId: string;
    enrolledAt: string;
  }> {
    const url = `${API_BASE_URL}/courses/${encodeURIComponent(courseId)}/enroll-with-key`;
    return requestCourseJson(
      url,
      {
        method: 'POST',
        body: JSON.stringify({ key: key.trim().toUpperCase() }),
      },
      'Không thể kích hoạt mã key. Vui lòng kiểm tra lại.',
      { unauthenticatedMessage: 'Vui lòng đăng nhập tài khoản học sinh để kích hoạt mã Key.' },
    );
  },

  async enrollFree(courseId: string): Promise<{
    success: boolean;
    message: string;
    courseId: string;
    enrolledAt: string;
  }> {
    const url = `${API_BASE_URL}/courses/${encodeURIComponent(courseId)}/enroll-free`;
    return requestCourseJson(
      url,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      },
      'Không thể đăng ký khóa học. Vui lòng thử lại.',
      { unauthenticatedMessage: 'Vui lòng đăng nhập tài khoản học sinh để đăng ký khóa học.' },
    );
  },

  async getCourseLearningRoom(courseId: string): Promise<CourseLearningRoomResponse> {
    const url = `${API_BASE_URL}/courses/${encodeURIComponent(courseId)}/learn`;
    return requestCourseJson<CourseLearningRoomResponse>(
      url,
      { method: 'GET' },
      'Không thể tải dữ liệu phòng học.',
      { unauthenticatedMessage: 'Vui lòng đăng nhập để vào phòng học.' },
    );
  },

  async updateLessonProgress(
    courseId: string,
    lessonId: string,
    data: { isCompleted?: boolean; lastPosition?: number; progressPercent?: number },
  ): Promise<{
    lessonProgress: {
      studentId: string;
      lessonId: string;
      isCompleted: boolean;
      lastPosition: number;
      progressPercent: number;
    };
    courseProgressPercent: number;
  }> {
    const url = `${API_BASE_URL}/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}/progress`;
    return requestCourseJson(
      url,
      {
        method: 'POST',
        body: JSON.stringify(data),
      },
      'Không thể cập nhật tiến độ bài học.',
      { unauthenticatedMessage: 'Vui lòng đăng nhập để lưu tiến độ học tập.' },
    );
  },

  async getStudentAssessments(courseId: string, lessonId?: string): Promise<StudentAssessmentItem[]> {
    const query = lessonId ? `?lessonId=${encodeURIComponent(lessonId)}` : '';
    const url = `${API_BASE_URL}/courses/${encodeURIComponent(courseId)}/assessments${query}`;
    return requestCourseJson<StudentAssessmentItem[]>(
      url,
      { method: 'GET' },
      'Không thể tải danh sách bài tập.',
      { unauthenticatedMessage: 'Vui lòng đăng nhập để xem danh sách bài kiểm tra.' },
    );
  },

  async getAssessmentForTake(courseId: string, assessmentId: string): Promise<TakeAssessmentResponse> {
    const url = `${API_BASE_URL}/courses/${encodeURIComponent(courseId)}/assessments/${encodeURIComponent(assessmentId)}/take`;
    return requestCourseJson<TakeAssessmentResponse>(
      url,
      { method: 'GET' },
      'Không thể tải dữ liệu đề thi.',
      { unauthenticatedMessage: 'Vui lòng đăng nhập để làm bài thi.' },
    );
  },

  async submitAssessment(
    courseId: string,
    assessmentId: string,
    payload: SubmitAssessmentPayload,
  ): Promise<SubmitAssessmentResponse> {
    const url = `${API_BASE_URL}/courses/${encodeURIComponent(courseId)}/assessments/${encodeURIComponent(assessmentId)}/submit`;
    return requestCourseJson<SubmitAssessmentResponse>(
      url,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      'Không thể nộp bài thi.',
      { unauthenticatedMessage: 'Vui lòng đăng nhập để nộp bài.' },
    );
  },

  async getAssessmentResult(
    courseId: string,
    assessmentId: string,
    submissionId: string,
  ): Promise<AssessmentResultResponse> {
    const url = `${API_BASE_URL}/courses/${encodeURIComponent(courseId)}/assessments/${encodeURIComponent(assessmentId)}/results/${encodeURIComponent(submissionId)}`;
    return requestCourseJson<AssessmentResultResponse>(
      url,
      { method: 'GET' },
      'Không thể tải kết quả bài thi.',
      { unauthenticatedMessage: 'Vui lòng đăng nhập để xem kết quả.' },
    );
  },

  async getAssessmentHistory(courseId: string, assessmentId: string): Promise<AssessmentHistoryResponse> {
    const url = `${API_BASE_URL}/courses/${encodeURIComponent(courseId)}/assessments/${encodeURIComponent(assessmentId)}/history`;
    return requestCourseJson<AssessmentHistoryResponse>(
      url,
      { method: 'GET' },
      'Không thể tải lịch sử thi.',
      { unauthenticatedMessage: 'Vui lòng đăng nhập để xem lịch sử thi.' },
    );
  },

  async getPublicDiscussions(params?: {
    grade?: string;
    search?: string;
    courseId?: string;
    status?: string;
  }): Promise<PublicDiscussionsResponse> {
    const queryParams = new URLSearchParams();
    if (params?.grade && params.grade !== 'all') {
      queryParams.set('grade', params.grade);
    }
    if (params?.search?.trim()) {
      queryParams.set('search', params.search.trim());
    }
    if (params?.courseId) {
      queryParams.set('courseId', params.courseId);
    }
    if (params?.status && params.status !== 'ALL') {
      queryParams.set('status', params.status);
    }

    const qs = queryParams.toString();
    const url = `${API_BASE_URL}/courses/discussions${qs ? `?${qs}` : ''}`;
    return requestCourseJson<PublicDiscussionsResponse>(
      url,
      { method: 'GET' },
      'Không thể tải danh sách câu hỏi thảo luận.',
      { optionalAuth: true },
    );
  },

  async getLessonComments(courseId: string, lessonId: string): Promise<LessonCommentsResponse> {
    const url = `${API_BASE_URL}/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}/comments`;
    return requestCourseJson<LessonCommentsResponse>(
      url,
      { method: 'GET' },
      'Không thể tải danh sách thảo luận bài học.',
      { optionalAuth: true },
    );
  },

  async createLessonComment(
    courseId: string,
    lessonId: string,
    payload: CreateCommentPayload,
  ): Promise<LessonCommentItem> {
    const url = `${API_BASE_URL}/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}/comments`;
    return requestCourseJson<LessonCommentItem>(
      url,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      'Không thể gửi bình luận.',
      { unauthenticatedMessage: 'Vui lòng đăng nhập để tham gia thảo luận.' },
    );
  },

  async togglePinComment(
    courseId: string,
    lessonId: string,
    commentId: string,
  ): Promise<LessonCommentItem> {
    const url = `${API_BASE_URL}/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}/comments/${encodeURIComponent(commentId)}/pin`;
    return requestCourseJson<LessonCommentItem>(
      url,
      { method: 'PATCH' },
      'Không thể ghim câu trả lời này.',
      { unauthenticatedMessage: 'Vui lòng đăng nhập để thao tác.' },
    );
  },

  async deleteLessonComment(
    courseId: string,
    lessonId: string,
    commentId: string,
  ): Promise<{ success: boolean; message: string }> {
    const url = `${API_BASE_URL}/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}/comments/${encodeURIComponent(commentId)}`;
    return requestCourseJson(
      url,
      { method: 'DELETE' },
      'Không thể xóa bình luận.',
      { unauthenticatedMessage: 'Vui lòng đăng nhập để xóa bình luận.' },
    );
  },

  async getLessonAiSessions(
    courseId: string,
    lessonId: string,
  ): Promise<LessonAiSessionsResponse> {
    const url = `${API_BASE_URL}/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}/ai/sessions`;
    return requestCourseJson<LessonAiSessionsResponse>(
      url,
      { method: 'GET' },
      'Không thể tải danh sách đoạn chat.',
      { unauthenticatedMessage: 'Vui lòng đăng nhập để sử dụng Trợ lý Gia sư AI.' },
    );
  },

  async getLessonAiHistory(
    courseId: string,
    lessonId: string,
    sessionId?: string,
  ): Promise<LessonAiHistoryResponse> {
    let url = `${API_BASE_URL}/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}/ai/history`;
    if (sessionId) {
      url += `?sessionId=${encodeURIComponent(sessionId)}`;
    }
    return requestCourseJson<LessonAiHistoryResponse>(
      url,
      { method: 'GET' },
      'Không thể tải lịch sử trò chuyện AI.',
      { unauthenticatedMessage: 'Vui lòng đăng nhập để sử dụng Trợ lý Gia sư AI.' },
    );
  },

  async askLessonAi(
    courseId: string,
    lessonId: string,
    question: string,
    sessionId?: string,
  ): Promise<LessonAiMessage> {
    const url = `${API_BASE_URL}/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}/ai/ask`;
    return requestCourseJson<LessonAiMessage>(
      url,
      {
        method: 'POST',
        body: JSON.stringify({ question, sessionId }),
      },
      'Gia sư AI hiện chưa thể phản hồi. Vui lòng thử lại sau.',
      { unauthenticatedMessage: 'Vui lòng đăng nhập để sử dụng Trợ lý Gia sư AI.' },
    );
  },

  async deleteLessonAiSession(
    courseId: string,
    lessonId: string,
    sessionId: string,
  ): Promise<{ success: boolean; message: string }> {
    const url = `${API_BASE_URL}/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}/ai/sessions/${encodeURIComponent(sessionId)}`;
    return requestCourseJson(
      url,
      { method: 'DELETE' },
      'Không thể xóa đoạn chat này.',
      { unauthenticatedMessage: 'Vui lòng đăng nhập để thao tác.' },
    );
  },

  async getStudentLessonsOverview(params?: {
    grade?: string;
    courseId?: string;
    search?: string;
  }): Promise<StudentLessonsOverviewResponse> {
    const searchParams = new URLSearchParams();
    if (params?.grade && params.grade !== 'all') {
      searchParams.set('grade', params.grade);
    }
    if (params?.courseId && params.courseId !== 'all') {
      searchParams.set('courseId', params.courseId);
    }
    if (params?.search?.trim()) {
      searchParams.set('search', params.search.trim());
    }

    const queryString = searchParams.toString();
    const url = `${API_BASE_URL}/courses/student/lessons${queryString ? `?${queryString}` : ''}`;

    return requestCourseJson<StudentLessonsOverviewResponse>(
      url,
      { method: 'GET' },
      (status) => `Không thể tải danh sách bài giảng (Mã lỗi: ${status})`,
      { optionalAuth: true },
    );
  },

  async clearLessonAiHistory(
    courseId: string,
    lessonId: string,
  ): Promise<{ success: boolean; message: string }> {
    const url = `${API_BASE_URL}/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}/ai/history`;
    return requestCourseJson(
      url,
      { method: 'DELETE' },
      'Không thể xóa lịch sử trò chuyện AI.',
      { unauthenticatedMessage: 'Vui lòng đăng nhập để thao tác.' },
    );
  },

  async getLessonNotes(courseId: string, lessonId: string): Promise<LessonNoteItem[]> {
    return requestCourseJson<LessonNoteItem[]>(
      `${API_BASE_URL}/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}/notes`,
      { method: 'GET' },
      'Không thể tải ghi chú bài học.',
      { unauthenticatedMessage: 'Vui lòng đăng nhập để xem ghi chú cá nhân.' },
    );
  },

  async createLessonNote(
    courseId: string,
    lessonId: string,
    payload: CreateLessonNotePayload,
  ): Promise<LessonNoteItem> {
    return requestCourseJson<LessonNoteItem>(
      `${API_BASE_URL}/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}/notes`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      'Không thể lưu ghi chú bài học.',
      { unauthenticatedMessage: 'Vui lòng đăng nhập để lưu ghi chú.' },
    );
  },

  async updateLessonNote(
    courseId: string,
    lessonId: string,
    noteId: string,
    payload: UpdateLessonNotePayload,
  ): Promise<LessonNoteItem> {
    return requestCourseJson<LessonNoteItem>(
      `${API_BASE_URL}/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}/notes/${encodeURIComponent(noteId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
      'Không thể cập nhật ghi chú bài học.',
      { unauthenticatedMessage: 'Vui lòng đăng nhập để sửa ghi chú.' },
    );
  },

  async deleteLessonNote(
    courseId: string,
    lessonId: string,
    noteId: string,
  ): Promise<{ success: boolean; message: string }> {
    return requestCourseJson(
      `${API_BASE_URL}/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}/notes/${encodeURIComponent(noteId)}`,
      { method: 'DELETE' },
      'Không thể xóa ghi chú bài học.',
      { unauthenticatedMessage: 'Vui lòng đăng nhập để xóa ghi chú.' },
    );
  },
};
