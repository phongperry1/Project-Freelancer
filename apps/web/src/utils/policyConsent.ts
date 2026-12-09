export const CONSENT_STORAGE_PREFIX = 'tku_legal_consent_v1';
export const GUEST_CONSENT_STORAGE_KEY = 'tku_legal_consent_guest_v1';
export const CONSENT_VERSION = '2026.1';
export const OPEN_CONSENT_SETTINGS_EVENT = 'tku:open-consent-settings';

export interface StoredConsentRecord {
  version: string;
  essential: true;
  learningPersonalization: boolean;
  acceptedPolicies: boolean;
  decision: 'all' | 'essential' | 'custom' | 'dismissed';
  updatedAt: string;
}

function getStorageKey(userId: string | null): string {
  return userId
    ? `${CONSENT_STORAGE_PREFIX}:${userId}`
    : GUEST_CONSENT_STORAGE_KEY;
}

function parseConsentJson(raw: string | null): StoredConsentRecord | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<StoredConsentRecord>;
    if (
      parsed.version === CONSENT_VERSION &&
      typeof parsed.acceptedPolicies === 'boolean' &&
      typeof parsed.learningPersonalization === 'boolean'
    ) {
      return {
        version: CONSENT_VERSION,
        essential: true,
        learningPersonalization: parsed.learningPersonalization,
        acceptedPolicies: parsed.acceptedPolicies,
        decision: parsed.decision ?? 'all',
        updatedAt: parsed.updatedAt ?? new Date().toISOString(),
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function readStoredConsent(
  userId: string | null,
): StoredConsentRecord | null {
  if (typeof window === 'undefined') return null;
  try {
    return parseConsentJson(window.localStorage.getItem(getStorageKey(userId)));
  } catch {
    return null;
  }
}

export function persistStoredConsent(
  userId: string | null,
  decision: StoredConsentRecord['decision'],
  learningPersonalization: boolean,
  acceptedPolicies = decision !== 'dismissed',
): StoredConsentRecord {
  const record: StoredConsentRecord = {
    version: CONSENT_VERSION,
    essential: true,
    learningPersonalization,
    acceptedPolicies,
    decision,
    updatedAt: new Date().toISOString(),
  };

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(getStorageKey(userId), JSON.stringify(record));
    } catch {
      // Bỏ qua nếu trình duyệt chặn localStorage (chế độ ẩn danh nghiêm ngặt)
    }
  }

  return record;
}

/**
 * Kiểm tra key localStorage có thuộc dữ liệu đồng ý chính sách cần giữ lại khi đăng xuất không.
 */
export function isLegalConsentStorageKey(key: string): boolean {
  return (
    key === GUEST_CONSENT_STORAGE_KEY ||
    key.startsWith(`${CONSENT_STORAGE_PREFIX}:`)
  );
}

/**
 * Trigger dùng cho Footer để người dùng mở lại bảng tùy chọn quyền riêng tư.
 */
export function openPolicyConsentSettings(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(OPEN_CONSENT_SETTINGS_EVENT));
}
