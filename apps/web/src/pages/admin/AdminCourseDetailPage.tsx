import {
    AlertCircle,
    AlignLeft,
    ArrowUpRight,
    BookOpen,
    Calendar,
    Clock,
    Eye,
    EyeOff,
    GraduationCap,
    Layers,
    Pencil,
    RotateCw,
    User as UserIcon,
    Users,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
    adminService,
    type AdminCourseDetail,
} from '../../services/admin.service';
import './adminCourseDetail.css';

const COURSE_GRADE_LABELS: Record<string, string> = {
  '10': 'Hóa học Lớp 10',
  '11': 'Hóa học Lớp 11',
  '12': 'Hóa học Lớp 12',
  exam: 'Luyện thi THPT & ĐGNL',
};

const formatDate = (dateString?: string | null): string => {
  if (!dateString) return '—';
  try {
    return new Date(dateString).toLocaleDateString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  } catch {
    return dateString;
  }
};

export const AdminCourseDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();

  const [course, setCourse] = useState<AdminCourseDetail | null>(
    () => (id ? adminService.peekCourseById(id) : null),
  );
  const [isLoading, setIsLoading] = useState<boolean>(
    () => !(id && adminService.peekCourseById(id)),
  );
  const [error, setError] = useState<string | null>(null);

  const syncCourseDetail = useCallback(
    (courseId: string, forceRefresh: boolean, isCancelled?: () => boolean) =>
      adminService
        .getCourseById(courseId, { forceRefresh })
        .then((courseData) => {
          if (isCancelled?.()) return;
          setCourse(courseData);
          setError(null);
        })
        .catch((err: unknown) => {
          if (isCancelled?.()) return;
          setError(
            err instanceof Error
              ? err.message
              : 'Không thể tải thông tin chi tiết khóa học.',
          );
        })
        .finally(() => {
          if (!isCancelled?.()) {
            setIsLoading(false);
          }
        }),
    [],
  );

  const fetchCourseData = useCallback(() => {
    if (!id) return;
    setIsLoading(true);
    setError(null);
    void syncCourseDetail(id, true);
  }, [id, syncCourseDetail]);

  useEffect(() => {
    if (!id) return;
    let isMounted = true;
    void syncCourseDetail(id, false, () => !isMounted);

    return () => {
      isMounted = false;
    };
  }, [id, syncCourseDetail]);

  const trainingStats = useMemo(() => {
    if (!course) return [];
    const isActive = course.status === 'ACTIVE';
    return [
      {
        key: 'enrollments',
        tone: 'blue',
        icon: <Users size={20} />,
        value: (course._count?.enrollments || 0).toLocaleString('vi-VN'),
        caption: 'Học viên tham gia',
      },
      {
        key: 'status',
        tone: isActive ? 'emerald' : 'slate',
        icon: isActive ? <Eye size={20} /> : <EyeOff size={20} />,
        value: isActive ? 'Công khai' : 'Tạm ẩn',
        caption: 'Trạng thái hệ thống',
      },
      {
        key: 'created',
        tone: 'purple',
        icon: <Calendar size={20} />,
        value: formatDate(course.createdAt),
        caption: 'Thời gian khởi tạo',
      },
      {
        key: 'updated',
        tone: 'slate',
        icon: <Clock size={20} />,
        value: formatDate(course.updatedAt),
        caption: 'Lần cập nhật cuối',
      },
    ];
  }, [course]);


  return (
    <div className="tku-detail-page">
      {/* 1. Header & Breadcrumbs & Action Bar */}
      <header className="tku-detail-header">
        <div className="tku-detail-top-nav">
          <div className="tku-detail-breadcrumbs">
            <Link to="/admin">Dashboard</Link>
            <span className="tku-detail-breadcrumbs__sep">/</span>
            <Link to="/admin/courses">Khóa học</Link>
            <span className="tku-detail-breadcrumbs__sep">/</span>
            <span className="tku-detail-breadcrumbs__current">
              {course ? course.title : 'Chi tiết khóa học'}
            </span>
          </div>

          {course && (
            <div className="tku-detail-top-actions">
              <Link
                to={`/admin/content?courseId=${course.id}`}
                className="tku-detail-btn tku-detail-btn--secondary"
              >
                <BookOpen size={14} />
                <span>Xem giáo trình</span>
              </Link>
              <Link
                to={`/admin/courses/${course.id}/edit`}
                className="tku-detail-btn tku-detail-btn--primary"
              >
                <Pencil size={14} />
                <span>Chỉnh sửa khóa học</span>
              </Link>
            </div>
          )}
        </div>
      </header>

      <div className="tku-detail-content">
        {isLoading ? (
          <div className="tku-admin-loading-wrapper">
            <div className="tku-admin-spinner" />
            <span>Đang tải thông tin chi tiết khóa học...</span>
          </div>
        ) : error ? (
          <div className="tku-detail-card">
            <div className="tku-detail-empty-box">
              <div
                className="tku-detail-empty-icon"
                style={{ backgroundColor: '#fef2f2', color: '#ef4444' }}
              >
                <AlertCircle size={28} />
              </div>
              <h3 className="tku-detail-empty-title">Không thể tải khóa học</h3>
              <p className="tku-detail-empty-desc">{error}</p>
              <button
                type="button"
                className="tku-detail-btn tku-detail-btn--secondary"
                onClick={fetchCourseData}
                style={{ marginTop: '12px' }}
              >
                <RotateCw size={14} />
                <span>Thử lại</span>
              </button>
            </div>
          </div>
        ) : course ? (
          <div className="tku-detail-layout">
            {/* Cột Trái: Giới thiệu khóa học & Thống kê đào tạo */}
            <div className="tku-detail-col-main">
              {/* Card 1: Tổng quan & Giới thiệu khóa học */}
              <div className="tku-detail-card">
                <div className="tku-detail-hero-box">
                  <div className="tku-detail-hero-header-row">
                    <div className="tku-detail-hero-tags-left">
                      <span className="tku-detail-academic-pill">
                        <GraduationCap size={14} />
                        <span>Khóa học học thuật</span>
                      </span>

                      {course.grade && (
                        <span className={`tku-detail-grade-pill tku-detail-grade-pill--${course.grade}`}>
                          <Layers size={13} />
                          <span>
                            {COURSE_GRADE_LABELS[course.grade] ?? 'Chuyên đề khác'}
                          </span>
                        </span>
                      )}
                    </div>

                    <span
                      className={`tku-detail-status-pill ${
                        course.status === 'ACTIVE'
                          ? 'tku-detail-status-pill--active'
                          : 'tku-detail-status-pill--hidden'
                      }`}
                    >
                      <span className="tku-detail-status-dot" />
                      <span>
                        {course.status === 'ACTIVE' ? 'Đang hiển thị' : 'Đang tạm ẩn'}
                      </span>
                    </span>
                  </div>

                  <h1 className="tku-detail-course-heading">{course.title}</h1>

                  {/* Khu vực mô tả khóa học */}
                  <div className="tku-detail-description-section">
                    <div className="tku-detail-desc-header">
                      <AlignLeft size={15} className="tku-detail-desc-icon" />
                      <h3 className="tku-detail-desc-title">Mô tả khóa học</h3>
                    </div>
                    <div className="tku-detail-desc-box">
                      {course.description ? (
                        <p className="tku-detail-desc-body">{course.description}</p>
                      ) : (
                        <p className="tku-detail-desc-placeholder">
                          Khóa học này hiện chưa có nội dung mô tả chi tiết.
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Card 2: Thông tin & Thống kê đào tạo */}
              <div className="tku-detail-card">
                <div className="tku-detail-section-head">
                  <div className="tku-detail-section-title-wrap">
                    <h2 className="tku-detail-section-title-main">
                      Thông tin & Thống kê đào tạo
                    </h2>
                    <p className="tku-detail-section-title-sub">
                      Dữ liệu vận hành và học viên của khóa học trên hệ thống
                    </p>
                  </div>
                </div>

                <div className="tku-detail-stats-grid-4">
                  {trainingStats.map((item) => (
                    <div key={item.key} className="tku-detail-stat-card-item">
                      <div className={`tku-detail-stat-icon-wrapper tku-detail-stat-icon--${item.tone}`}>
                        {item.icon}
                      </div>
                      <div className="tku-detail-stat-info-text">
                        <span className="tku-detail-stat-number">{item.value}</span>
                        <span className="tku-detail-stat-caption">{item.caption}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Cột Phải: Ảnh bìa & Giảng viên phụ trách */}
            <div className="tku-detail-col-side">
              {/* Thẻ Ảnh bìa đại diện */}
              <div className="tku-detail-card">
                <div className="tku-detail-section-head">
                  <h3 className="tku-detail-section-title-main" style={{ fontSize: '15px' }}>
                    Ảnh bìa đại diện
                  </h3>
                </div>
                <div className="tku-detail-thumb-container">
                  <div className="tku-detail-thumb-box-rounded">
                    {course.thumbnailUrl || course.thumbnail ? (
                      <img
                        src={course.thumbnailUrl || course.thumbnail || ''}
                        alt={course.title}
                        className="tku-detail-thumb-image"
                      />
                    ) : (
                      <div className="tku-detail-thumb-empty-notice">
                        <BookOpen size={32} />
                        <span>Chưa cập nhật ảnh bìa</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Thẻ Giảng viên phụ trách */}
              <div className="tku-detail-card">
                <div className="tku-detail-section-head">
                  <h3 className="tku-detail-section-title-main" style={{ fontSize: '15px' }}>
                    Giảng viên phụ trách
                  </h3>
                </div>
                <div className="tku-detail-teacher-box">
                  <div className="tku-detail-teacher-profile-row">
                    <div className="tku-detail-teacher-avatar-big">
                      {course.teacher?.fullName
                        ? course.teacher.fullName.slice(0, 1).toUpperCase()
                        : 'G'}
                    </div>
                    <div className="tku-detail-teacher-info-column">
                      <span className="tku-detail-teacher-name-bold">
                        {course.teacher?.fullName || 'Chưa phân công giảng viên'}
                      </span>
                      <span className="tku-detail-teacher-role-tag">Giảng viên</span>
                    </div>
                  </div>

                  {course.teacher?.id && (
                    <Link
                      to={`/admin/users/${course.teacher.id}`}
                      className="tku-detail-teacher-link-btn"
                    >
                      <UserIcon size={14} />
                      <span>Xem hồ sơ giảng viên</span>
                      <ArrowUpRight size={14} style={{ marginLeft: 'auto' }} />
                    </Link>
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
};


export default AdminCourseDetailPage;
