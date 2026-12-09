import React, { useCallback, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  BookOpenCheck,
  CheckCircle2,
  FlaskConical,
  Lock,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/useAuth';
import {
  OPEN_CONSENT_SETTINGS_EVENT,
  persistStoredConsent,
  readStoredConsent,
  type StoredConsentRecord,
} from '../../utils/policyConsent';
import './policyConsentPopup.css';

const CONSENT_HIGHLIGHTS = [
  {
    id: 'account',
    tone: 'blue',
    title: 'Bảo mật tài khoản:',
    desc: 'Phiên đăng nhập mã hóa và xác thực thiết bị mới qua OTP.',
    Icon: Lock,
  },
  {
    id: 'learning',
    tone: 'emerald',
    title: 'Dữ liệu chỉ phục vụ học tập:',
    desc: 'Lưu tiến độ, bài thi & chứng chỉ QR — không quảng cáo.',
    Icon: BookOpenCheck,
  },
  {
    id: 'ai',
    tone: 'purple',
    title: 'Minh bạch Gia sư AI:',
    desc: 'Hỗ trợ tham khảo 24/7, toàn quyền xuất hoặc xóa lịch sử AI.',
    Icon: Sparkles,
  },
] as const;

function isHiddenRoute(pathname: string): boolean {
  if (
    pathname.startsWith('/login') ||
    pathname.startsWith('/register') ||
    pathname.startsWith('/forgot-password') ||
    pathname.startsWith('/privacy') ||
    pathname.startsWith('/chinh-sach-bao-mat') ||
    pathname.startsWith('/terms') ||
    pathname.startsWith('/dieu-khoan-su-dung') ||
    pathname.startsWith('/session-terminated')
  ) {
    return true;
  }

  // Không che màn hình khi thí sinh đang làm bài thi bấm giờ
  if (/^\/courses\/[^/]+\/exams\/[^/]+\/take(?:\/|$)/.test(pathname)) {
    return true;
  }

  return false;
}

interface PolicyConsentInnerProps {
  userId: string | null;
  userFullName?: string;
  isLoading: boolean;
  pathname: string;
}

const PolicyConsentInner: React.FC<PolicyConsentInnerProps> = ({
  userId,
  userFullName,
  isLoading,
  pathname,
}) => {
  const [savedConsent, setSavedConsent] = useState<StoredConsentRecord | null>(
    () => (userId ? readStoredConsent(userId) : null),
  );
  const [isManuallyOpened, setIsManuallyOpened] = useState(false);
  const [isCustomizing, setIsCustomizing] = useState(false);
  const [learningPersonalization, setLearningPersonalization] = useState<boolean>(
    () => readStoredConsent(userId)?.learningPersonalization ?? true,
  );

  useEffect(() => {
    const handleOpenSettings = () => {
      const current = readStoredConsent(userId);
      setSavedConsent(current);
      setLearningPersonalization(current?.learningPersonalization ?? true);
      setIsCustomizing(true);
      setIsManuallyOpened(true);
    };

    window.addEventListener(OPEN_CONSENT_SETTINGS_EVENT, handleOpenSettings);
    return () => {
      window.removeEventListener(
        OPEN_CONSENT_SETTINGS_EVENT,
        handleOpenSettings,
      );
    };
  }, [userId]);

  // Chỉ tự hiển thị khi người dùng ĐÃ ĐĂNG NHẬP và tài khoản chưa từng bấm xác nhận hoặc tắt X;
  // tuyệt đối không tự hiện ở trang đăng nhập, đăng ký, quên mật khẩu hoặc lúc chưa đăng nhập.
  const shouldAutoShow =
    !isLoading &&
    Boolean(userId) &&
    !savedConsent &&
    !isHiddenRoute(pathname);

  const shouldShow = isManuallyOpened || shouldAutoShow;

  const handleClosePopup = useCallback(() => {
    if (isManuallyOpened && savedConsent) {
      setIsManuallyOpened(false);
      setIsCustomizing(false);
      return;
    }
    const record = persistStoredConsent(userId, 'dismissed', false, false);
    setSavedConsent(record);
    setLearningPersonalization(false);
    setIsManuallyOpened(false);
    setIsCustomizing(false);
  }, [isManuallyOpened, savedConsent, userId]);

  useEffect(() => {
    if (!shouldShow) return undefined;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClosePopup();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [shouldShow, handleClosePopup]);

  if (!shouldShow) {
    return null;
  }

  const handleSaveChoice = (
    decision: StoredConsentRecord['decision'],
    enablePersonalization: boolean,
  ) => {
    const record = persistStoredConsent(userId, decision, enablePersonalization);
    setSavedConsent(record);
    setLearningPersonalization(enablePersonalization);
    setIsManuallyOpened(false);
    setIsCustomizing(false);
  };

  return (
    <aside
      className="tku-consent-backdrop"
      role="dialog"
      aria-modal="false"
      aria-labelledby="tku-consent-heading"
    >
      <div className="tku-consent-card">
        <div className="tku-consent-banner">
          <div className="tku-consent-banner__left">
            <div className="tku-consent-banner__icon" aria-hidden="true">
              <FlaskConical size={20} />
            </div>
            <div>
              <span className="tku-consent-banner__pill">
                <ShieldCheck size={11} />
                <span>Học tập an toàn • TKU Academy</span>
              </span>
              <h2 id="tku-consent-heading" className="tku-consent-title">
                Chính sách Học tập &amp; Bảo mật
              </h2>
            </div>
          </div>

          <button
            type="button"
            className="tku-consent-close"
            onClick={handleClosePopup}
            aria-label={isManuallyOpened ? 'Đóng thiết lập quyền riêng tư' : 'Đóng thông báo chính sách'}
            title={isManuallyOpened ? 'Đóng' : 'Đóng và không hiện lại'}
          >
            <X size={16} />
          </button>
        </div>

        <div className="tku-consent-body">
          <p className="tku-consent-greeting">
            {userFullName ? (
              <>
                Chào <strong>{userFullName}</strong>, để bảo vệ lộ trình học và
                tài khoản cá nhân, vui lòng xác nhận đồng ý với{' '}
              </>
            ) : (
              <>Để bảo vệ lộ trình học và dữ liệu cá nhân, vui lòng xác nhận đồng ý với </>
            )}
            <Link to="/terms">Điều khoản sử dụng</Link> và{' '}
            <Link to="/privacy">Chính sách bảo mật</Link>.
          </p>

          {!isCustomizing ? (
            <div className="tku-consent-highlights">
              {CONSENT_HIGHLIGHTS.map((item) => (
                <div key={item.id} className="tku-consent-highlight">
                  <span
                    className={`tku-consent-highlight__icon tku-consent-highlight__icon--${item.tone}`}
                    aria-hidden="true"
                  >
                    <item.Icon size={14} />
                  </span>
                  <span className="tku-consent-highlight__text">
                    <strong>{item.title}</strong> {item.desc}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div
              className="tku-consent-prefs"
              aria-label="Tùy chỉnh quyền riêng tư"
            >
              <div className="tku-consent-pref-item">
                <div className="tku-consent-pref-info">
                  <div className="tku-consent-pref-title-row">
                    <span className="tku-consent-pref-title">
                      Phiên đăng nhập &amp; An toàn thiết bị
                    </span>
                    <span className="tku-consent-pref-badge">Luôn bật</span>
                  </div>
                  <p className="tku-consent-pref-desc">
                    Duy trì đăng nhập HttpOnly, bảo vệ 2 thiết bị và xác thực OTP
                    khi phát hiện thiết bị mới.
                  </p>
                </div>
              </div>

              <div className="tku-consent-pref-item">
                <div className="tku-consent-pref-info">
                  <div className="tku-consent-pref-title-row">
                    <label
                      htmlFor="tku-consent-ai-toggle"
                      className="tku-consent-pref-title"
                    >
                      Cá nhân hóa học tập &amp; Gia sư AI
                    </label>
                  </div>
                  <p className="tku-consent-pref-desc">
                    Ghi nhớ bộ lọc bài học, gợi ý ôn tập câu sai và lưu lịch sử
                    trao đổi Gia sư AI.
                  </p>
                </div>

                <label
                  className="tku-consent-switch"
                  aria-label="Bật hoặc tắt cá nhân hóa học tập và Gia sư AI"
                >
                  <input
                    id="tku-consent-ai-toggle"
                    type="checkbox"
                    role="switch"
                    checked={learningPersonalization}
                    onChange={(e) => setLearningPersonalization(e.target.checked)}
                  />
                  <span className="tku-consent-switch__track" />
                </label>
              </div>
            </div>
          )}

          <div className="tku-consent-actions">
            {isCustomizing ? (
              <>
                <button
                  type="button"
                  className="tku-consent-btn tku-consent-btn--primary"
                  onClick={() =>
                    handleSaveChoice(
                      learningPersonalization ? 'custom' : 'essential',
                      learningPersonalization,
                    )
                  }
                >
                  <CheckCircle2 size={16} />
                  <span>Lưu tùy chọn &amp; Tiếp tục học</span>
                </button>
                <div className="tku-consent-actions__secondary-row">
                  <button
                    type="button"
                    className="tku-consent-btn tku-consent-btn--secondary"
                    onClick={() => handleSaveChoice('all', true)}
                  >
                    <span>Đồng ý tất cả</span>
                  </button>
                  <button
                    type="button"
                    className="tku-consent-btn tku-consent-btn--ghost"
                    onClick={() => setIsCustomizing(false)}
                  >
                    <span>Quay lại</span>
                  </button>
                </div>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="tku-consent-btn tku-consent-btn--primary"
                  onClick={() => handleSaveChoice('all', true)}
                >
                  <CheckCircle2 size={16} />
                  <span>Tôi đồng ý &amp; Bắt đầu học</span>
                </button>
                <button
                  type="button"
                  className="tku-consent-btn tku-consent-btn--ghost tku-consent-btn--full"
                  onClick={() => setIsCustomizing(true)}
                >
                  <SlidersHorizontal size={14} />
                  <span>Tùy chỉnh quyền riêng tư</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </aside>
  );
};

export const PolicyConsentPopup: React.FC = () => {
  const { pathname } = useLocation();
  const { user, isAuthenticated, isLoading } = useAuth();
  const userId = isAuthenticated && user?.id ? user.id : null;

  return (
    <PolicyConsentInner
      key={userId ?? 'guest'}
      userId={userId}
      userFullName={user?.fullName}
      isLoading={isLoading}
      pathname={pathname}
    />
  );
};

export default PolicyConsentPopup;
