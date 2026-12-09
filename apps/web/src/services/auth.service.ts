import type {
  AuthResponse,
  LoginCredentials,
  RegisterCredentials,
  OtpResponse,
  VerifyOtpPayload,
  VerifyOtpResponse,
  VerifyResetOtpPayload,
  VerifyResetOtpResponse,
  ResetPasswordPayload,
  ResetPasswordResponse,
  GoogleAuthPayload,
  VerifyDeviceOtpPayload,
  ResendDeviceOtpPayload,
  CheckSessionResponse,
  User,
  UserDevice,
  ApiErrorResponse,
  UpdateProfilePayload,
  ChangePasswordPayload,
  SetInitialPasswordPayload,
} from '../types/auth.types';
import { getOrCreateDeviceId, getDeviceName } from '../utils/device';
import { isLegalConsentStorageKey } from '../utils/policyConsent';
import { API_BASE_URL } from '../config/env';

const SESSION_FLAG_KEY = 'tku_has_session';
const LAST_REFRESH_AT_KEY = 'tku_auth_last_refresh_at';
const DEVICE_ID_STORAGE_KEY = 'tku_device_id';
const AUTH_SYNC_CHANNEL = 'tku_auth_sync';
const LEGACY_STORAGE_KEYS = [
  'tku_access_token',
  'tku_token',
  'auth_token',
  'tku_refresh_token',
  'tku_user',
] as const;

type AuthSyncMessage =
  | { type: 'AUTH_SYNC'; accessToken: string; user: User }
  | { type: 'LOGOUT' };

let memoryAccessToken: string | null = null;
let memoryUser: User | null = null;
let lastSyncedAt = 0;

const delay = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

const wipeLocalAuthState = (): void => {
  memoryAccessToken = null;
  memoryUser = null;
  lastSyncedAt = 0;

  if (typeof window !== 'undefined') {
    localStorage.removeItem(SESSION_FLAG_KEY);
    localStorage.removeItem(LAST_REFRESH_AT_KEY);

    const keysToRemove = new Set<string>(LEGACY_STORAGE_KEYS);
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (
        key &&
        key.startsWith('tku_') &&
        key !== DEVICE_ID_STORAGE_KEY &&
        !isLegalConsentStorageKey(key)
      ) {
        keysToRemove.add(key);
      }
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));

    window.dispatchEvent(new CustomEvent('tku:auth-cleared'));
  }
};

const authSyncChannel =
  typeof window !== 'undefined' && typeof BroadcastChannel !== 'undefined'
    ? new BroadcastChannel(AUTH_SYNC_CHANNEL)
    : null;

if (authSyncChannel) {
  authSyncChannel.addEventListener(
    'message',
    (event: MessageEvent<AuthSyncMessage>) => {
      const msg = event.data;
      if (!msg || typeof msg !== 'object') return;

      if (msg.type === 'AUTH_SYNC' && msg.accessToken && msg.user) {
        memoryAccessToken = msg.accessToken;
        memoryUser = msg.user;
        lastSyncedAt = Date.now();
        if (typeof window !== 'undefined') {
          localStorage.setItem(SESSION_FLAG_KEY, '1');
          window.dispatchEvent(
            new CustomEvent('tku:auth-refreshed', {
              detail: { accessToken: msg.accessToken, user: msg.user },
            }),
          );
        }
      } else if (msg.type === 'LOGOUT') {
        wipeLocalAuthState();
      }
    },
  );
}

let inMemoryRefreshQueue: Promise<unknown> = Promise.resolve();

const runWithRefreshLock = async <T>(fn: () => Promise<T>): Promise<T> => {
  const lockManager =
    typeof navigator !== 'undefined'
      ? (navigator as Navigator & {
          locks?: {
            request: (
              name: string,
              callback: () => Promise<T>,
            ) => Promise<T>;
          };
        }).locks
      : undefined;

  if (lockManager && typeof lockManager.request === 'function') {
    return lockManager.request('tku_auth_refresh_lock', fn);
  }

  // Fallback in-memory single-flight queue when Web Locks API is unavailable.
  const next = inMemoryRefreshQueue.then(fn, fn);
  inMemoryRefreshQueue = next.catch(() => undefined);
  return next;
};

