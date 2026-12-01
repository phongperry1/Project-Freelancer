import { authService } from './auth.service';
import type { LessonAttachmentRecord } from '../utils/lessonAttachments';

const API_BASE_URL =
  import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api/v1';

export interface DashboardCourse {
  id: string;
  code: string;
  title: string;
  subTitle: string;
  teacherName: string;
  studentCount: number;
  status: 'ACTIVE' | 'PENDING' | 'DRAFT';
  statusText: string;
}

export interface DashboardActivity {
  id: string;
  type: 'USER' | 'COURSE' | 'CONTENT' | 'KEY';
  title: string;
  description: string;
  timeAgo: string;
}

export interface DashboardStats {
  totalUsers: number;
  activeCourses: number;
  totalLessons: number;
  activeUsers: number;
  activeUserPercentage: number;
  userGrowth: number | null;
  courseGrowth: number | null;
  lessonGrowth: number | null;
  userRoleDistribution: {
    students: number;
    teachers: number;
    admins: number;
    others: number;
  };
  userActivityByMonth: Array<{
    month: string;
    studentCount: number;
    totalCount: number;
  }>;
  recentCourses: DashboardCourse[];
  recentActivities: DashboardActivity[];
}

export interface AdminCourseItem {
  id: string;
  title: string;
  grade?: '10' | '11' | '12' | 'exam' | 'other';
  gradeText?: string;
  thumbnailUrl?: string | null;
  teacherName: string;
  teacherId: string;
  studentCount: number;
  lessonCount: number;
  status: 'ACTIVE' | 'HIDDEN';
  statusText: string;
  updatedAt: string;
  createdAt: string;
}

export type CourseLessonAttachment = LessonAttachmentRecord;

export interface CourseLesson {
  id: string;
  title: string;
  sortOrder: number;
  status: string;
  videoUrl: string | null;
  content?: string | null;
  attachments?: CourseLessonAttachment[];
}

export interface CourseChapter {
  id: string;
  title: string;
  sortOrder: number;
  lessons: CourseLesson[];
}

export interface AdminActivationKeyItem {
  id: string;
  key: string;
  courseId: string;
  expiresAt: string;
  usedById: string | null;
  createdAt: string;
  status: 'ACTIVE' | 'USED' | 'EXPIRED';
  usedBy?: {
    id: string;
    fullName: string;
    email: string;
    avatarUrl?: string | null;
  } | null;
}

export interface AdminActivationKeysResponse {
  courseId: string;
  courseTitle: string;
  totalKeys: number;
  activeCount: number;
  usedCount: number;
  expiredCount: number;
  keys: AdminActivationKeyItem[];
}

export interface AdminAllActivationKeysResponse {
  stats: {
    totalKeys: number;
    activeCount: number;
    usedCount: number;
    expiredCount: number;
  };
  courses: Array<{ id: string; title: string }>;
  keys: Array<AdminActivationKeyItem & { courseTitle: string }>;
}


export interface AdminCourseDetail {
  id: string;
  title: string;
  grade?: '10' | '11' | '12' | 'exam' | 'other';
  description: string | null;
  thumbnailUrl?: string | null;
  thumbnail?: string | null;
  status: 'ACTIVE' | 'HIDDEN';
  createdAt: string;
  updatedAt: string;
  teacher: {
    id: string;
    fullName: string;
    role: string;
  } | null;
  chapters: CourseChapter[];
  _count: {
    enrollments: number;
  };
}

export interface AdminCoursesResponse {
  stats: {
    totalCourses: number;
    activeCourses: number;
    hiddenCourses: number;
    activePercentage: number;
    publishedCourses?: number;
    archivedCourses?: number;
    draftCourses?: number;
    publishedPercentage?: number;
  };
  courses: AdminCourseItem[];
  teachers: Array<{ id: string; fullName: string }>;
}

export interface AdminUserItem {
  id: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
  phoneNumber: string | null;
  dateOfBirth: string | null;
  formattedDateOfBirth: string;
  role: 'STUDENT' | 'TEACHER' | 'ADMIN';
  roleText: string;
  status: 'ACTIVE' | 'SUSPENDED';
  statusText: string;
  enrolledCoursesCount: number;
  taughtCoursesCount: number;
  devicesCount: number;
  createdAt: string;
  formattedCreatedAt: string;
  timeAgo: string;
}

export interface AdminUsersResponse {
  stats: {
    totalUsers: number;
    activeUsers: number;
    suspendedUsers: number;
    studentCount: number;
    teacherCount: number;
    adminCount: number;
  };
  users: AdminUserItem[];
}

