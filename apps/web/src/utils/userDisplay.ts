/**
 * Shared user display & validation helpers.
 */

const VIETNAMESE_PHONE_RE = /^(0|\+84)[0-9]{9,10}$/;

/**
 * Extracts 1-2 uppercase initials from a full name, falling back when blank.
 */
export function getInitials(name?: string | null, fallback = 'TK'): string {
  if (!name) return fallback;
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return fallback;
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/**
 * Normalizes and validates a Vietnamese phone number (`0...` or `+84...` -> local `0...`).
 */
export function validateAndNormalizePhone(raw: unknown): {
  phoneStr: string | null;
  error: string | null;
} {
  if (raw === undefined || raw === null || String(raw).trim() === '') {
    return { phoneStr: null, error: 'Vui lòng nhập số điện thoại.' };
  }
  const clean = String(raw).trim().replace(/[\s.-]/g, '');
  if (!VIETNAMESE_PHONE_RE.test(clean)) {
    return {
      phoneStr: null,
      error: `Số điện thoại "${String(raw).trim()}" không hợp lệ (gồm 10 số, ví dụ: 0912345678)`,
    };
  }
  return {
    phoneStr: clean.startsWith('+84') ? `0${clean.slice(3)}` : clean,
    error: null,
  };
}