if (typeof window !== 'undefined') {
  if (localStorage.getItem('tku_user') && !localStorage.getItem(SESSION_FLAG_KEY)) {
    localStorage.setItem(SESSION_FLAG_KEY, '1');
  }
  for (const key of LEGACY_STORAGE_KEYS) {
    localStorage.removeItem(key);
  }
}

const handleAuthSession = (data: AuthResponse): void => {
  if (data.accessToken) {
    memoryAccessToken = data.accessToken;
  }
  if (data.user) {
    memoryUser = data.user;
  }
  lastSyncedAt = Date.now();
  if (typeof window !== 'undefined') {
    localStorage.setItem(SESSION_FLAG_KEY, '1');
    localStorage.setItem(LAST_REFRESH_AT_KEY, String(lastSyncedAt));

    if (data.accessToken) {
      window.dispatchEvent(new CustomEvent('tku:auth-refreshed', { detail: data }));
      if (data.user && authSyncChannel) {
        authSyncChannel.postMessage({
          type: 'AUTH_SYNC',
          accessToken: data.accessToken,
          user: data.user,
        } satisfies AuthSyncMessage);
      }
    }
  }
};

const isTechnicalError = (msg: string): boolean => {
  const lower = msg.toLowerCase();
  return (
    lower.includes('prisma') ||
    lower.includes('sql') ||
    lower.includes('database') ||
    lower.includes('jwt') ||
    lower.includes('stack') ||
    lower.includes('.env') ||
    lower.includes('exception') ||
    lower.includes('transporter') ||
    lower.includes('internal server')
  );
};

const extractErrorMessage = async (
  response: Response,
  fallbackMessage: string,
): Promise<string> => {
  if (response.status >= 500) {
    return 'Hệ thống đang bận hoặc gián đoạn kết nối. Vui lòng thử lại sau.';
  }
  try {
    const errorData: ApiErrorResponse = await response.json();
    if (Array.isArray(errorData.message) && errorData.message.length > 0) {
      const msg = errorData.message[0];
      if (typeof msg === 'string' && msg.trim() && !isTechnicalError(msg)) {
        return msg;
      }
    }
    if (typeof errorData.message === 'string' && errorData.message.trim()) {
      if (!isTechnicalError(errorData.message)) {
        return errorData.message;
      }
    }
  } catch {
    return fallbackMessage;
  }
  return fallbackMessage;
};

let activeRefreshPromise: Promise<AuthResponse | null> | null = null;

async function postPublicAuthJson<T>(
  endpoint: string,
  payload: unknown,
  fallbackErrorMessage: string,
  includeCredentials = false,
): Promise<T> {
  try {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      ...(includeCredentials ? { credentials: 'include' as const } : {}),
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const message = await extractErrorMessage(response, fallbackErrorMessage);
      throw new Error(message);
    }

    return (await response.json()) as T;
  } catch (err: unknown) {
    if (err instanceof Error) {
      throw err;
    }
    throw new Error('Không thể kết nối đến máy chủ API.', { cause: err });
  }
}

function withDeviceMetadata<T extends { deviceId?: string; deviceName?: string }>(
  payload: T,
): T {
  return {
    ...payload,
    deviceId: payload.deviceId || getOrCreateDeviceId(),
    deviceName: payload.deviceName || getDeviceName(),
  };
}

async function authenticateWithCookie(
  endpoint: string,
  payload: unknown,
  fallbackErrorMessage: string,
): Promise<AuthResponse> {
  const data = await postPublicAuthJson<AuthResponse>(
    endpoint,
    payload,
    fallbackErrorMessage,
    true,
  );
  if (data.accessToken && data.user) {
    handleAuthSession(data);
  }
  return data;
}

