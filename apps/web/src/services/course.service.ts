import { authService } from './auth.service';
import { API_BASE_URL } from '../config/env';
import {
  isDatabaseAttachmentId,
  resolveAttachmentDownloadName,
  type LessonAttachmentRecord,
} from '../utils/lessonAttachments';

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
  chapters?: Array<{
    id: string;
    title: string;
    sortOrder: number;
    lessonCount?: number;
  }>;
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
  isPreview?: boolean;
  videoUrl?: string | null;
  hasContent: boolean;
  isBookmarked?: boolean;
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
    bookmarkedLessons?: number;
    averageProgress: number;
  };
}

export interface PublicCoursesResponse {
  courses: PublicCourseItem[];
  total: number;
}

export interface CoursePreviewLesson {
  id: string;
  title: string;
  sortOrder: number;
  chapterId: string;
  chapterTitle: string;
  chapterOrder: number;
  videoUrl: string;
}

export interface PublicCourseDetailLesson {
  id: string;
  title: string;
  sortOrder: number;
  hasVideo?: boolean;
  isPreview?: boolean;
}

export interface PublicCourseDetailChapter {
  id: string;
  title: string;
  sortOrder: number;
  lessons: PublicCourseDetailLesson[];
}

export interface PublicCourseDetailResponse extends PublicCourseItem {
  previewLesson?: CoursePreviewLesson | null;
  chapters: PublicCourseDetailChapter[];
}

export type LearningLessonAttachmentItem = LessonAttachmentRecord;

export interface LearningLessonItem {
  id: string;
  title: string;
  sortOrder: number;
  chapterId: string;
  hasVideo: boolean;
  videoUrl?: string | null;
  content?: string | null;
  attachments?: LearningLessonAttachmentItem[];
  isBookmarked?: boolean;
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
  maxAttempts?: number | null;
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
  imageUrl?: string | null;
  sortOrder: number;
}

export interface TakeAssessmentQuestion {
  id: string;
  content: string;
  imageUrl?: string | null;
  type: 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE' | 'TRUE_FALSE' | 'TEXT';
  score: number;
  scoreAwarded?: number | null;
  sortOrder: number;
  options: TakeAssessmentQuestionOption[];
}

export interface ExamViolationLogItem {
  type: 'TAB_SWITCH' | 'FULLSCREEN_EXIT';
  timestamp: string;
  detail?: string;
}

export interface ExamDraftAnswerEntry {
  selectedOptionId?: string;
  selectedOptionIds?: string[];
  answerText?: string;
  answerImageUrl?: string;
}

export interface AssessmentOverviewSubmissionItem {
  id: string;
  attemptNumber: number;
  score: number | null;
  submittedAt: string;
}

export interface AssessmentOverviewResponse {
  assessment: {
    id: string;
    title: string;
    type: 'QUIZ' | 'TEST' | 'EXAM';
    durationMinutes: number | null;
    startDate: string | null;
    dueDate: string | null;
    totalQuestions: number;
    multipleChoiceCount: number;
    essayCount: number;
    totalScore: number;
  };
  course: {
    id: string;
    title: string;
    grade: string;
    teacherName: string | null;
  };
  lesson: {
    id: string;
    title: string;
  } | null;
  settings: {
    maxAttempts: number | null;
    shuffleQuestions: boolean;
    shuffleOptions: boolean;
    showScoreImmediately: boolean;
    showSolution: 'IMMEDIATELY' | 'AFTER_DEADLINE' | 'NEVER';
    enableAntiCheat: boolean;
  };
  studentState: {
    submissionsCount: number;
    nextAttemptNumber: number;
    hasActiveDraft: boolean;
    activeDraftStartedAt: string | null;
    canTake: boolean;
    blockedReason: string | null;
    canShowScore: boolean;
    submissions: AssessmentOverviewSubmissionItem[];
  };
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
    maxAttempts?: number | null;
    enableAntiCheat?: boolean;
    serverStartedAt?: string;
    serverRemainingSeconds?: number | null;
  };
  questions: TakeAssessmentQuestion[];
  draft?: {
    answers: Record<string, ExamDraftAnswerEntry>;
    flaggedQuestionIds: string[];
    tabSwitchCount: number;
    fullscreenExitCount: number;
    violationLogs: ExamViolationLogItem[];
    updatedAt: string;
  } | null;
}

export interface SaveAssessmentDraftPayload {
  answers: Record<string, ExamDraftAnswerEntry>;
  flaggedQuestionIds: string[];
  antiCheat?: {
    tabSwitchCount: number;
    fullscreenExitCount: number;
    violationLogs: ExamViolationLogItem[];
  };
}

export interface SaveAssessmentDraftResponse {
  savedAt: string;
  serverRemainingSeconds: number | null;
  tabSwitchCount: number;
  fullscreenExitCount: number;
}

export interface SubmitAssessmentPayload {
  answers: Array<{
    questionId: string;
    selectedOptionId?: string;
    selectedOptionIds?: string[];
    answerText?: string;
    answerImageUrl?: string;
  }>;
  antiCheat?: {
    tabSwitchCount: number;
    fullscreenExitCount: number;
    violationLogs: ExamViolationLogItem[];
  };
}

