/**
 * Shared cached Vietnamese date/time and media timestamp formatting utilities.
 */

const VI_DATE_FORMATTER = new Intl.DateTimeFormat('vi-VN', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

const VI_TIME_FORMATTER = new Intl.DateTimeFormat('vi-VN', {
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

const VI_DATETIME_FORMATTER = new Intl.DateTimeFormat('vi-VN', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

/**
 * Formats an ISO/date string as `DD/MM/YYYY HH:mm` (or `fallback` on invalid/empty).
 */
export function formatDateTime(
  dateString?: string | null,
  fallback = '—',
): string {
  if (!dateString) return fallback;
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return dateString;
  return VI_DATETIME_FORMATTER.format(date);
}

/**
 * Splits an ISO/date string into separate formatted date and `HH:mm` time strings.
 */
export function formatDateParts(
  dateString?: string | null,
): { date: string; time: string } {
  if (!dateString) return { date: '—', time: '' };
  const parsed = new Date(dateString);
  if (Number.isNaN(parsed.getTime())) return { date: dateString, time: '' };
  return {
    date: VI_DATE_FORMATTER.format(parsed),
    time: VI_TIME_FORMATTER.format(parsed),
  };
}

/**
 * Formats a past timestamp into Vietnamese relative time (`Vừa xong`, `N phút trước`, ...).
 */
export function formatRelativeTime(dateString?: string | null): string {
  if (!dateString) return 'Gần đây';
  const parsed = new Date(dateString);
  const timeMs = parsed.getTime();
  if (Number.isNaN(timeMs)) return 'Gần đây';

  const diffMs = Math.max(0, Date.now() - timeMs);
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return 'Vừa xong';
  if (diffMins < 60) return `${diffMins} phút trước`;

  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours} giờ trước`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays} ngày trước`;

  return VI_DATE_FORMATTER.format(parsed);
}

/**
 * Formats a video position in seconds to `mm:ss` or `hh:mm:ss`.
 */
export function formatVideoTime(seconds: number): string {
  if (!Number.isFinite(seconds)) return '00:00';
  const safeSecs = Math.max(0, Math.floor(seconds));
  const h = Math.floor(safeSecs / 3600);
  const m = Math.floor((safeSecs % 3600) / 60);
  const s = safeSecs % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
