import { authService } from './auth.service';

export interface NotificationItem {
  id: string;
  title: string;
  content: string;
  targetUrl: string;
  isRead: boolean;
  createdAt: string;
}

export interface NotificationListResponse {
  notifications: NotificationItem[];
  unreadCount: number;
}

export interface ActivationKeyUsedEvent {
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

export interface NotificationStreamEvent {
  type: 'notification' | 'unread_count' | 'ping' | 'activation_key_used';
  unreadCount?: number;
  notification?: {
    id?: string;
    title: string;
    content: string;
    targetUrl: string;
    createdAt?: string;
  };
  activationKey?: ActivationKeyUsedEvent;
}

const API_BASE_URL =
  import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api/v1';

class NotificationService {
  private hasActiveAuth(): boolean {
    return Boolean(authService.getStoredToken() || authService.hasSession());
  }

  private async sendPatch(endpoint: string): Promise<boolean> {
    if (!this.hasActiveAuth()) return false;

    try {
      const response = await authService.fetchWithAuth(
        `${API_BASE_URL}${endpoint}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
        },
      );

      return response.ok;
    } catch {
      return false;
    }
  }

  async getNotifications(limit = 30): Promise<NotificationListResponse> {
    try {
      const response = await authService.fetchWithAuth(
        `${API_BASE_URL}/notifications?limit=${limit}`,
        {
          headers: { 'Content-Type': 'application/json' },
        },
        { optionalAuth: true },
      );

      if (!response.ok) {
        return { notifications: [], unreadCount: 0 };
      }

      return await response.json();
    } catch {
      return { notifications: [], unreadCount: 0 };
    }
  }

  async getUnreadCount(): Promise<number> {
    if (!this.hasActiveAuth()) return 0;

    try {
      const response = await authService.fetchWithAuth(
        `${API_BASE_URL}/notifications/unread-count`,
        {
          headers: { 'Content-Type': 'application/json' },
        },
        { optionalAuth: true },
      );

      if (!response.ok) return 0;

      const data = await response.json();
      return data?.unreadCount || 0;
    } catch {
      return 0;
    }
  }

  markAsRead(id: string): Promise<boolean> {
    return this.sendPatch(`/notifications/${encodeURIComponent(id)}/read`);
  }

  markAllAsRead(): Promise<boolean> {
    return this.sendPatch('/notifications/read-all');
  }

  /**
   * Kết nối luồng thông báo real-time SSE qua fetchWithAuth (hỗ trợ auto-refresh token)
   */
  async subscribeToStream(
    signal: AbortSignal,
    onEvent: (event: NotificationStreamEvent) => void,
    onConnectionChange?: (connected: boolean) => void,
  ): Promise<void> {
    if (!this.hasActiveAuth()) return;

    const response = await authService.fetchWithAuth(
      `${API_BASE_URL}/notifications/stream`,
      {
        method: 'GET',
        headers: {
          Accept: 'text/event-stream',
          'Cache-Control': 'no-cache',
        },
        signal,
      },
      { optionalAuth: true },
    );

    if (!response.ok || !response.body) {
      onConnectionChange?.(false);
      const err = new Error(`SSE stream unavailable (${response.status})`) as Error & {
        status?: number;
      };
      err.status = response.status;
      throw err;
    }

    onConnectionChange?.(true);

    const reader = response.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';

    try {
      while (!signal.aborted) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        // Chuẩn hóa line endings và xử lý từng event block kết thúc bằng dòng trống
        const normalized = buffer.replaceAll('\r\n', '\n');
        const frames = normalized.split('\n\n');
        buffer = frames.pop() ?? '';

        for (const frame of frames) {
          const dataLines = frame
            .split('\n')
            .filter((line) => line.startsWith('data:'))
            .map((line) => line.slice(5).trimStart());
          if (dataLines.length === 0) continue;

          const rawJson = dataLines.join('\n').trim();
          if (!rawJson) continue;
          try {
            const parsed = JSON.parse(rawJson) as NotificationStreamEvent;
            onEvent(parsed);
          } catch {
            // Bỏ qua frame không hợp lệ
          }
        }
      }
    } finally {
      onConnectionChange?.(false);
      try {
        await reader.cancel();
      } catch {
        // Bỏ qua khi stream đã đóng
      }
    }
  }
}

export const notificationService = new NotificationService();