export interface VerifyCertificateResponse {
  valid: boolean;
  message: string;
  certificate: {
    certificateCode: string;
    studentName: string;
    courseId: string;
    courseTitle: string;
    courseGrade: string;
    teacherName: string;
    completedLessons: number;
    totalLessons: number;
    averageScore: number | null;
    issuedAt: string;
  } | null;
}

export interface SubmitAssessmentResponse {
  submissionId: string;
  attemptNumber: number;
  score: number | null;
  showScoreImmediately?: boolean;
  totalQuestions: number;
  correctCount: number;
  wrongCount: number;
  skippedCount: number;
  submittedAt: string;
}

export interface AssessmentResultQuestionOption {
  id: string;
  content: string;
  imageUrl?: string | null;
  isCorrect: boolean;
  sortOrder: number;
}

export interface AssessmentResultQuestion {
  id: string;
  content: string;
  imageUrl?: string | null;
  type: 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE' | 'TRUE_FALSE' | 'TEXT';
  score: number;
  scoreAwarded?: number | null;
  sortOrder: number;
  solutionText: string | null;
  solutionFileUrl: string | null;
  selectedOptionId: string | null;
  selectedOptionIds?: string[];
  answerText: string | null;
  answerImageUrl?: string | null;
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
    canViewScore?: boolean;
    canViewSolution?: boolean;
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
    maxAttempts?: number | null;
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

export interface WrongQuestionOptionItem {
  id: string;
  content: string;
  imageUrl?: string | null;
  isCorrect: boolean;
  sortOrder: number;
}

export interface WrongQuestionBankItem {
  questionId: string;
  questionContent: string;
  questionImageUrl?: string | null;
  questionType: 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE' | 'TRUE_FALSE' | 'TEXT';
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
  options: WrongQuestionOptionItem[];
}

export interface WrongQuestionsResponse {
  totalWrongQuestions: number;
  totalSubmissions?: number;
  submittedCourseIds?: string[];
  courses: Array<{ id: string; title: string }>;
  items: WrongQuestionBankItem[];
}

export interface CourseCertificateInfo {
  id: string;
  certificateCode: string;
  issuedAt: string;
  studentName: string;
  studentEmail?: string;
  courseId: string;
  courseTitle: string;
  courseGrade: string;
  teacherName: string;
  completedLessons: number;
  totalLessons: number;
  averageScore: number | null;
}

export interface CourseCertificateStatusResponse {
  isEligible: boolean;
  minimumPassingScore: number;
  lessonsCompletedAll: boolean;
  assessmentRequirementMet: boolean;
  summary: {
    totalLessons: number;
    completedLessons: number;
    lessonProgressPercent: number;
    totalAssessments: number;
    completedAssessments: number;
    averageAssessmentScore: number | null;
  };
  certificate: CourseCertificateInfo | null;
}

export interface StudySummaryWeekDay {
  date: string;
  label: string;
  active: boolean;
  isToday: boolean;
}

export interface StudentStudySummaryResponse {
  currentStreakDays: number;
  longestStreakDays: number;
  studiedToday: boolean;
  weeklyGoalLessons: number;
  weeklyCompletedLessons: number;
  weeklyGoalPercent: number;
  weeklyAssessmentsCount: number;
  weeklyStudyMinutes: number;
  weekDays: StudySummaryWeekDay[];
  continueLesson: {
    lessonId: string;
    lessonTitle: string;
    courseId: string;
    courseTitle: string;
    chapterTitle: string;
    progressPercent: number;
    isInProgress: boolean;
  } | null;
}

const CACHE_FRESH_TTL_MS = 30_000;
const CACHE_STALE_TTL_MS = 5 * 60_000;
const STUDY_SUMMARY_SESSION_PREFIX = 'tku_study_summary_v1:';
const STUDY_SUMMARY_PATH = '/courses/student/study-summary';

interface CacheEntry<T> {
  data: T;
  fetchedAt: number;
}

const courseReadCache = new Map<string, CacheEntry<unknown>>();
const inFlightReadCache = new Map<string, Promise<unknown>>();

function getStudySummarySessionKey(): string | null {
  const user = authService.getStoredUser();
  if (!user?.id) return null;
  return `${STUDY_SUMMARY_SESSION_PREFIX}${user.id}`;
}

function readStudySummarySessionCache(): StudentStudySummaryResponse | null {
  if (typeof window === 'undefined') return null;
  const storageKey = getStudySummarySessionKey();
  if (!storageKey) return null;
  try {
    const raw = window.sessionStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheEntry<StudentStudySummaryResponse>;
    if (!parsed?.data || typeof parsed.fetchedAt !== 'number') {
      window.sessionStorage.removeItem(storageKey);
      return null;
    }
    if (Date.now() - parsed.fetchedAt > CACHE_STALE_TTL_MS) {
      window.sessionStorage.removeItem(storageKey);
      return null;
    }
    return parsed.data;
  } catch {
    return null;
  }
}

function writeStudySummarySessionCache(data: StudentStudySummaryResponse): void {
  if (typeof window === 'undefined') return;
  const storageKey = getStudySummarySessionKey();
  if (!storageKey) return;
  try {
    const payload: CacheEntry<StudentStudySummaryResponse> = {
      data,
      fetchedAt: Date.now(),
    };
    window.sessionStorage.setItem(storageKey, JSON.stringify(payload));
  } catch {
    // Bỏ qua nếu sessionStorage đầy hoặc bị chặn
  }
}

function clearStudySummarySessionCache(onlyCurrentUser = false): void {
  if (typeof window === 'undefined') return;
  try {
    if (onlyCurrentUser) {
      const storageKey = getStudySummarySessionKey();
      if (storageKey) {
        window.sessionStorage.removeItem(storageKey);
      }
      return;
    }
    for (let i = window.sessionStorage.length - 1; i >= 0; i--) {
      const key = window.sessionStorage.key(i);
      if (key?.startsWith(STUDY_SUMMARY_SESSION_PREFIX)) {
        window.sessionStorage.removeItem(key);
      }
    }
  } catch {
    // Bỏ qua nếu trình duyệt chặn sessionStorage
  }
}

function getAuthScope(): string {
  const user = authService.getStoredUser();
  if (user?.id) return `u:${user.id}`;
  return authService.hasSession() ? 'session' : 'guest';
}

function getScopedKey(rawKey: string): string {
  return `${getAuthScope()}::${rawKey}`;
}

function clearCourseReadCache(clearPersistedSummary = false): void {
  courseReadCache.clear();
  inFlightReadCache.clear();
  if (clearPersistedSummary) {
    clearStudySummarySessionCache(false);
  }
}

function invalidateCacheByPrefix(prefix: string): void {
  const keys = Array.from(courseReadCache.keys());
  for (const key of keys) {
    if (key.includes(`::${prefix}`)) {
      courseReadCache.delete(key);
    }
  }
  if (prefix.includes(STUDY_SUMMARY_PATH)) {
    clearStudySummarySessionCache(true);
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('tku:auth-cleared', () => clearCourseReadCache(true));
  window.addEventListener('tku:auth-refreshed', () => clearCourseReadCache(false));
}

function peekCachedValue<T>(rawKey: string): T | null {
  const entry = courseReadCache.get(getScopedKey(rawKey)) as CacheEntry<T> | undefined;
  if (!entry) return null;
  if (Date.now() - entry.fetchedAt > CACHE_STALE_TTL_MS) {
    courseReadCache.delete(getScopedKey(rawKey));
    return null;
  }
  return entry.data;
}

async function readWithSwrCache<T>(
  rawKey: string,
  fetcher: () => Promise<T>,
  options?: { forceRefresh?: boolean; ttlMs?: number },
): Promise<T> {
  const scopedKey = getScopedKey(rawKey);
  const ttlMs = options?.ttlMs ?? CACHE_FRESH_TTL_MS;
  const cached = courseReadCache.get(scopedKey) as CacheEntry<T> | undefined;

  if (!options?.forceRefresh && cached && Date.now() - cached.fetchedAt < ttlMs) {
    return cached.data;
  }

  const existingPromise = inFlightReadCache.get(scopedKey) as Promise<T> | undefined;
  if (existingPromise) {
    return existingPromise;
  }

  const promise = fetcher()
    .then((data) => {
      courseReadCache.set(scopedKey, { data, fetchedAt: Date.now() });
      return data;
    })
    .finally(() => {
      inFlightReadCache.delete(scopedKey);
    });

  inFlightReadCache.set(scopedKey, promise);
  return promise;
}

function buildPublicCoursesUrl(params?: { grade?: string; search?: string }): string {
  const searchParams = new URLSearchParams();
  if (params?.grade && params.grade !== 'all') {
    searchParams.set('grade', params.grade);
  }
  if (params?.search?.trim()) {
    searchParams.set('search', params.search.trim());
  }
  const queryString = searchParams.toString();
  return `${API_BASE_URL}/courses${queryString ? `?${queryString}` : ''}`;
}

function buildStudentLessonsUrl(params?: {
  grade?: string;
  courseId?: string;
  search?: string;
}): string {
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
  return `${API_BASE_URL}/courses/student/lessons${queryString ? `?${queryString}` : ''}`;
}

function buildPublicDiscussionsUrl(params?: {
  grade?: string;
  search?: string;
  courseId?: string;
  status?: string;
}): string {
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
  return `${API_BASE_URL}/courses/discussions${qs ? `?${qs}` : ''}`;
}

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

export interface TeacherEvaluationItem {
  id: string;
  content: string;
  createdAt: string;
  updatedAt?: string;
  teacher: {
    id: string;
    fullName: string;
    avatarUrl: string | null;
  };
}

export const courseService = {
  peekPublicCourses(params?: {
    grade?: string;
    search?: string;
  }): PublicCoursesResponse | null {
    return peekCachedValue<PublicCoursesResponse>(buildPublicCoursesUrl(params));
  },

  async getPublicCourses(
    params?: {
      grade?: string;
      search?: string;
    },
    options?: { forceRefresh?: boolean },
  ): Promise<PublicCoursesResponse> {
    const url = buildPublicCoursesUrl(params);

    return readWithSwrCache<PublicCoursesResponse>(
      url,
      () =>
        requestCourseJson<PublicCoursesResponse>(
          url,
          { method: 'GET' },
          (status) => `Không thể tải danh sách khóa học (Mã lỗi: ${status})`,
          { optionalAuth: true },
        ),
      options,
    );
  },

  async getPublicCourseById(id: string): Promise<PublicCourseDetailResponse> {
    const url = `${API_BASE_URL}/courses/${encodeURIComponent(id)}`;

    return readWithSwrCache<PublicCourseDetailResponse>(url, async () => {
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
    });
  },

  async checkMyEnrollment(courseId: string): Promise<{
    isEnrolled: boolean;
    enrolledAt?: string | null;
    teacherEvaluations?: TeacherEvaluationItem[];
  }> {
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
      return { isEnrolled: false, enrolledAt: null, teacherEvaluations: [] };
    }

    return (await response.json()) as {
      isEnrolled: boolean;
      enrolledAt?: string | null;
      teacherEvaluations?: TeacherEvaluationItem[];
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
    const res = await requestCourseJson<{
      success: boolean;
      message: string;
      courseId: string;
      enrolledAt: string;
    }>(
      url,
      {
        method: 'POST',
        body: JSON.stringify({ key: key.trim().toUpperCase() }),
      },
      'Không thể kích hoạt mã key. Vui lòng kiểm tra lại.',
      { unauthenticatedMessage: 'Vui lòng đăng nhập tài khoản học sinh để kích hoạt mã Key.' },
    );
    clearCourseReadCache();
    return res;
  },

  async enrollFree(courseId: string): Promise<{
    success: boolean;
    message: string;
    courseId: string;
    enrolledAt: string;
  }> {
    const url = `${API_BASE_URL}/courses/${encodeURIComponent(courseId)}/enroll-free`;
    const res = await requestCourseJson<{
      success: boolean;
      message: string;
      courseId: string;
      enrolledAt: string;
    }>(
      url,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      },
      'Không thể đăng ký khóa học. Vui lòng thử lại.',
      { unauthenticatedMessage: 'Vui lòng đăng nhập tài khoản học sinh để đăng ký khóa học.' },
    );
    clearCourseReadCache();
    return res;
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
    const res = await requestCourseJson<{
      lessonProgress: {
        studentId: string;
        lessonId: string;
        isCompleted: boolean;
        lastPosition: number;
        progressPercent: number;
      };
      courseProgressPercent: number;
    }>(
      url,
      {
        method: 'POST',
        body: JSON.stringify(data),
      },
      'Không thể cập nhật tiến độ bài học.',
      { unauthenticatedMessage: 'Vui lòng đăng nhập để lưu tiến độ học tập.' },
    );
    invalidateCacheByPrefix(`${API_BASE_URL}/courses/student/lessons`);
    invalidateCacheByPrefix(`${API_BASE_URL}/courses/student/study-summary`);
    return res;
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

  async getAssessmentOverview(
    courseId: string,
    assessmentId: string,
  ): Promise<AssessmentOverviewResponse> {
    const url = `${API_BASE_URL}/courses/${encodeURIComponent(courseId)}/assessments/${encodeURIComponent(assessmentId)}/overview`;
    return requestCourseJson<AssessmentOverviewResponse>(
      url,
      { method: 'GET' },
      'Không thể tải thông tin bài kiểm tra.',
      { unauthenticatedMessage: 'Vui lòng đăng nhập để xem thông tin bài kiểm tra.' },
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

  async saveAssessmentDraft(
    courseId: string,
    assessmentId: string,
    payload: SaveAssessmentDraftPayload,
    requestOptions?: { keepalive?: boolean },
  ): Promise<SaveAssessmentDraftResponse> {
    const url = `${API_BASE_URL}/courses/${encodeURIComponent(courseId)}/assessments/${encodeURIComponent(assessmentId)}/draft`;
    return requestCourseJson<SaveAssessmentDraftResponse>(
      url,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
        ...(requestOptions?.keepalive ? { keepalive: true } : {}),
      },
      'Không thể lưu nháp bài thi lên máy chủ.',
      { unauthenticatedMessage: 'Vui lòng đăng nhập để lưu bài làm.' },
    );
  },

  async submitAssessment(
    courseId: string,
    assessmentId: string,
    payload: SubmitAssessmentPayload,
  ): Promise<SubmitAssessmentResponse> {
    const url = `${API_BASE_URL}/courses/${encodeURIComponent(courseId)}/assessments/${encodeURIComponent(assessmentId)}/submit`;
    const res = await requestCourseJson<SubmitAssessmentResponse>(
      url,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      'Không thể nộp bài thi.',
      { unauthenticatedMessage: 'Vui lòng đăng nhập để nộp bài.' },
    );
    invalidateCacheByPrefix(`${API_BASE_URL}/courses/student/study-summary`);
    return res;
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

  peekPublicDiscussions(params?: {
    grade?: string;
    search?: string;
    courseId?: string;
    status?: string;
  }): PublicDiscussionsResponse | null {
    return peekCachedValue<PublicDiscussionsResponse>(buildPublicDiscussionsUrl(params));
  },

  async getPublicDiscussions(
    params?: {
      grade?: string;
      search?: string;
      courseId?: string;
      status?: string;
    },
    options?: { forceRefresh?: boolean },
  ): Promise<PublicDiscussionsResponse> {
    const url = buildPublicDiscussionsUrl(params);
    return readWithSwrCache<PublicDiscussionsResponse>(
      url,
      () =>
        requestCourseJson<PublicDiscussionsResponse>(
          url,
          { method: 'GET' },
          'Không thể tải danh sách câu hỏi thảo luận.',
          { optionalAuth: true },
        ),
      options,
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
    const res = await requestCourseJson<LessonCommentItem>(
      url,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      'Không thể gửi bình luận.',
      { unauthenticatedMessage: 'Vui lòng đăng nhập để tham gia thảo luận.' },
    );
    invalidateCacheByPrefix(`${API_BASE_URL}/courses/discussions`);
    return res;
  },

  async togglePinComment(
    courseId: string,
    lessonId: string,
    commentId: string,
  ): Promise<LessonCommentItem> {
    const url = `${API_BASE_URL}/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}/comments/${encodeURIComponent(commentId)}/pin`;
    const res = await requestCourseJson<LessonCommentItem>(
      url,
      { method: 'PATCH' },
      'Không thể ghim câu trả lời này.',
      { unauthenticatedMessage: 'Vui lòng đăng nhập để thao tác.' },
    );
    invalidateCacheByPrefix(`${API_BASE_URL}/courses/discussions`);
    return res;
  },

  async deleteLessonComment(
    courseId: string,
    lessonId: string,
    commentId: string,
  ): Promise<{ success: boolean; message: string }> {
    const url = `${API_BASE_URL}/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}/comments/${encodeURIComponent(commentId)}`;
    const res = await requestCourseJson<{ success: boolean; message: string }>(
      url,
      { method: 'DELETE' },
      'Không thể xóa bình luận.',
      { unauthenticatedMessage: 'Vui lòng đăng nhập để xóa bình luận.' },
    );
    invalidateCacheByPrefix(`${API_BASE_URL}/courses/discussions`);
    return res;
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

  peekStudentLessonsOverview(params?: {
    grade?: string;
    courseId?: string;
    search?: string;
  }): StudentLessonsOverviewResponse | null {
    return peekCachedValue<StudentLessonsOverviewResponse>(
      buildStudentLessonsUrl(params),
    );
  },

  async getStudentLessonsOverview(
    params?: {
      grade?: string;
      courseId?: string;
      search?: string;
    },
    options?: { forceRefresh?: boolean },
  ): Promise<StudentLessonsOverviewResponse> {
    const url = buildStudentLessonsUrl(params);

    return readWithSwrCache<StudentLessonsOverviewResponse>(
      url,
      () =>
        requestCourseJson<StudentLessonsOverviewResponse>(
          url,
          { method: 'GET' },
          (status) => `Không thể tải danh sách bài giảng (Mã lỗi: ${status})`,
          { optionalAuth: true },
        ),
      options,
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

  async uploadEssayAnswerImage(
    courseId: string,
    assessmentId: string,
    file: File,
  ): Promise<{ url: string }> {
    const formData = new FormData();
    formData.append('file', file);
    const url = `${API_BASE_URL}/courses/${encodeURIComponent(courseId)}/assessments/${encodeURIComponent(assessmentId)}/upload-answer`;
    const response = await authService.fetchWithAuth(
      url,
      {
        method: 'POST',
        body: formData,
      },
      { unauthenticatedMessage: 'Vui lòng đăng nhập để tải ảnh bài làm.' },
    );
    const payload = (await response.json().catch(() => null)) as
      | ({ url: string } & { message?: string })
      | { message?: string }
      | null;
    if (!response.ok || !payload || !('url' in payload)) {
      throw new Error(
        (payload && 'message' in payload ? payload.message : undefined) ||
          'Không thể tải lên hình ảnh bài làm.',
      );
    }
    return { url: payload.url };
  },

  async toggleLessonBookmark(
    courseId: string,
    lessonId: string,
  ): Promise<{ lessonId: string; isBookmarked: boolean }> {
    const url = `${API_BASE_URL}/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}/bookmark`;
    const res = await requestCourseJson<{ lessonId: string; isBookmarked: boolean }>(
      url,
      { method: 'POST' },
      'Không thể cập nhật đánh dấu bài học.',
      { unauthenticatedMessage: 'Vui lòng đăng nhập để lưu bài học.' },
    );
    invalidateCacheByPrefix(`${API_BASE_URL}/courses/${encodeURIComponent(courseId)}/learn`);
    invalidateCacheByPrefix(`${API_BASE_URL}/courses/student/lessons`);
    invalidateCacheByPrefix(`${API_BASE_URL}/courses/student/study-summary`);
    return res;
  },

  async getWrongQuestions(courseId?: string): Promise<WrongQuestionsResponse> {
    const qs =
      courseId && courseId !== 'ALL' ? `?courseId=${encodeURIComponent(courseId)}` : '';
    return requestCourseJson<WrongQuestionsResponse>(
      `${API_BASE_URL}/courses/student/wrong-questions${qs}`,
      { method: 'GET' },
      'Không thể tải kho câu hỏi làm sai.',
      { unauthenticatedMessage: 'Vui lòng đăng nhập để xem kho câu hỏi làm sai.' },
    );
  },

  async getCourseCertificate(
    courseId: string,
  ): Promise<CourseCertificateStatusResponse> {
    return requestCourseJson<CourseCertificateStatusResponse>(
      `${API_BASE_URL}/courses/${encodeURIComponent(courseId)}/certificate`,
      { method: 'GET' },
      'Không thể tải thông tin chứng nhận khóa học.',
      { unauthenticatedMessage: 'Vui lòng đăng nhập để xem chứng nhận khóa học.' },
    );
  },

  async getStudentCertificates(): Promise<CourseCertificateInfo[]> {
    return requestCourseJson<CourseCertificateInfo[]>(
      `${API_BASE_URL}/courses/student/certificates`,
      { method: 'GET' },
      'Không thể tải danh sách chứng nhận của bạn.',
      { unauthenticatedMessage: 'Vui lòng đăng nhập để xem chứng nhận.' },
    );
  },

  peekStudentStudySummary(): StudentStudySummaryResponse | null {
    return (
      peekCachedValue<StudentStudySummaryResponse>(
        `${API_BASE_URL}${STUDY_SUMMARY_PATH}`,
      ) ?? readStudySummarySessionCache()
    );
  },

  async getStudentStudySummary(options?: {
    forceRefresh?: boolean;
  }): Promise<StudentStudySummaryResponse> {
    const url = `${API_BASE_URL}${STUDY_SUMMARY_PATH}`;
    const data = await readWithSwrCache<StudentStudySummaryResponse>(
      url,
      () =>
        requestCourseJson<StudentStudySummaryResponse>(
          url,
          { method: 'GET' },
          'Không thể tải thống kê học tập tuần.',
          { unauthenticatedMessage: 'Vui lòng đăng nhập để xem tiến độ tuần.' },
        ),
      options,
    );
    writeStudySummarySessionCache(data);
    return data;
  },

  async updateStudentWeeklyGoal(
    weeklyGoalLessons: number,
  ): Promise<{ weeklyGoalLessons: number }> {
    const url = `${API_BASE_URL}/courses/student/weekly-goal`;
    const res = await requestCourseJson<{ weeklyGoalLessons: number }>(
      url,
      {
        method: 'PATCH',
        body: JSON.stringify({ weeklyGoalLessons }),
      },
      'Không thể cập nhật mục tiêu tuần.',
      { unauthenticatedMessage: 'Vui lòng đăng nhập để cập nhật mục tiêu.' },
    );
    invalidateCacheByPrefix(`${API_BASE_URL}/courses/student/study-summary`);
    return res;
  },

  async getLessonFeedback(
    courseId: string,
    lessonId: string,
  ): Promise<LessonFeedbackResponse> {
    return requestCourseJson<LessonFeedbackResponse>(
      `${API_BASE_URL}/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}/feedback`,
      { method: 'GET' },
      'Không thể tải phản hồi bài học.',
      { unauthenticatedMessage: 'Vui lòng đăng nhập để gửi phản hồi bài học.' },
    );
  },

  async submitLessonFeedback(
    courseId: string,
    lessonId: string,
    payload: { understanding: 'EASY' | 'NEED_EXPLANATION'; comment?: string; rating?: number },
  ): Promise<LessonFeedbackResponse> {
    return requestCourseJson<LessonFeedbackResponse>(
      `${API_BASE_URL}/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}/feedback`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      'Không thể gửi phản hồi bài học.',
      { unauthenticatedMessage: 'Vui lòng đăng nhập để gửi phản hồi bài học.' },
    );
  },

  async deleteLessonFeedback(
    courseId: string,
    lessonId: string,
    feedbackId: string,
  ): Promise<LessonFeedbackResponse> {
    return requestCourseJson<LessonFeedbackResponse>(
      `${API_BASE_URL}/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}/feedback/${encodeURIComponent(feedbackId)}`,
      {
        method: 'DELETE',
      },
      'Không thể xóa góp ý bài học.',
      { unauthenticatedMessage: 'Vui lòng đăng nhập để thực hiện thao tác này.' },
    );
  },

  async getCourseReviews(courseId: string): Promise<CourseReviewsResponse> {
    return requestCourseJson<CourseReviewsResponse>(
      `${API_BASE_URL}/courses/${encodeURIComponent(courseId)}/reviews`,
      { method: 'GET' },
      'Không thể tải đánh giá khóa học.',
      { optionalAuth: true },
    );
  },

  async submitCourseReview(
    courseId: string,
    payload: { rating: number; comment?: string },
  ): Promise<CourseReviewsResponse> {
    return requestCourseJson<CourseReviewsResponse>(
      `${API_BASE_URL}/courses/${encodeURIComponent(courseId)}/reviews`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      'Không thể gửi đánh giá khóa học.',
      { unauthenticatedMessage: 'Vui lòng đăng nhập để đánh giá khóa học.' },
    );
  },

  async verifyCertificateByCode(code: string): Promise<VerifyCertificateResponse> {
    return requestCourseJson<VerifyCertificateResponse>(
      `${API_BASE_URL}/courses/certificates/verify/${encodeURIComponent(code.trim())}`,
      { method: 'GET' },
      'Không thể tra cứu mã chứng nhận.',
      { optionalAuth: true },
    );
  },

  async getStudentPracticeBankMeta(
    courseId?: string,
    topic?: string,
  ): Promise<StudentPracticeBankMetaResponse> {
    const query = new URLSearchParams();
    if (courseId && courseId !== 'ALL') query.set('courseId', courseId);
    if (topic && topic !== 'ALL') query.set('topic', topic);
    const qs = query.toString();
    return requestCourseJson<StudentPracticeBankMetaResponse>(
      `${API_BASE_URL}/courses/student/practice-bank/meta${qs ? `?${qs}` : ''}`,
      { method: 'GET' },
      'Không thể tải thống kê ngân hàng luyện tập.',
      { unauthenticatedMessage: 'Vui lòng đăng nhập để tạo đề luyện tập.' },
    );
  },

  async generateStudentPracticeExam(payload: {
    courseId?: string;
    topic?: string;
    matrix: Partial<Record<PracticeDifficultyLevel, number>>;
  }): Promise<GenerateStudentPracticeExamResponse> {
    return requestCourseJson<GenerateStudentPracticeExamResponse>(
      `${API_BASE_URL}/courses/student/practice-bank/generate`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      'Không thể tạo đề luyện tập theo ma trận.',
      { unauthenticatedMessage: 'Vui lòng đăng nhập để tạo đề luyện tập.' },
    );
  },

  peekStudentWeaknessAnalysis(courseId?: string): StudentWeaknessAnalysisResponse | null {
    const qs =
      courseId && courseId !== 'ALL' ? `?courseId=${encodeURIComponent(courseId)}` : '';
    const cacheKey = `${API_BASE_URL}/student/study-ai/weakness-analysis${qs}`;
    return peekCachedValue<StudentWeaknessAnalysisResponse>(cacheKey);
  },

  async getStudentWeaknessAnalysis(
    courseId?: string,
    options?: { forceRefresh?: boolean },
  ): Promise<StudentWeaknessAnalysisResponse> {
    const qs =
      courseId && courseId !== 'ALL' ? `?courseId=${encodeURIComponent(courseId)}` : '';
    const cacheKey = `${API_BASE_URL}/student/study-ai/weakness-analysis${qs}`;
    const requestUrl = options?.forceRefresh
      ? `${cacheKey}${qs ? '&' : '?'}refresh=1`
      : cacheKey;

    return readWithSwrCache<StudentWeaknessAnalysisResponse>(
      cacheKey,
      () =>
        requestCourseJson<StudentWeaknessAnalysisResponse>(
          requestUrl,
          { method: 'GET' },
          'Không thể phân tích điểm yếu cá nhân vào lúc này.',
          { unauthenticatedMessage: 'Vui lòng đăng nhập để xem phân tích học tập.' },
        ),
      {
        forceRefresh: options?.forceRefresh,
        ttlMs: 2 * 60_000,
      },
    );
  },

  async getStudentLessonFlashcards(
    courseId: string,
    lessonId: string,
  ): Promise<StudentLessonFlashcardsResponse> {
    return requestCourseJson<StudentLessonFlashcardsResponse>(
      `${API_BASE_URL}/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}/flashcards`,
      { method: 'GET' },
      'Không thể tải thẻ ghi nhớ bài học.',
      { unauthenticatedMessage: 'Vui lòng đăng nhập để học thẻ ghi nhớ.' },
    );
  },

  async updateStudentFlashcardProgress(
    courseId: string,
    lessonId: string,
    flashcardId: string,
    isMastered: boolean,
  ): Promise<{
    flashcardId: string;
    isMastered: boolean;
    reviewCount: number;
    lastReviewedAt: string;
  }> {
    return requestCourseJson(
      `${API_BASE_URL}/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}/flashcards/${encodeURIComponent(flashcardId)}/progress`,
      {
        method: 'POST',
        body: JSON.stringify({ isMastered }),
      },
      'Không thể cập nhật tiến độ thẻ ghi nhớ.',
      { unauthenticatedMessage: 'Vui lòng đăng nhập để lưu tiến độ.' },
    );
  },

  async fetchCourseAttachmentBlob(
    courseId: string,
    attachmentId: string,
    disposition: 'inline' | 'attachment' = 'attachment',
    signal?: AbortSignal,
  ): Promise<{
    blob: Blob;
    contentType: string | null;
    filename: string | null;
  }> {
    const url = `${API_BASE_URL}/courses/${encodeURIComponent(courseId)}/attachments/${encodeURIComponent(attachmentId)}/file?disposition=${disposition}`;
    const response = await authService.fetchWithAuth(
      url,
      { method: 'GET', signal },
      { unauthenticatedMessage: 'Vui lòng đăng nhập để xem hoặc tải tài liệu.' },
    );

    if (!response.ok) {
      const payload = (await response.json().catch(() => null)) as { message?: string } | null;
      throw new Error(
        payload?.message || `Không thể tải tệp tài liệu (Mã lỗi: HTTP ${response.status}).`,
      );
    }

    const blob = await response.blob();
    const contentType = response.headers.get('content-type');
    const contentDisposition = response.headers.get('content-disposition');
    let filename: string | null = null;
    if (contentDisposition) {
      const utf8Match = contentDisposition.match(/filename\*=UTF-8''([^;]+)/i);
      const plainMatch = contentDisposition.match(/filename="([^"]+)"/i);
      if (utf8Match?.[1]) {
        try {
          filename = decodeURIComponent(utf8Match[1]);
        } catch {
          filename = utf8Match[1];
        }
      } else if (plainMatch?.[1]) {
        filename = plainMatch[1];
      }
    }

    return { blob, contentType, filename };
  },

  async resolveLessonAttachmentPayload(params: {
    courseId?: string;
    attachment: { id: string; url: string; title: string };
    disposition?: 'inline' | 'attachment';
    forceContentType?: string;
    signal?: AbortSignal;
  }): Promise<{
    blob: Blob | null;
    contentType: string | null;
    filename: string;
    isHtmlPage: boolean;
    isUuidAttachment: boolean;
  }> {
    const {
      courseId,
      attachment,
      disposition = 'attachment',
      forceContentType,
      signal,
    } = params;
    const isUuidAttachment = isDatabaseAttachmentId(attachment.id);

    if (courseId && isUuidAttachment) {
      const res = await this.fetchCourseAttachmentBlob(
        courseId,
        attachment.id,
        disposition,
        signal,
      );
      const blob = forceContentType
        ? new Blob([res.blob], { type: forceContentType })
        : res.blob;
      return {
        blob,
        contentType: forceContentType || res.contentType,
        filename:
          res.filename ||
          resolveAttachmentDownloadName(attachment.title, attachment.url, res.contentType),
        isHtmlPage: false,
        isUuidAttachment: true,
      };
    }

    const response = await fetch(attachment.url, { signal });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const contentType = response.headers.get('content-type');
    if (contentType && contentType.toLowerCase().includes('text/html')) {
      return {
        blob: null,
        contentType,
        filename: resolveAttachmentDownloadName(attachment.title, attachment.url, contentType),
        isHtmlPage: true,
        isUuidAttachment: false,
      };
    }

    const rawBlob = await response.blob();
    const blob = forceContentType
      ? new Blob([rawBlob], { type: forceContentType })
      : rawBlob;

    return {
      blob,
      contentType: forceContentType || contentType,
      filename: resolveAttachmentDownloadName(attachment.title, attachment.url, contentType),
      isHtmlPage: false,
      isUuidAttachment: false,
    };
  },
};

export type PracticeDifficultyLevel =
  | 'RECOGNITION'
  | 'UNDERSTANDING'
  | 'APPLICATION'
  | 'HIGH_APPLICATION';

export interface StudentPracticeBankMetaResponse {
  totalAvailable: number;
  courses: Array<{ id: string; title: string }>;
  topics: string[];
  byDifficulty: Record<PracticeDifficultyLevel, number>;
}

export interface GeneratedPracticeQuestion {
  id: string;
  sortOrder: number;
  topic: string;
  difficulty: PracticeDifficultyLevel;
  courseTitle: string;
  type: 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE' | 'TRUE_FALSE';
  content: string;
  imageUrl: string | null;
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

export interface GenerateStudentPracticeExamResponse {
  totalRequested: number;
  totalGenerated: number;
  breakdown: Record<PracticeDifficultyLevel, number>;
  shortages: Array<{
    difficulty: PracticeDifficultyLevel;
    requested: number;
    picked: number;
  }>;
  questions: GeneratedPracticeQuestion[];
}

export interface StudentWeakTopicItem {
  topicTitle: string;
  chapterTitle: string | null;
  courseId: string;
  courseTitle: string;
  lessonId: string | null;
  lessonTitle: string | null;
  assessmentId: string;
  assessmentTitle: string;
  wrongCount: number;
  totalQuestions: number;
  wrongRatePercent: number;
  averageScore: number | null;
  sampleMistakes: string[];
}

export interface StudentWeaknessAnalysisResponse {
  hasData: boolean;
  generatedWithAi: boolean;
  summaryText: string;
  actionSteps: string[];
  overallStats: {
    totalSubmissions: number;
    averageScore: number | null;
    totalQuestionsAnswered: number;
    totalWrongAnswers: number;
  };
  weakTopics: StudentWeakTopicItem[];
}

export interface StudentFlashcardItem {
  id: string;
  lessonId: string;
  frontText: string;
  backText: string;
  hint: string | null;
  imageUrl: string | null;
  sortOrder: number;
  isMastered: boolean;
  reviewCount: number;
  lastReviewedAt: string | null;
}

export interface StudentLessonFlashcardsResponse {
  lessonId: string;
  lessonTitle: string;
  totalCount: number;
  masteredCount: number;
  flashcards: StudentFlashcardItem[];
}

export interface LessonFeedbackItem {
  id: string;
  studentId: string;
  understanding: 'EASY' | 'NEED_EXPLANATION';
  rating?: number | null;
  comment: string;
  createdAt: string;
  updatedAt: string;
  student: {
    id: string;
    fullName: string;
    avatarUrl: string | null;
    role: string;
  };
}

export interface LessonFeedbackResponse {
  myFeedback: {
    understanding: 'EASY' | 'NEED_EXPLANATION';
    rating?: number | null;
    comment: string | null;
    updatedAt: string;
  } | null;
  feedbacks: LessonFeedbackItem[];
}

export interface CourseReviewItem {
  id: string;
  studentId: string;
  studentName: string;
  studentAvatarUrl: string | null;
  rating: number;
  comment: string | null;
  updatedAt: string;
}

export interface CourseReviewsResponse {
  averageRating: number | null;
  totalReviews: number;
  myReview: {
    id: string;
    rating: number;
    comment: string | null;
    updatedAt: string;
  } | null;
  reviews: CourseReviewItem[];
}