async function requestAuthJson<T>(
  endpoint: string,
  init: RequestInit,
  fallbackErrorMessage: string,
): Promise<T> {
  const response = await authService.fetchWithAuth(`${API_BASE_URL}${endpoint}`, init);

  if (!response.ok) {
    const message = await extractErrorMessage(response, fallbackErrorMessage);
    throw new Error(message);
  }

  return (await response.json()) as T;
}

export const authService = {
  sendRegisterOtp(credentials: RegisterCredentials): Promise<OtpResponse> {
    return postPublicAuthJson<OtpResponse>(
      '/auth/register',
      credentials,
      'Đăng ký không thành công. Vui lòng kiểm tra lại thông tin.',
    );
  },

  verifyOtp(payload: VerifyOtpPayload): Promise<VerifyOtpResponse> {
    return postPublicAuthJson<VerifyOtpResponse>(
      '/auth/verify-otp',
      payload,
      'Mã xác thực không hợp lệ hoặc đã hết hạn.',
    );
  },

  resendOtp(email: string): Promise<OtpResponse> {
    return postPublicAuthJson<OtpResponse>(
      '/auth/resend-otp',
      { email },
      'Không thể gửi lại mã OTP. Vui lòng thử lại sau.',
    );
  },

  forgotPassword(email: string): Promise<OtpResponse> {
    return postPublicAuthJson<OtpResponse>(
      '/auth/forgot-password',
      { email },
      'Không thể xử lý yêu cầu khôi phục mật khẩu. Vui lòng kiểm tra lại email.',
    );
  },

  verifyResetOtp(payload: VerifyResetOtpPayload): Promise<VerifyResetOtpResponse> {
    return postPublicAuthJson<VerifyResetOtpResponse>(
      '/auth/verify-reset-otp',
      payload,
      'Mã xác thực không chính xác hoặc đã hết hạn.',
    );
  },

  resendResetOtp(email: string): Promise<OtpResponse> {
    return postPublicAuthJson<OtpResponse>(
      '/auth/resend-reset-otp',
      { email },
      'Không thể gửi lại mã OTP. Vui lòng thử lại sau.',
    );
  },

  resetPassword(payload: ResetPasswordPayload): Promise<ResetPasswordResponse> {
    return postPublicAuthJson<ResetPasswordResponse>(
      '/auth/reset-password',
      payload,
      'Đặt lại mật khẩu không thành công. Vui lòng thử lại.',
    );
  },

  login(credentials: LoginCredentials): Promise<AuthResponse> {
    return authenticateWithCookie(
      '/auth/login',
      withDeviceMetadata(credentials),
      'Đăng nhập không thành công. Vui lòng thử lại.',
    );
  },

  loginWithGoogle(payload: GoogleAuthPayload): Promise<AuthResponse> {
    return authenticateWithCookie(
      '/auth/google',
      withDeviceMetadata(payload),
      'Đăng nhập bằng Google không thành công. Vui lòng thử lại.',
    );
  },

  verifyDeviceOtp(payload: VerifyDeviceOtpPayload): Promise<AuthResponse> {
    return authenticateWithCookie(
      '/auth/verify-device-otp',
      payload,
      'Mã xác thực thiết bị không hợp lệ hoặc đã hết hạn.',
    );
  },

  resendDeviceOtp(payload: ResendDeviceOtpPayload): Promise<OtpResponse> {
    return postPublicAuthJson<OtpResponse>(
      '/auth/resend-device-otp',
      payload,
      'Không thể gửi lại mã OTP thiết bị. Vui lòng thử lại sau.',
      true,
    );
  },

  async checkSession(): Promise<CheckSessionResponse> {
    const token = this.getStoredToken();
    if (!token) {
      return { valid: false, code: 'UNAUTHORIZED' };
    }

    const deviceId =
      typeof window !== 'undefined'
        ? localStorage.getItem(DEVICE_ID_STORAGE_KEY)
        : null;

    try {
      const response = await fetch(`${API_BASE_URL}/auth/check-session`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          ...(deviceId ? { 'x-device-id': deviceId } : {}),
        },
        credentials: 'include',
      });

      if (response.status >= 500) {
        return { valid: true };
      }

      if (response.status === 401 || response.status === 403) {
        return { valid: false, code: 'TOKEN_EXPIRED' };
      }

      if (!response.ok) {
        return { valid: true };
      }

      const data: CheckSessionResponse = await response.json();
      return data;
    } catch {
      return { valid: true };
    }
  },

  async refreshTokens(): Promise<AuthResponse | null> {
    if (activeRefreshPromise) {
      return activeRefreshPromise;
    }

    const startedAt = Date.now();
    activeRefreshPromise = runWithRefreshLock(async () => {
      if (lastSyncedAt >= startedAt && memoryAccessToken && memoryUser) {
        return {
          accessToken: memoryAccessToken,
          user: memoryUser,
        };
      }

      if (typeof window !== 'undefined') {
        const externalRefreshAt = Number(
          localStorage.getItem(LAST_REFRESH_AT_KEY) || '0',
        );
        if (externalRefreshAt >= startedAt) {
          // Allow queued BroadcastChannel AUTH_SYNC message from the winning tab to flush
          await delay(40);
          if (lastSyncedAt >= startedAt && memoryAccessToken && memoryUser) {
            return {
              accessToken: memoryAccessToken,
              user: memoryUser,
            };
          }
        }
      }

      const maxAttempts = 3;
      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
          const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            credentials: 'include',
            body: JSON.stringify({}),
          });

          if (response.ok) {
            const data: AuthResponse = await response.json();
            if (data.accessToken && data.user) {
              handleAuthSession(data);
            }
            return data;
          }

          if (response.status === 401 || response.status === 403) {
            this.clearLocalAuthState();
            return null;
          }

          if (response.status < 500) {
            return null;
          }
        } catch {
          // Transient network error — fall through to retry backoff
        }

        if (attempt >= maxAttempts) {
          return null;
        }
        await delay(attempt * 500);
      }
      return null;
    }).finally(() => {
      activeRefreshPromise = null;
    });

    return activeRefreshPromise;
  },

  clearLocalAuthState(): void {
    wipeLocalAuthState();
  },

  logout(): void {
    const token = this.getStoredToken();
    void fetch(`${API_BASE_URL}/auth/logout`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      credentials: 'include',
      keepalive: true,
      body: JSON.stringify({}),
    }).catch(() => {});

    wipeLocalAuthState();

    if (authSyncChannel) {
      authSyncChannel.postMessage({ type: 'LOGOUT' } satisfies AuthSyncMessage);
    }
  },

  async fetchWithAuth(
    input: RequestInfo | URL,
    init?: RequestInit,
    options?: { optionalAuth?: boolean; unauthenticatedMessage?: string },
  ): Promise<Response> {
    let token = await this.getValidToken();
    if (!token && !options?.optionalAuth) {
      throw new Error(
        options?.unauthenticatedMessage || 'Vui lòng đăng nhập để tiếp tục.',
      );
    }

    const buildInit = (tk: string | null): RequestInit => {
      const headers = new Headers(init?.headers);
      if (tk) {
        headers.set('Authorization', `Bearer ${tk}`);
      } else {
        headers.delete('Authorization');
      }
      return {
        ...init,
        headers,
        credentials: init?.credentials ?? 'include',
      };
    };

    let response = await fetch(input, buildInit(token));

    if (response.status === 401 && (token || this.hasSession())) {
      const refreshed = await this.refreshTokens();
      if (refreshed?.accessToken) {
        token = refreshed.accessToken;
        response = await fetch(input, buildInit(token));
      }
    }

    return response;
  },

  sessionFlagKey: SESSION_FLAG_KEY,

  async getProfile(): Promise<User> {
    const user = await requestAuthJson<User>(
      '/auth/profile',
      { method: 'GET' },
      'Không thể lấy thông tin cá nhân. Vui lòng thử lại sau.',
    );
    memoryUser = user;
    return user;
  },

  async updateProfile(payload: UpdateProfilePayload): Promise<User> {
    const updatedUser = await requestAuthJson<User>(
      '/auth/profile',
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      },
      'Cập nhật thông tin thất bại. Vui lòng kiểm tra lại.',
    );
    memoryUser = updatedUser;
    return updatedUser;
  },

  async changePassword(payload: ChangePasswordPayload): Promise<{ message: string }> {
    return requestAuthJson<{ message: string }>(
      '/auth/change-password',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      },
      'Đổi mật khẩu không thành công. Vui lòng thử lại.',
    );
  },

  async setInitialPassword(payload: SetInitialPasswordPayload): Promise<{ message: string }> {
    const result = await requestAuthJson<{ message: string }>(
      '/auth/set-initial-password',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      },
      'Thiết lập mật khẩu không thành công. Vui lòng thử lại.',
    );

    if (memoryUser) {
      memoryUser = { ...memoryUser, hasPassword: true };
    }

    return result;
  },

  async getDevices(): Promise<UserDevice[]> {
    return requestAuthJson<UserDevice[]>(
      '/auth/devices',
      { method: 'GET' },
      'Không thể tải danh sách thiết bị.',
    );
  },

  async logoutDevice(deviceIdOrId: string): Promise<{ message: string }> {
    return requestAuthJson<{ message: string }>(
      `/auth/devices/${encodeURIComponent(deviceIdOrId)}`,
      { method: 'DELETE' },
      'Đăng xuất thiết bị thất bại.',
    );
  },

  async logoutOtherDevices(): Promise<{ message: string; revokedCount: number }> {
    return requestAuthJson<{ message: string; revokedCount: number }>(
      '/auth/devices/others',
      { method: 'DELETE' },
      'Đăng xuất các thiết bị khác thất bại.',
    );
  },

  async uploadAvatar(file: File): Promise<{ avatarUrl: string; user: User }> {
    const formData = new FormData();
    formData.append('file', file);

    const data = await requestAuthJson<{ avatarUrl: string; user: User }>(
      '/auth/upload-avatar',
      { method: 'POST', body: formData },
      'Tải lên ảnh đại diện thất bại. Vui lòng thử lại.',
    );
    if (data.user) {
      memoryUser = data.user;
    }
    return data;
  },

  async exportMyData(): Promise<Record<string, unknown>> {
    return requestAuthJson<Record<string, unknown>>(
      '/auth/export-my-data',
      { method: 'GET' },
      'Không thể tải bản sao dữ liệu cá nhân. Vui lòng thử lại sau.',
    );
  },

  async clearMyAiHistory(): Promise<{ message: string; deletedCount: number }> {
    return requestAuthJson<{ message: string; deletedCount: number }>(
      '/auth/ai-history',
      { method: 'DELETE' },
      'Không thể xóa lịch sử Gia sư AI. Vui lòng thử lại sau.',
    );
  },

  getStoredToken(): string | null {
    return memoryAccessToken;
  },

  async getValidToken(): Promise<string | null> {
    if (memoryAccessToken) {
      return memoryAccessToken;
    }
    if (activeRefreshPromise) {
      const res = await activeRefreshPromise;
      return res?.accessToken ?? null;
    }
    if (this.hasSession()) {
      const res = await this.refreshTokens();
      return res?.accessToken ?? null;
    }
    return null;
  },

  hasSession(): boolean {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem(SESSION_FLAG_KEY) === '1';
  },

  getTokenExpiry(jwtToken?: string | null): number | null {
    const targetToken = jwtToken ?? memoryAccessToken;
    if (!targetToken) return null;
    try {
      const parts = targetToken.split('.');
      if (parts.length !== 3) return null;
      const base64Url = parts[1];
      const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
      const jsonPayload = decodeURIComponent(
        atob(base64)
          .split('')
          .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
          .join(''),
      );
      const parsed = JSON.parse(jsonPayload) as { exp?: number };
      return typeof parsed.exp === 'number' ? parsed.exp : null;
    } catch {
      return null;
    }
  },

  getStoredUser(): User | null {
    return memoryUser;
  },

  setStoredUser(user: User | null): void {
    memoryUser = user;
  },
};
