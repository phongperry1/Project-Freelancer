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
}

export const notificationService = new NotificationService();
