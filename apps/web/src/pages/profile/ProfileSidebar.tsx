import React, { useRef, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  BookOpen,
  Calendar,
  Camera,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  GraduationCap,
  Loader2,
  Phone,
  Shield,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from '../../context/useAuth';
import { useToast } from '../../context/useToast';
import { authService } from '../../services/auth.service';
import { getAuthMethodLabel, getUserRoleLabel } from './profile.utils';

const DEFAULT_AVATAR = '/assets/default-avatar.jpg';

interface ProfileSidebarProps {
  activeTab: 'info' | 'security';
}

export const ProfileSidebar: React.FC<ProfileSidebarProps> = ({ activeTab }) => {
  const { user, updateUser } = useAuth();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);

  const roleDisplay = getUserRoleLabel(user?.role);

  const joinedLabel = useMemo(() => {
    if (!user?.createdAt) return null;
    try {
      const date = new Date(user.createdAt);
      if (Number.isNaN(date.getTime())) return null;
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const year = date.getFullYear();
      return `${month}/${year}`;
    } catch {
      return null;
    }
  }, [user]);

  const handleAvatarClick = () => {
    if (fileInputRef.current && !isUploadingAvatar) {
      fileInputRef.current.click();
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    e.target.value = '';

    if (!file.type.startsWith('image/')) {
      toast.error('Vui lòng chọn tệp hình ảnh hợp lệ (JPG, PNG, WebP).');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error('Kích thước ảnh tối đa cho phép là 5MB.');
      return;
    }

    try {
      setIsUploadingAvatar(true);
      const res = await authService.uploadAvatar(file);
      updateUser(res.user);
      toast.success('Cập nhật ảnh đại diện thành công!');
    } catch (err: unknown) {
      const msg = (err as Error)?.message || 'Tải ảnh lên thất bại. Vui lòng thử lại sau.';
      toast.error(msg);
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleAvatarImgError = (e: React.SyntheticEvent<HTMLImageElement, Event>) => {
    const target = e.currentTarget;
    target.onerror = null;
    if (!target.src.endsWith(DEFAULT_AVATAR)) {
      target.src = DEFAULT_AVATAR;
    }
  };

  if (!user) return null;

  return (
    <aside className="tku-profile-sidebar">
      {/* Thẻ định danh người dùng */}
      <div className="tku-profile-identity-card">
        {/* Banner trang trí phía sau avatar */}
        <div className="tku-profile-cover-banner" />

        <div className="tku-profile-identity-body">
          {/* File input ẩn */}
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept="image/png,image/jpeg,image/webp,image/jpg"
            style={{ display: 'none' }}
            aria-label="Tải lên ảnh đại diện"
          />

          {/* Avatar tròn nổi bật */}
          <div className="tku-profile-avatar-outer">
            <button
              type="button"
              className="tku-profile-avatar-btn"
              onClick={handleAvatarClick}
              title="Nhấn để đổi ảnh đại diện"
            >
              <img
                src={user.avatarUrl || DEFAULT_AVATAR}
                alt={user.fullName || 'Ảnh đại diện người dùng'}
                className="tku-profile-avatar-img"
                referrerPolicy="no-referrer"
                onError={handleAvatarImgError}
              />

              {/* Hover Overlay */}
              <div className="tku-profile-avatar-hover">
                <Camera size={22} />
                <span>Đổi ảnh</span>
              </div>
            </button>

            {/* Camera Floating Button */}
            <button
              type="button"
              className="tku-profile-avatar-floating-btn"
              onClick={handleAvatarClick}
              title="Tải ảnh mới"
              aria-label="Tải ảnh mới"
            >
              <Camera size={15} />
            </button>

            {/* Loading Spinner */}
            {isUploadingAvatar && (
              <div className="tku-profile-avatar-loading">
                <Loader2 size={30} className="tku-spin" />
              </div>
            )}
          </div>

          {/* User Name & Email */}
          <div className="tku-profile-user-name-row">
            <h2 className="tku-profile-user-name">{user.fullName}</h2>
            <span title="Tài khoản đã xác thực" style={{ display: 'inline-flex' }}>
              <CheckCircle2 size={18} className="tku-verified-badge" />
            </span>
          </div>
          <p className="tku-profile-user-email">{user.email}</p>

          {/* Badges */}
          <div className="tku-profile-badges-row">
            <span className="tku-badge-pill tku-badge-pill--role">
              <GraduationCap size={13} />
              <span>{roleDisplay}</span>
            </span>
            <span className="tku-badge-pill tku-badge-pill--status">
              <span className="tku-pulse-dot" />
              <span>Đang hoạt động</span>
            </span>
          </div>

          {/* Tóm tắt nhanh tài khoản */}
          <div className="tku-profile-meta-card">
            <div className="tku-profile-meta-row">
              <Phone size={15} className="tku-profile-meta-icon" />
              <span>
                SĐT:{' '}
                <strong>{user.phoneNumber?.trim() || 'Chưa cập nhật'}</strong>
              </span>
            </div>
            <div className="tku-profile-meta-row">
              <ShieldCheck size={15} className="tku-profile-meta-icon" />
              <span>
                Đăng nhập: <strong>{getAuthMethodLabel(user.hasPassword)}</strong>
              </span>
            </div>
            {joinedLabel && (
              <div className="tku-profile-meta-row">
                <Calendar size={15} className="tku-profile-meta-icon" />
                <span>
                  Tham gia: <strong>Tháng {joinedLabel}</strong>
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Menu chuyển trang */}
      <div className="tku-profile-nav-card">
        <div className="tku-profile-nav-group-label">Cài đặt tài khoản</div>
        <Link
          to="/profile"
          className={`tku-profile-nav-item ${activeTab === 'info' ? 'is-active' : ''}`}
        >
          <div className="tku-profile-nav-icon-wrap">
            <UserIcon size={18} />
          </div>
          <span>Thông tin cá nhân</span>
          <ChevronRight size={16} className="tku-profile-nav-chevron" />
        </Link>

        <Link
          to="/profile/security"
          className={`tku-profile-nav-item ${activeTab === 'security' ? 'is-active' : ''}`}
        >
          <div className="tku-profile-nav-icon-wrap">
            <Shield size={18} />
          </div>
          <span>Bảo mật & Thiết bị</span>
          <ChevronRight size={16} className="tku-profile-nav-chevron" />
        </Link>

        {user.role === 'STUDENT' && (
          <>
            <div className="tku-profile-nav-divider" />
            <div className="tku-profile-nav-group-label">Không gian học tập</div>
            <Link to="/my-courses" className="tku-profile-nav-item">
              <div className="tku-profile-nav-icon-wrap">
                <BookOpen size={18} />
              </div>
              <span>Khóa học của tôi</span>
              <ChevronRight size={16} className="tku-profile-nav-chevron" />
            </Link>
            <Link to="/wrong-questions" className="tku-profile-nav-item">
              <div className="tku-profile-nav-icon-wrap">
                <ClipboardList size={18} />
              </div>
              <span>Câu làm sai cần ôn</span>
              <ChevronRight size={16} className="tku-profile-nav-chevron" />
            </Link>
            <Link to="/notifications" className="tku-profile-nav-item">
              <div className="tku-profile-nav-icon-wrap">
                <Bell size={18} />
              </div>
              <span>Thông báo học tập</span>
              <ChevronRight size={16} className="tku-profile-nav-chevron" />
            </Link>
          </>
        )}
      </div>
    </aside>
  );
};

export default ProfileSidebar;