export interface AdminUserDeviceItem {
  id: string;
  deviceId: string;
  deviceName: string;
  ipAddress: string | null;
  isTrusted: boolean;
  lastLoginAt: string;
  formattedLastLoginAt: string;
}

export interface AdminUserCourseItem {
  id: string;
  title: string;
  status: string;
  statusText: string;
  thumbnailUrl: string | null;
  studentCount?: number;
  progress?: number;
  createdAt: string;
  formattedCreatedAt: string;
}

export interface AdminUserDetailResponse {
  id: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
  phoneNumber: string | null;
  dateOfBirth: string | null;
  formattedDateOfBirth: string;
  role: 'STUDENT' | 'TEACHER' | 'ADMIN';
  roleText: string;
  status: 'ACTIVE' | 'SUSPENDED';
  statusText: string;
  createdAt: string;
  formattedCreatedAt: string;
  timeAgo: string;
  devices: AdminUserDeviceItem[];
  taughtCourses: AdminUserCourseItem[];
  enrolledCourses: AdminUserCourseItem[];
  stats: {
    enrolledCoursesCount: number;
    taughtCoursesCount: number;
    devicesCount: number;
  };
}

export interface CreateUserPayload {
  fullName: string;
  email: string;
  password?: string;
  role: 'STUDENT' | 'TEACHER' | 'ADMIN';
  status?: 'ACTIVE' | 'SUSPENDED';
  avatarUrl?: string;
  phoneNumber?: string;
  dateOfBirth?: string;
}

export interface BulkCreateUsersPayload {
  users: Array<{
    fullName: string;
    email: string;
    password?: string;
    role: 'STUDENT' | 'TEACHER' | 'ADMIN';
    status?: 'ACTIVE' | 'SUSPENDED';
    avatarUrl?: string;
    phoneNumber?: string;
    dateOfBirth?: string;
  }>;
}

export interface BulkCreateUsersResponse {
  total: number;
  successCount: number;
  failedCount: number;
  errors: Array<{ email: string; reason: string }>;
  createdUsers: AdminUserItem[];
}


export interface CreateCoursePayload {
  title: string;
  teacherId: string;
  grade?: '10' | '11' | '12' | 'exam' | 'other';
  description: string;
  thumbnailUrl: string;
  status?: 'ACTIVE' | 'HIDDEN';
  initialChapters?: string[];
}

export interface UpdateCoursePayload {
  title?: string;
  teacherId?: string;
  grade?: '10' | '11' | '12' | 'exam' | 'other';
  description?: string;
  thumbnailUrl?: string;
  status?: 'ACTIVE' | 'HIDDEN';
  reason?: string;
}

export interface AdminAuditLogItem {
  id: string;
  actorId: string | null;
  actorName: string;
  actorEmail: string;
  action: string;
  actionLabel: string;
  targetType: string;
  targetTypeLabel: string;
  targetId: string | null;
  targetLabel: string | null;
  reason: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  formattedCreatedAt: string;
  timeAgo: string;
}

export interface AdminAuditLogsResponse {
  stats: {
    totalLogs: number;
    todayLogs: number;
    userActionLogs: number;
    courseActionLogs: number;
    keyActionLogs: number;
  };
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  logs: AdminAuditLogItem[];
}

const CACHE_FRESH_TTL_MS = 30_000;
const CACHE_STALE_TTL_MS = 5 * 60_000;

interface AdminCacheEntry<T> {
  data: T;
  fetchedAt: number;
}

const adminReadCache = new Map<string, AdminCacheEntry<unknown>>();
const inFlightAdminCache = new Map<string, Promise<unknown>>();

function getAdminScope(): string {
  const user = authService.getStoredUser();
  return user?.id ? `u:${user.id}` : 'admin';
}

function getAdminScopedKey(rawKey: string): string {
  return `${getAdminScope()}::${rawKey}`;
}

function clearAdminReadCache(): void {
  adminReadCache.clear();
  inFlightAdminCache.clear();
}

