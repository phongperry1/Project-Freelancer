import {
  AlertCircle,
  Check,
  ChevronRight,
  Database,
  Download,
  Eye,
  EyeOff,
  Home,
  Loader2,
  Lock,
  Shield,
  ShieldCheck,
  Sparkles,
  Smartphone,
  Tablet,
  Monitor,
  Laptop,
  LogOut,
  Globe,
  Trash2,
  X,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/useAuth';
import { useToast } from '../../context/useToast';
import { authService } from '../../services/auth.service';
import type { UserDevice } from '../../types/auth.types';
import { ProfileSidebar } from './ProfileSidebar';
import { ProfileAuthGate } from './ProfileAuthGate';
import { useProfileMountSync } from './profile.utils';
import './profile.css';

export const SecurityPage: React.FC = () => {
  const { user, isAuthenticated, updateUser } = useAuth();
  const { toast } = useToast();

  // Password Change State
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const hasPassword = user?.hasPassword !== false;

  // Device Management State (Giai đoạn 2)
  const [devices, setDevices] = useState<UserDevice[]>([]);
  const [isLoadingDevices, setIsLoadingDevices] = useState<boolean>(true);
  const [revokingDeviceId, setRevokingDeviceId] = useState<string | null>(null);
  const [isRevokingOthers, setIsRevokingOthers] = useState<boolean>(false);

  // Personal Data & AI Privacy Controls State
  const [isExportingData, setIsExportingData] = useState<boolean>(false);
  const [isClearingAiHistory, setIsClearingAiHistory] = useState<boolean>(false);

  const fetchDevices = useCallback(async () => {
    try {
      setIsLoadingDevices(true);
      const data = await authService.getDevices();
      setDevices(data);
    } catch {
      // silently fallback
    } finally {
      setIsLoadingDevices(false);
    }
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;
    let isMounted = true;
    authService
      .getDevices()
      .then((data) => {
        if (!isMounted) return;
        setDevices(data);
      })
      .catch(() => {
        // silently fallback
      })
      .finally(() => {
        if (!isMounted) return;
        setIsLoadingDevices(false);
      });
    return () => {
      isMounted = false;
    };
  }, [isAuthenticated]);

  const handleLogoutDevice = async (device: UserDevice) => {
    if (!window.confirm(`Bạn có chắc muốn đăng xuất khỏi thiết bị "${device.deviceName}"?`)) {
      return;
    }
    try {
      setRevokingDeviceId(device.id);
      const res = await authService.logoutDevice(device.id);
      toast.success(res.message || 'Đã đăng xuất thiết bị thành công.');
      await fetchDevices();
    } catch (err: unknown) {
      toast.error((err as Error)?.message || 'Đăng xuất thiết bị thất bại.');
    } finally {
      setRevokingDeviceId(null);
    }
  };

  const handleLogoutOthers = async () => {
    if (!window.confirm('Bạn có chắc muốn đăng xuất khỏi tất cả các thiết bị khác? Phiên trên thiết bị này sẽ được giữ nguyên.')) {
      return;
    }
    try {
      setIsRevokingOthers(true);
      const res = await authService.logoutOtherDevices();
      toast.success(res.message || 'Đã đăng xuất tất cả các thiết bị khác thành công.');
      await fetchDevices();
    } catch (err: unknown) {
      toast.error((err as Error)?.message || 'Đăng xuất thiết bị khác thất bại.');
    } finally {
      setIsRevokingOthers(false);
    }
  };

  const handleExportPersonalData = async () => {
    if (isExportingData) return;
    try {
      setIsExportingData(true);
      const payload = await authService.exportMyData();
      const jsonString = JSON.stringify(payload, null, 2);
      const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
      const downloadUrl = URL.createObjectURL(blob);
      const dateSlug = new Date().toISOString().slice(0, 10);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = `tku-du-lieu-ca-nhan-${dateSlug}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
      toast.success('Đã tải xuống bản sao dữ liệu cá nhân của bạn.');
    } catch (err: unknown) {
      toast.error((err as Error)?.message || 'Xuất dữ liệu cá nhân thất bại.');
    } finally {
      setIsExportingData(false);
    }
  };

  const handleClearAllAiHistory = async () => {
    if (isClearingAiHistory) return;
    if (
      !window.confirm(
        'Bạn có chắc muốn xóa toàn bộ lịch sử trò chuyện với Gia sư AI trên tài khoản này? Thao tác này không thể hoàn tác.',
      )
    ) {
      return;
    }
    try {
      setIsClearingAiHistory(true);
      const res = await authService.clearMyAiHistory();
      toast.success(res.message);
    } catch (err: unknown) {
      toast.error((err as Error)?.message || 'Xóa lịch sử Gia sư AI thất bại.');
    } finally {
      setIsClearingAiHistory(false);
    }
  };

  const getDeviceIcon = (deviceName: string) => {
    const lower = deviceName.toLowerCase();
    if (lower.includes('iphone') || lower.includes('android') || lower.includes('phone') || lower.includes('mobile')) {
      return <Smartphone size={22} />;
    }
    if (lower.includes('ipad') || lower.includes('tablet')) {
      return <Tablet size={22} />;
    }
    if (lower.includes('windows') || lower.includes('mac') || lower.includes('linux') || lower.includes('laptop')) {
      return <Laptop size={22} />;
    }
    return <Monitor size={22} />;
  };

  const formatIpLabel = (ipAddress?: string | null) => {
    const trimmed = ipAddress?.trim();
    if (!trimmed) return 'Không xác định';
    if (trimmed === '::1' || trimmed === '127.0.0.1' || trimmed === '::ffff:127.0.0.1') {
      return `Máy cá nhân (${trimmed})`;
    }
    return trimmed;
  };

  const activeDeviceCount = useMemo(
    () => devices.filter((d) => d.isActive).length,
    [devices],
  );

  const formatDeviceTime = (dateStr: string | Date) => {
    try {
      const d = new Date(dateStr);
      return d.toLocaleString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      });
    } catch {
      return 'Không xác định';
    }
  };


  useProfileMountSync(isAuthenticated, updateUser);

  // Password Strength Meter Calculations
  const passwordStrength = useMemo(() => {
    if (!newPassword) {
      return {
        score: 0,
        label: 'Chưa nhập',
        colorClass: '',
        hasLength: false,
        hasUpper: false,
        hasLower: false,
        hasNumber: false,
        hasSpecial: false,
      };
    }

    const hasLength = newPassword.length >= 8;
    const hasUpper = /[A-Z]/.test(newPassword);
    const hasLower = /[a-z]/.test(newPassword);
    const hasNumber = /[0-9]/.test(newPassword);
    const hasSpecial = /[^A-Za-z0-9]/.test(newPassword);

    let score = 0;
    if (newPassword.length >= 6) score += 1;
    if (hasLength) score += 1;
    if (hasUpper && hasLower) score += 1;
    if (hasNumber) score += 1;
    if (hasSpecial) score += 1;

    let label = 'Yếu';
    let colorClass = 'weak';

    if (score >= 4) {
      label = 'Rất mạnh';
      colorClass = 'strong';
    } else if (score >= 3) {
      label = 'Trung bình';
      colorClass = 'medium';
    }

    return {
      score,
      label,
      colorClass,
      hasLength,
      hasUpper: hasUpper && hasLower,
      hasNumber,
      hasSpecial,
    };
  }, [newPassword]);

  // Handle Password Change Submit
  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);

    if (hasPassword && !currentPassword) {
      setPasswordError('Vui lòng nhập mật khẩu hiện tại.');
      return;
    }

    if (!newPassword) {
      setPasswordError('Vui lòng nhập mật khẩu mới.');
      return;
    }

    if (newPassword.length < 6) {
      setPasswordError('Mật khẩu mới phải có tối thiểu 6 ký tự.');
      return;
    }

    if (hasPassword && newPassword === currentPassword) {
      setPasswordError('Mật khẩu mới không được trùng với mật khẩu hiện tại.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError('Mật khẩu xác nhận không trùng khớp.');
      return;
    }

    try {
      setIsChangingPassword(true);
      if (!hasPassword) {
        const res = await authService.setInitialPassword({
          newPassword,
        });
        toast.success(res.message || 'Thiết lập mật khẩu thành công!');
        updateUser({ ...user, hasPassword: true });
      } else {
        const res = await authService.changePassword({
          currentPassword,
          newPassword,
        });
        toast.success(res.message || 'Đổi mật khẩu thành công!');
      }

      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: unknown) {
      const msg =
        (err as Error)?.message ||
        (hasPassword ? 'Đổi mật khẩu thất bại. Vui lòng kiểm tra lại.' : 'Thiết lập mật khẩu thất bại.');
      setPasswordError(msg);
      toast.error(msg);
    } finally {
      setIsChangingPassword(false);
    }
  };

  if (!isAuthenticated || !user) {
    return (
      <ProfileAuthGate
        redirectPath="/profile/security"
        description="Vui lòng đăng nhập vào tài khoản học tập TKU để truy cập và quản lý bảo mật của bạn."
      />
    );
  }

  return (
    <div className="tku-profile-page-wrapper">
      <main className="tku-profile-page-main">
        {/* =================================================================
            1. ACADEMIC HERO BANNER (CHUẨN DESIGN SYSTEM TKU)
            ================================================================= */}
        <section className="tku-profile-hero">
          <div className="tku-container">
            {/* Breadcrumb Trail */}
            <nav className="tku-hero-breadcrumbs" aria-label="Đường dẫn điều hướng">
              <Link to="/" className="tku-hero-breadcrumb-link">
                <Home size={14} />
                <span>Trang chủ</span>
              </Link>
              <ChevronRight size={13} className="tku-hero-breadcrumb-sep" />
              <Link to="/profile" className="tku-hero-breadcrumb-link">
                <span>Hồ sơ cá nhân</span>
              </Link>
              <ChevronRight size={13} className="tku-hero-breadcrumb-sep" />
              <span className="tku-hero-breadcrumb-current">Bảo mật & Thiết bị</span>
            </nav>

            <div className="tku-profile-hero__grid tku-profile-hero__grid--with-stats">
              <div className="tku-profile-hero__main">
                <div className="tku-profile-hero__tag-wrap">
                  <span className="tku-profile-hero__tag">
                    <Sparkles size={14} />
                    <span>An toàn tài khoản học tập TKU</span>
                  </span>
                </div>

                <h1 className="tku-profile-hero__title">
                  {hasPassword ? 'Bảo mật & Thiết bị đăng nhập' : 'Thiết lập mật khẩu & Thiết bị'}
                </h1>

                <p className="tku-profile-hero__desc">
                  {hasPassword
                    ? 'Quản lý mật khẩu tài khoản và kiểm soát tối đa 2 thiết bị học tập đồng thời, giúp bảo vệ tiến độ học và bản quyền bài giảng của bạn.'
                    : 'Tài khoản của bạn đang đăng nhập qua Google. Bạn có thể thiết lập mật khẩu riêng và theo dõi các thiết bị đang sử dụng tài khoản học tập.'}
                </p>
              </div>

              <div className="tku-security-hero-stats">
                <div className="tku-security-hero-stat">
                  <span className="tku-security-hero-stat__label">Mật khẩu tài khoản</span>
                  <strong className="tku-security-hero-stat__value">
                    {hasPassword ? 'Đã thiết lập' : 'Đăng nhập Google'}
                  </strong>
                </div>
                <div className="tku-security-hero-stat">
                  <span className="tku-security-hero-stat__label">Thiết bị hoạt động</span>
                  <strong className="tku-security-hero-stat__value">
                    {isLoadingDevices ? 'Đang tải...' : `${activeDeviceCount} / 2 thiết bị`}
                  </strong>
                </div>
                <div className="tku-security-hero-stat">
                  <span className="tku-security-hero-stat__label">Xác thực lớp 2</span>
                  <strong className="tku-security-hero-stat__value">OTP thiết bị mới</strong>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* =================================================================
            2. MAIN CONTENT (2 CỘT CHUYÊN NGHIỆP)
            ================================================================= */}
        <div className="tku-profile-content-container">
          <div className="tku-profile-grid">
            {/* Cột Trái: Sidebar Nhận diện & Menu */}
            <ProfileSidebar activeTab="security" />

            {/* Cột Phải: Xếp dọc các card Bảo mật & Thiết bị trong đúng cột thứ 2 */}
            <div className="tku-profile-main-column">
              {/* Panel 1: Đổi mật khẩu */}
              <section className="tku-profile-main-panel">
              {/* Panel Header */}
              <div className="tku-profile-panel-header">
                <div className="tku-profile-panel-header__left">
                  <div className="tku-profile-panel-header__icon-box tku-profile-panel-header__icon-box--amber">
                    <Shield size={24} />
                  </div>
                  <div>
                    <h2 className="tku-profile-panel-header__title">{hasPassword ? 'Đổi mật khẩu' : 'Thiết lập mật khẩu tài khoản'}</h2>
                    <p className="tku-profile-panel-header__subtitle">{hasPassword ? 'Bảo vệ an toàn tài khoản học tập với mật khẩu mạnh theo tiêu chuẩn an toàn thông tin.' : 'Sau khi thiết lập mật khẩu, bạn có thể đăng nhập linh hoạt bằng cả tài khoản Google hoặc Email & Mật khẩu.'}</p>
                  </div>
                </div>
              </div>

              {passwordError && (
                <div className="tku-profile-error-banner" role="alert">
                  <AlertCircle size={18} />
                  <span>{passwordError}</span>
                </div>
              )}

              <form onSubmit={handleChangePassword} className="tku-profile-form">
                {/* Section 1 */}
                {hasPassword && (
<div>
                  <div className="tku-profile-section-title">
                    <span>1. Xác thực tài khoản hiện tại</span>
                  </div>

                  <div className="tku-form-group">
                    <label className="tku-form-label" htmlFor="profile-current-pass">
                      <span>Mật khẩu hiện tại</span>
                      <span className="tku-form-required">*</span>
                    </label>
                    <div className="tku-input-wrapper">
                      <Lock size={18} className="tku-input-prefix-icon" />
                      <input
                        id="profile-current-pass"
                        type={showCurrentPassword ? 'text' : 'password'}
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        placeholder="Nhập mật khẩu bạn đang dùng"
                        required
                        className="tku-profile-input"
                      />
                      <button
                        type="button"
                        onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                        className="tku-input-toggle-btn"
                        aria-label={showCurrentPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                      >
                        {showCurrentPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                  </div>
                </div>
)}

                {/* Section 2 */}
                <div>
                  <div className="tku-profile-section-title">
                    <span>{hasPassword ? '2. Thiết lập mật khẩu mới' : 'Thiết lập mật khẩu bảo mật'}</span>
                  </div>

                  <div className="tku-profile-form-grid">
                    {/* New Password */}
                    <div className="tku-form-group tku-form-group--full">
                      <label className="tku-form-label" htmlFor="profile-new-pass">
                        <span>Mật khẩu mới</span>
                        <span className="tku-form-required">*</span>
                      </label>
                      <div className="tku-input-wrapper">
                        <Lock size={18} className="tku-input-prefix-icon" />
                        <input
                          id="profile-new-pass"
                          type={showNewPassword ? 'text' : 'password'}
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="Tối thiểu 6 - 8 ký tự"
                          required
                          className="tku-profile-input"
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPassword(!showNewPassword)}
                          className="tku-input-toggle-btn"
                          aria-label={showNewPassword ? 'Ẩn mật khẩu mới' : 'Hiện mật khẩu mới'}
                        >
                          {showNewPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                        </button>
                      </div>

                      {/* Password Strength Widget */}
                      {newPassword.length > 0 && (
                        <div className="tku-password-strength-widget">
                          <div className="tku-strength-header">
                            <span className="tku-strength-label">Độ mạnh mật khẩu:</span>
                            <span
                              className={`tku-strength-score-text tku-strength-score-text--${passwordStrength.colorClass}`}
                            >
                              {passwordStrength.label}
                            </span>
                          </div>

                          <div className="tku-strength-meter-bar">
                            <div
                              className={`tku-strength-meter-segment ${
                                passwordStrength.score >= 1
                                  ? `is-active-${passwordStrength.colorClass}`
                                  : ''
                              }`}
                            />
                            <div
                              className={`tku-strength-meter-segment ${
                                passwordStrength.score >= 3
                                  ? `is-active-${passwordStrength.colorClass}`
                                  : ''
                              }`}
                            />
                            <div
                              className={`tku-strength-meter-segment ${
                                passwordStrength.score >= 4
                                  ? `is-active-${passwordStrength.colorClass}`
                                  : ''
                              }`}
                            />
                          </div>

                          <div className="tku-strength-checklist">
                            <div
                              className={`tku-checklist-item ${
                                passwordStrength.hasLength ? 'is-met' : ''
                              }`}
                            >
                              {passwordStrength.hasLength ? (
                                <Check size={14} />
                              ) : (
                                <X size={14} />
                              )}
                              <span>Tối thiểu 8 ký tự</span>
                            </div>

                            <div
                              className={`tku-checklist-item ${
                                passwordStrength.hasUpper ? 'is-met' : ''
                              }`}
                            >
                              {passwordStrength.hasUpper ? (
                                <Check size={14} />
                              ) : (
                                <X size={14} />
                              )}
                              <span>Chữ hoa & chữ thường</span>
                            </div>

                            <div
                              className={`tku-checklist-item ${
                                passwordStrength.hasNumber ? 'is-met' : ''
                              }`}
                            >
                              {passwordStrength.hasNumber ? (
                                <Check size={14} />
                              ) : (
                                <X size={14} />
                              )}
                              <span>Có chứa chữ số (0-9)</span>
                            </div>

                            <div
                              className={`tku-checklist-item ${
                                passwordStrength.hasSpecial ? 'is-met' : ''
                              }`}
                            >
                              {passwordStrength.hasSpecial ? (
                                <Check size={14} />
                              ) : (
                                <X size={14} />
                              )}
                              <span>Ký tự đặc biệt (!@#$...)</span>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Confirm New Password */}
                    <div className="tku-form-group tku-form-group--full">
                      <label className="tku-form-label" htmlFor="profile-confirm-pass">
                        <span>Xác nhận mật khẩu mới</span>
                        <span className="tku-form-required">*</span>
                      </label>
                      <div className="tku-input-wrapper">
                        <Lock size={18} className="tku-input-prefix-icon" />
                        <input
                          id="profile-confirm-pass"
                          type={showConfirmPassword ? 'text' : 'password'}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Nhập lại chính xác mật khẩu mới"
                          required
                          className="tku-profile-input"
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                          className="tku-input-toggle-btn"
                          aria-label={showConfirmPassword ? 'Ẩn mật khẩu xác nhận' : 'Hiện mật khẩu xác nhận'}
                        >
                          {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                        </button>
                      </div>
                      {confirmPassword && newPassword !== confirmPassword && (
                        <span style={{ fontSize: '12.5px', color: '#ef4444', marginTop: '4px' }}>
                          Mật khẩu xác nhận chưa khớp với mật khẩu mới.
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="tku-profile-actions-row">
                  <button
                    type="submit"
                    disabled={
                      (hasPassword && !currentPassword) ||
                      !newPassword ||
                      !confirmPassword ||
                      newPassword !== confirmPassword ||
                      isChangingPassword
                    }
                    className="tku-btn-academic-primary"
                  >
                    {isChangingPassword ? (
                      <>
                        <Loader2 size={16} className="tku-spin" />
                        <span>Đang cập nhật...</span>
                      </>
                    ) : (
                      <>
                        <ShieldCheck size={16} />
                        <span>Cập nhật mật khẩu</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </section>

            {/* Panel 2: Quản lý thiết bị đăng nhập */}
            <section className="tku-profile-main-panel">
              <div className="tku-profile-panel-header">
                <div className="tku-profile-panel-header__left">
                  <div className="tku-profile-panel-header__icon-box tku-profile-panel-header__icon-box--emerald">
                    <Monitor size={24} />
                  </div>
                  <div>
                    <h2 className="tku-profile-panel-header__title">Quản lý thiết bị đăng nhập</h2>
                    <p className="tku-profile-panel-header__subtitle">
                      Hệ thống cho phép tối đa <strong>2 thiết bị học cùng lúc</strong> nhằm bảo vệ tài khoản và bản quyền bài giảng.
                    </p>
                  </div>
                </div>

                <div className="tku-devices-header-actions">
                  <div className="tku-device-quota-pill" aria-label="Số thiết bị đang hoạt động">
                    <span className="tku-device-quota-dots" aria-hidden="true">
                      {[0, 1].map((slot) => (
                        <span
                          key={slot}
                          className={`tku-device-quota-dot ${slot < activeDeviceCount ? 'is-used' : ''}`}
                        />
                      ))}
                    </span>
                    <span>{activeDeviceCount}/2 đang dùng</span>
                  </div>

                  {devices.some((d) => !d.isCurrent && d.isActive) && (
                    <button
                      type="button"
                      onClick={handleLogoutOthers}
                      disabled={isRevokingOthers}
                      className="tku-btn-logout-others"
                      title="Đăng xuất khỏi tất cả các thiết bị khác"
                    >
                      {isRevokingOthers ? (
                        <Loader2 size={15} className="tku-spin" />
                      ) : (
                        <LogOut size={15} />
                      )}
                      <span>Đăng xuất thiết bị khác</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Security Policy Notice Box */}
              <div className="tku-profile-notice-box tku-profile-notice-box--security">
                <ShieldCheck size={20} className="tku-profile-notice-icon tku-profile-notice-icon--emerald" />
                <div className="tku-security-notice-content">
                  <strong>Quy chuẩn bảo vệ bản quyền TKU:</strong> Mỗi tài khoản học tập được duy trì tối đa 2 phiên đăng nhập đồng thời (ví dụ: Máy tính & Điện thoại). Khi thiết bị thứ 3 đăng nhập, phiên cũ nhất sẽ tự động được thu hồi an toàn.{' '}
                  <Link to="/privacy" className="tku-security-policy-link">
                    Xem chính sách bảo mật
                  </Link>
                </div>
              </div>

              {/* Devices List */}
              {isLoadingDevices ? (
                <div className="tku-devices-state-box">
                  <Loader2 size={26} className="tku-spin tku-devices-state-spinner" />
                  <span>Đang tải danh sách thiết bị...</span>
                </div>
              ) : devices.length === 0 ? (
                <div className="tku-devices-state-box tku-devices-state-box--muted">
                  <Monitor size={24} />
                  <span>Chưa ghi nhận thiết bị nào đang hoạt động.</span>
                </div>
              ) : (
                <div className="tku-devices-list">
                  {devices.map((device) => (
                    <div
                      key={device.id}
                      className={`tku-device-card ${device.isCurrent ? 'tku-device-card--current' : ''}`}
                    >
                      <div className="tku-device-card__left">
                        <div className="tku-device-card__icon-box">
                          {getDeviceIcon(device.deviceName)}
                        </div>
                        <div className="tku-device-card__info">
                          <div className="tku-device-card__name-row">
                            <span className="tku-device-card__name">{device.deviceName}</span>
                            {device.isCurrent && (
                              <span className="tku-device-badge tku-device-badge--current">
                                <Check size={12} /> Thiết bị hiện tại
                              </span>
                            )}
                            {device.isActive ? (
                              <span className="tku-device-badge tku-device-badge--active">
                                Đang hoạt động
                              </span>
                            ) : (
                              <span className="tku-device-badge tku-device-badge--inactive">
                                Đã ngắt phiên
                              </span>
                            )}
                          </div>
                          <div className="tku-device-card__meta-row">
                            <span className="tku-device-card__meta-item">
                              <Globe size={13} />
                              <span>IP: {formatIpLabel(device.ipAddress)}</span>
                            </span>
                            <span className="tku-device-card__meta-sep" aria-hidden="true">•</span>
                            <span className="tku-device-card__meta-item">
                              Đăng nhập: {formatDeviceTime(device.lastLoginAt)}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="tku-device-card__right">
                        {device.isCurrent ? (
                          <span className="tku-device-current-pill">
                            <span className="tku-pulse-dot" aria-hidden="true" />
                            <span>Đang dùng</span>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleLogoutDevice(device)}
                            disabled={revokingDeviceId === device.id}
                            className="tku-btn-logout-device"
                            title="Ngắt kết nối thiết bị này"
                          >
                            {revokingDeviceId === device.id ? (
                              <Loader2 size={14} className="tku-spin" />
                            ) : (
                              <LogOut size={14} />
                            )}
                            <span>Đăng xuất</span>
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Panel 3: Quyền dữ liệu cá nhân & AI */}
            <section className="tku-profile-main-panel">
              <div className="tku-profile-panel-header">
                <div className="tku-profile-panel-header__left">
                  <div className="tku-profile-panel-header__icon-box">
                    <Database size={24} />
                  </div>
                  <div>
                    <h2 className="tku-profile-panel-header__title">
                      Quyền dữ liệu cá nhân &amp; Dữ liệu AI
                    </h2>
                    <p className="tku-profile-panel-header__subtitle">
                      Chủ động tải bản sao dữ liệu học tập hoặc xóa lịch sử tương tác AI theo Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15 &amp; NĐ 356/2025/NĐ-CP.
                    </p>
                  </div>
                </div>
              </div>

              <div className="tku-privacy-controls-grid">
                <div className="tku-privacy-control-card">
                  <div className="tku-privacy-control-card__body">
                    <h3 className="tku-privacy-control-card__title">
                      Tải xuống bản sao dữ liệu cá nhân (.json)
                    </h3>
                    <p className="tku-privacy-control-card__desc">
                      Xuất hồ sơ tài khoản, tiến độ khóa học, ghi chú cá nhân, bài đánh dấu, kết quả bài thi, chứng chỉ và lịch sử trao đổi của chính bạn.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleExportPersonalData}
                    disabled={isExportingData}
                    className="tku-btn-data-export"
                  >
                    {isExportingData ? (
                      <Loader2 size={15} className="tku-spin" />
                    ) : (
                      <Download size={15} />
                    )}
                    <span>{isExportingData ? 'Đang tạo tệp...' : 'Tải bản sao dữ liệu'}</span>
                  </button>
                </div>

                <div className="tku-privacy-control-card tku-privacy-control-card--danger">
                  <div className="tku-privacy-control-card__body">
                    <h3 className="tku-privacy-control-card__title">
                      Xóa toàn bộ lịch sử Gia sư AI
                    </h3>
                    <p className="tku-privacy-control-card__desc">
                      Xóa sạch các đoạn chat và câu hỏi đã lưu với Gia sư AI khỏi tài khoản của bạn mà không ảnh hưởng đến tiến độ khóa học hay chứng chỉ.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleClearAllAiHistory}
                    disabled={isClearingAiHistory}
                    className="tku-btn-data-delete"
                  >
                    {isClearingAiHistory ? (
                      <Loader2 size={15} className="tku-spin" />
                    ) : (
                      <Trash2 size={15} />
                    )}
                    <span>{isClearingAiHistory ? 'Đang xóa...' : 'Xóa dữ liệu AI'}</span>
                  </button>
                </div>
              </div>

              <div className="tku-profile-notice-box tku-profile-notice-box--compact">
                <Shield size={18} className="tku-profile-notice-icon" />
                <div className="tku-security-notice-content">
                  Để rút lại sự đồng ý xử lý dữ liệu hoặc yêu cầu xóa vĩnh viễn tài khoản, vui lòng xem{' '}
                  <Link to="/privacy" className="tku-security-policy-link">
                    Chính sách bảo mật
                  </Link>{' '}
                  hoặc gửi yêu cầu qua{' '}
                  <Link to="/support" className="tku-security-policy-link">
                    Trung tâm Hỗ trợ
                  </Link>
                  .
                </div>
              </div>
            </section>
            </div>

          </div>
        </div>
      </main>
    </div>
  );
};

export default SecurityPage;