function invalidateAdminCacheByPrefix(prefixes: string[]): void {
  const keys = Array.from(adminReadCache.keys());
  for (const key of keys) {
    if (prefixes.some((prefix) => key.includes(`::${prefix}`))) {
      adminReadCache.delete(key);
    }
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('tku:auth-cleared', clearAdminReadCache);
  window.addEventListener('tku:auth-refreshed', clearAdminReadCache);
}

function peekAdminCache<T>(rawKey: string): T | null {
  const scopedKey = getAdminScopedKey(rawKey);
  const entry = adminReadCache.get(scopedKey) as AdminCacheEntry<T> | undefined;
  if (!entry) return null;
  if (Date.now() - entry.fetchedAt > CACHE_STALE_TTL_MS) {
    adminReadCache.delete(scopedKey);
    return null;
  }
  return entry.data;
}

async function readAdminWithSwr<T>(
  rawKey: string,
  fetcher: () => Promise<T>,
  options?: { forceRefresh?: boolean; ttlMs?: number },
): Promise<T> {
  const scopedKey = getAdminScopedKey(rawKey);
  const ttlMs = options?.ttlMs ?? CACHE_FRESH_TTL_MS;
  const cached = adminReadCache.get(scopedKey) as AdminCacheEntry<T> | undefined;

  if (!options?.forceRefresh) {
    if (cached && Date.now() - cached.fetchedAt < ttlMs) {
      return cached.data;
    }

    const existingPromise = inFlightAdminCache.get(scopedKey) as
      | Promise<T>
      | undefined;
    if (existingPromise) {
      return existingPromise;
    }
  }

  const promise = fetcher()
    .then((data) => {
      adminReadCache.set(scopedKey, { data, fetchedAt: Date.now() });
      return data;
    })
    .finally(() => {
      inFlightAdminCache.delete(scopedKey);
    });

  inFlightAdminCache.set(scopedKey, promise);
  return promise;
}

function buildAllActivationKeysEndpoint(params?: {
  courseId?: string;
  status?: string;
  search?: string;
}): string {
  const query = new URLSearchParams();
  if (params?.courseId && params.courseId !== 'ALL') query.set('courseId', params.courseId);
  if (params?.status && params.status !== 'ALL') query.set('status', params.status);
  if (params?.search?.trim()) query.set('search', params.search.trim());
  const qs = query.toString() ? `?${query.toString()}` : '';
  return `/admin/activation-keys${qs}`;
}

async function requestWithAuth<T>(
  endpoint: string,
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' = 'GET',
  body?: unknown,
  errorMessage: string = 'Đã có lỗi xảy ra.',
): Promise<T> {
  const isFormData = body instanceof FormData;
  const headers: Record<string, string> = {};
  if (!isFormData) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await authService.fetchWithAuth(
    `${API_BASE_URL}${endpoint}`,
    {
      method,
      headers,
      body: isFormData
        ? (body as FormData)
        : body
          ? JSON.stringify(body)
          : undefined,
    },
    { unauthenticatedMessage: 'Chưa đăng nhập hoặc thiếu token xác thực.' },
  );

  if (response.status === 401) {
    throw new Error('Phiên đăng nhập đã hết hạn.');
  }

  if (response.status === 403) {
    throw new Error('Bạn không có quyền truy cập trang quản trị hệ thống.');
  }

  if (!response.ok) {
    let errMsg = errorMessage;
    const errData = (await response.json().catch(() => null)) as {
      message?: string | string[];
    } | null;
    if (errData?.message) {
      errMsg = Array.isArray(errData.message)
        ? errData.message.join(', ')
        : errData.message;
    }
    throw new Error(errMsg);
  }

  return (await response.json()) as T;
}

export const adminService = {
  /**
   * Cập nhật cục bộ danh sách khóa học và thống kê sau khi ẩn/hiện một khóa học
   */
  applyCourseVisibilityPatch(
    prev: AdminCoursesResponse | null,
    courseId: string,
    nextStatus: 'ACTIVE' | 'HIDDEN',
  ): AdminCoursesResponse | null {
    if (!prev) return prev;
    const courses = prev.courses.map((item) =>
      item.id === courseId
        ? {
            ...item,
            status: nextStatus,
            statusText: nextStatus === 'HIDDEN' ? 'Đã ẩn' : 'Đang hoạt động',
          }
        : item,
    );
    const activeCourses = courses.filter((c) => c.status === 'ACTIVE').length;
    const hiddenCourses = courses.filter((c) => c.status === 'HIDDEN').length;
    return {
      ...prev,
      courses,
      stats: {
        ...prev.stats,
        activeCourses,
        hiddenCourses,
        activePercentage:
          prev.stats.totalCourses > 0
            ? Math.round((activeCourses / prev.stats.totalCourses) * 100)
            : 0,
      },
    };
  },

  peekDashboardStats(): DashboardStats | null {
    return peekAdminCache<DashboardStats>('/admin/dashboard');
  },

  getDashboardStats(options?: { forceRefresh?: boolean }): Promise<DashboardStats> {
    return readAdminWithSwr(
      '/admin/dashboard',
      () =>
        requestWithAuth<DashboardStats>(
          '/admin/dashboard',
          'GET',
          undefined,
          'Không thể tải dữ liệu bảng điều khiển.',
        ),
      options,
    );
  },

  peekCoursesList(): AdminCoursesResponse | null {
    return peekAdminCache<AdminCoursesResponse>('/admin/courses');
  },

  getCoursesList(options?: { forceRefresh?: boolean }): Promise<AdminCoursesResponse> {
    return readAdminWithSwr(
      '/admin/courses',
      () =>
        requestWithAuth<AdminCoursesResponse>(
          '/admin/courses',
          'GET',
          undefined,
          'Không thể tải danh sách khóa học.',
        ),
      options,
    );
  },

  async createCourse(payload: CreateCoursePayload): Promise<AdminCourseItem> {
    const res = await requestWithAuth<AdminCourseItem>(
      '/admin/courses',
      'POST',
      payload,
      'Không thể tạo khóa học mới.',
    );
    invalidateAdminCacheByPrefix(['/admin/courses', '/admin/dashboard', '/admin/activation-keys']);
    return res;
  },

  uploadCourseThumbnail(file: File): Promise<{ url: string }> {
    const formData = new FormData();
    formData.append('file', file);
    return requestWithAuth<{ url: string }>(
      '/admin/courses/upload-thumbnail',
      'POST',
      formData,
      'Không thể tải ảnh bìa lên hệ thống.',
    );
  },

  peekCourseById(id: string): AdminCourseDetail | null {
    return peekAdminCache<AdminCourseDetail>(`/admin/courses/${id}`);
  },

  getCourseById(id: string, options?: { forceRefresh?: boolean }): Promise<AdminCourseDetail> {
    return readAdminWithSwr(
      `/admin/courses/${id}`,
      () =>
        requestWithAuth<AdminCourseDetail>(
          `/admin/courses/${id}`,
          'GET',
          undefined,
          'Không thể tải chi tiết khóa học.',
        ),
      options,
    );
  },

  async updateCourse(
    id: string,
    payload: UpdateCoursePayload,
  ): Promise<AdminCourseItem> {
    const res = await requestWithAuth<AdminCourseItem>(
      `/admin/courses/${id}`,
      'PUT',
      payload,
      'Không thể cập nhật khóa học.',
    );
    invalidateAdminCacheByPrefix([`/admin/courses/${id}`, '/admin/courses', '/admin/dashboard']);
    return res;
  },

  async deleteCourse(id: string): Promise<{ success: boolean; message: string }> {
    const res = await requestWithAuth<{ success: boolean; message: string }>(
      `/admin/courses/${id}`,
      'DELETE',
      undefined,
      'Không thể xóa khóa học.',
    );
    invalidateAdminCacheByPrefix([`/admin/courses/${id}`, '/admin/courses', '/admin/dashboard', '/admin/activation-keys']);
    return res;
  },

  async addChapter(
    courseId: string,
    payload: { title: string; sortOrder?: number },
  ): Promise<Record<string, unknown>> {
    const res = await requestWithAuth<Record<string, unknown>>(
      `/admin/courses/${courseId}/chapters`,
      'POST',
      payload,
      'Không thể tạo chương học mới.',
    );
    invalidateAdminCacheByPrefix([`/admin/courses/${courseId}`, '/admin/courses', '/admin/dashboard']);
    return res;
  },

  peekUsersList(): AdminUsersResponse | null {
    return peekAdminCache<AdminUsersResponse>('/admin/users');
  },

  getUsersList(options?: { forceRefresh?: boolean }): Promise<AdminUsersResponse> {
    return readAdminWithSwr(
      '/admin/users',
      () =>
        requestWithAuth<AdminUsersResponse>(
          '/admin/users',
          'GET',
          undefined,
          'Không thể tải danh sách người dùng.',
        ),
      options,
    );
  },

  peekUserById(id: string): AdminUserDetailResponse | null {
    return peekAdminCache<AdminUserDetailResponse>(`/admin/users/${id}`);
  },

  getUserById(
    id: string,
    options?: { forceRefresh?: boolean },
  ): Promise<AdminUserDetailResponse> {
    return readAdminWithSwr(
      `/admin/users/${id}`,
      () =>
        requestWithAuth<AdminUserDetailResponse>(
          `/admin/users/${id}`,
          'GET',
          undefined,
          'Không thể tải chi tiết người dùng.',
        ),
      options,
    );
  },

  async updateUserStatus(
    id: string,
    status: 'ACTIVE' | 'SUSPENDED',
    reason?: string,
  ): Promise<AdminUserItem> {
    const res = await requestWithAuth<AdminUserItem>(
      `/admin/users/${id}/status`,
      'PUT',
      { status, ...(reason?.trim() ? { reason: reason.trim() } : {}) },
      'Không thể cập nhật trạng thái người dùng.',
    );
    invalidateAdminCacheByPrefix([`/admin/users/${id}`, '/admin/users', '/admin/dashboard']);
    return res;
  },

  async createUser(payload: CreateUserPayload): Promise<AdminUserItem> {
    const res = await requestWithAuth<AdminUserItem>(
      '/admin/users',
      'POST',
      payload,
      'Không thể tạo tài khoản người dùng.',
    );
    invalidateAdminCacheByPrefix(['/admin/users', '/admin/courses', '/admin/dashboard']);
    return res;
  },

  async bulkCreateUsers(payload: BulkCreateUsersPayload): Promise<BulkCreateUsersResponse> {
    const res = await requestWithAuth<BulkCreateUsersResponse>(
      '/admin/users/bulk',
      'POST',
      payload,
      'Không thể nhập danh sách người dùng.',
    );
    invalidateAdminCacheByPrefix(['/admin/users', '/admin/courses', '/admin/dashboard']);
    return res;
  },

  getCourseActivationKeys(courseId: string): Promise<AdminActivationKeysResponse> {
    return requestWithAuth<AdminActivationKeysResponse>(
      `/admin/courses/${courseId}/activation-keys`,
      'GET',
      undefined,
      'Không thể tải danh sách mã key của khóa học.',
    );
  },

  async createCourseActivationKeys(
    courseId: string,
    payload: { expiresInHours: number; quantity?: number },
  ): Promise<{
    message: string;
    totalCreated: number;
    expiresAt: string;
    keys: AdminActivationKeyItem[];
  }> {
    const res = await requestWithAuth<{
      message: string;
      totalCreated: number;
      expiresAt: string;
      keys: AdminActivationKeyItem[];
    }>(
      `/admin/courses/${courseId}/activation-keys`,
      'POST',
      payload,
      'Không thể tạo mã key cho khóa học.',
    );
    invalidateAdminCacheByPrefix(['/admin/activation-keys']);
    return res;
  },

  async deleteActivationKey(
    keyId: string,
    reason?: string,
  ): Promise<{ message: string; id: string }> {
    const qs = reason?.trim() ? `?reason=${encodeURIComponent(reason.trim())}` : '';
    const res = await requestWithAuth<{ message: string; id: string }>(
      `/admin/activation-keys/${keyId}${qs}`,
      'DELETE',
      undefined,
      'Không thể xóa mã key.',
    );
    invalidateAdminCacheByPrefix(['/admin/activation-keys']);
    return res;
  },

  invalidateActivationKeysCache(): void {
    invalidateAdminCacheByPrefix(['/admin/activation-keys', '/admin/dashboard']);
  },

  peekAllActivationKeys(params?: {
    courseId?: string;
    status?: string;
    search?: string;
  }): AdminAllActivationKeysResponse | null {
    return peekAdminCache<AdminAllActivationKeysResponse>(
      buildAllActivationKeysEndpoint(params),
    );
  },

  getAllActivationKeys(
    params?: {
      courseId?: string;
      status?: string;
      search?: string;
    },
    options?: { forceRefresh?: boolean },
  ): Promise<AdminAllActivationKeysResponse> {
    const endpoint = buildAllActivationKeysEndpoint(params);
    return readAdminWithSwr<AdminAllActivationKeysResponse>(
      endpoint,
      () =>
        requestWithAuth<AdminAllActivationKeysResponse>(
          endpoint,
          'GET',
          undefined,
          'Không thể tải danh sách mã key hệ thống.',
        ),
      options,
    );
  },

  async getAuditLogs(params?: {
    action?: string;
    targetType?: string;
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<AdminAuditLogsResponse> {
    const query = new URLSearchParams();
    if (params?.action && params.action !== 'ALL') query.append('action', params.action);
    if (params?.targetType && params.targetType !== 'ALL') {
      query.append('targetType', params.targetType);
    }
    if (params?.search?.trim()) query.append('search', params.search.trim());
    if (params?.page) query.append('page', String(params.page));
    if (params?.limit) query.append('limit', String(params.limit));
    const qs = query.toString();
    return requestWithAuth<AdminAuditLogsResponse>(
      `/admin/audit-logs${qs ? `?${qs}` : ''}`,
      'GET',
      undefined,
      'Không thể tải nhật ký hệ thống.',
    );
  },
};





