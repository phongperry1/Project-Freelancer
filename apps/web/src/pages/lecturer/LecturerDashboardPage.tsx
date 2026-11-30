import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  FolderKanban,
  Users,
  TrendingUp,
  ArrowRight,
  BookOpen,
  ClipboardCheck,
  Loader2,
  RotateCw,
  BarChart3,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../../context/useAuth';
import {
  lecturerService,
  type LecturerDashboardData,
} from '../../services/lecturer.service';
import './lecturerDashboard.css';

const DashboardLoading: React.FC = () => (
  <div className="tku-lecturer-empty-state">
    <div className="tku-lecturer-spinner" />
    <span className="tku-lecturer-empty-state__title">
      Đang tải dữ liệu...
    </span>
  </div>
);

export const LecturerDashboardPage: React.FC = () => {
  const { user, token } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState<LecturerDashboardData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isConnecting, setIsConnecting] = useState<boolean>(false);
  const [isRetrying, setIsRetrying] = useState<boolean>(false);

  const fetchData = useCallback(async () => {
    try {
      const res = await lecturerService.getDashboardData();
      setData(res);
      setIsConnecting(false);
      setIsLoading(false);
      return true;
    } catch {
      setIsConnecting(true);
      return false;
    }
  }, []);

  const handleManualRetry = useCallback(async () => {
    if (isRetrying) return;
    setIsRetrying(true);
    setIsLoading(true);
    try {
      await fetchData();
    } finally {
      setIsRetrying(false);
    }
  }, [fetchData, isRetrying]);

  useEffect(() => {
    let isMounted = true;
    let pollTimer: ReturnType<typeof setTimeout> | null = null;

    const run = async () => {
      const success = await fetchData();
      if (!success && isMounted) {
        // Tự động kết nối lại sau 2.0s nếu backend đang khởi động hoặc chưa sẵn sàng
        pollTimer = setTimeout(run, 2000);
      }
    };

    run();

    return () => {
      isMounted = false;
      if (pollTimer) clearTimeout(pollTimer);
    };
  }, [fetchData, token]);

  // Display Name / Greeting
  const teacherFullName = user?.fullName || 'Giảng viên';
  const cleanLecturerName = useMemo(() => {
    // Clean out parentheses such as (K17 DN)
    const cleaned = teacherFullName.replace(/\s*\([^)]*\)/g, '').trim();
    return cleaned || 'Giảng viên';
  }, [teacherFullName]);

  // Greeting based on current hour
  const greetingText = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Chào buổi sáng';
    if (hour < 18) return 'Chào buổi chiều';
    return 'Chào buổi tối';
  }, []);

  const formatUpdatedLabel = useCallback((raw?: string) => {
    const trimmed = (raw || '').trim();
    if (!trimmed) return 'Mới cập nhật';
    return /^cập nhật\b/i.test(trimmed) ? trimmed : `Cập nhật ${trimmed}`;
  }, []);

  const isWaitingData = isLoading || (isConnecting && !data);
  const stats = data?.stats;
  const courses = data?.courses || [];
  const submissions = data?.submissions || [];

  return (
    <div className="tku-lecturer-dashboard">
      {/* Top Banner Greeting */}
      <section className="tku-lecturer-banner">
        <div className="tku-lecturer-banner__left">
          <div className="tku-lecturer-banner__pill">
            <Sparkles size={13} />
            <span>Tổng quan giảng dạy &amp; Lớp học</span>
          </div>
          <h1 className="tku-lecturer-banner__title">
            {greetingText}, giảng viên {cleanLecturerName}!
          </h1>
          <p className="tku-lecturer-banner__desc">
            Đây là tổng quan lớp học và những việc cần bạn xử lý hôm nay.
          </p>
        </div>

        <div className="tku-lecturer-banner__actions">
          <Link to="/lecturer/courses" className="tku-lecturer-banner__btn-ghost">
            <BookOpen size={15} />
            <span>Khóa học của tôi</span>
          </Link>
        </div>
      </section>

      {/* Banner cảnh báo khi máy chủ đang boot */}
      {isConnecting && (
        <div className="tku-lecturer-conn-warning">
          <div className="tku-lecturer-conn-warning__left">
            <Loader2 size={16} className="tku-lecturer-spin-icon" />
            <span>Máy chủ đang khởi động. Hệ thống đang tự động kết nối và tải dữ liệu lên màn hình...</span>
          </div>
          <button
            type="button"
            className="tku-lecturer-retry-btn"
            disabled={isRetrying}
            onClick={handleManualRetry}
          >
            <RotateCw size={13} className={isRetrying ? 'tku-lecturer-spin-icon' : ''} />
            <span>{isRetrying ? 'Đang kết nối...' : 'Thử lại ngay'}</span>
          </button>
        </div>
      )}

      {/* Row 1: 4 Quick Stat Cards */}
      <section className="tku-lecturer-stats-grid">
        {/* Card 1 */}
        <div className="tku-lecturer-stat-card">
          <div className="tku-lecturer-stat-card__top">
            <span className="tku-lecturer-stat-card__title">
              Khóa học được phân công
            </span>
            <div className="tku-lecturer-stat-card__icon-box tku-lecturer-stat-card__icon-box--blue">
              <FolderKanban size={18} />
            </div>
          </div>
          <div className="tku-lecturer-stat-card__value">
            {isWaitingData ? (
              <Loader2 size={20} className="tku-lecturer-spin-icon" />
            ) : stats ? (
              stats.totalCourses
            ) : (
              0
            )}
          </div>
          <div className="tku-lecturer-stat-card__sub">
            {isWaitingData ? (
              'Đang tải số liệu...'
            ) : stats && stats.totalCourses > 0 ? (
              <>
                <span className="tku-lecturer-stat-highlight--blue">
                  {stats.publishedCourses} đang xuất bản
                </span>{' '}
                • {stats.draftCourses} bản nháp
              </>
            ) : (
              'Chưa có khóa học nào'
            )}
          </div>
        </div>

        {/* Card 2 */}
        <div className="tku-lecturer-stat-card">
          <div className="tku-lecturer-stat-card__top">
            <span className="tku-lecturer-stat-card__title">Tổng số học sinh</span>
            <div className="tku-lecturer-stat-card__icon-box tku-lecturer-stat-card__icon-box--cyan">
              <Users size={18} />
            </div>
          </div>
          <div className="tku-lecturer-stat-card__value">
            {isWaitingData ? (
              <Loader2 size={20} className="tku-lecturer-spin-icon" />
            ) : stats ? (
              stats.totalStudents.toLocaleString('vi-VN')
            ) : (
              0
            )}
          </div>
          <div className="tku-lecturer-stat-card__sub">
            {isWaitingData ? (
              'Đang tải số liệu...'
            ) : stats && stats.newStudentsThisMonth > 0 ? (
              <>
                <span className="tku-lecturer-stat-pill--green">
                  +{stats.newStudentsThisMonth} học sinh
                </span>{' '}
                trong tháng này
              </>
            ) : (
              '0 học sinh trong tháng này'
            )}
          </div>
        </div>

        {/* Card 3 */}
        <button
          type="button"
          className="tku-lecturer-stat-card tku-lecturer-stat-card--clickable"
          onClick={() => navigate('/lecturer/results')}
          title="Bấm để xem kết quả và thống kê bài làm"
        >
          <div className="tku-lecturer-stat-card__top">
            <span className="tku-lecturer-stat-card__title">Kết quả &amp; Bài cần chấm</span>
            <div className="tku-lecturer-stat-card__icon-box tku-lecturer-stat-card__icon-box--amber">
              <BarChart3 size={18} />
            </div>
          </div>
          <div className="tku-lecturer-stat-card__value">
            {isWaitingData ? (
              <Loader2 size={20} className="tku-lecturer-spin-icon" />
            ) : stats ? (
              stats.pendingGrading
            ) : (
              0
            )}
          </div>
          <div className="tku-lecturer-stat-card__sub">
            {isWaitingData ? (
              'Đang tải số liệu...'
            ) : stats && stats.pendingGrading > 0 ? (
              `${stats.essayCount} bài tự luận • ${stats.quizCount} bài kiểm tra`
            ) : (
              'Xem kết quả & thống kê'
            )}
          </div>
        </button>

        {/* Card 4 */}
        <div className="tku-lecturer-stat-card">
          <div className="tku-lecturer-stat-card__top">
            <span className="tku-lecturer-stat-card__title">
              Tiến độ học tập trung bình
            </span>
            <div className="tku-lecturer-stat-card__icon-box tku-lecturer-stat-card__icon-box--emerald">
              <TrendingUp size={18} />
            </div>
          </div>
          <div className="tku-lecturer-stat-card__value">
            {isWaitingData ? (
              <Loader2 size={20} className="tku-lecturer-spin-icon" />
            ) : stats ? (
              `${stats.averageProgress}%`
            ) : (
              '0%'
            )}
          </div>
          <div className="tku-lecturer-stat-card__sub">
            {isWaitingData ? (
              'Đang tải số liệu...'
            ) : stats && stats.progressChange !== 0 ? (
              <>
                <span className="tku-lecturer-stat-highlight--green">
                  {stats.progressChange > 0 ? '↑' : '↓'}{' '}
                  {Math.abs(stats.progressChange)}%
                </span>{' '}
                so với tháng trước
              </>
            ) : stats && stats.averageProgress > 0 ? (
              'Tính trung bình trên học viên đã ghi danh'
            ) : (
              'Chưa có dữ liệu tiến độ'
            )}
          </div>
        </div>
      </section>

      {/* Row 2: 2 Bảng công việc cốt lõi của Giảng viên */}
      <section className="tku-lecturer-columns-grid">
        {/* Khối 1: Khóa học của tôi */}
        <div className="tku-lecturer-card">
          <div className="tku-lecturer-card__header">
            <div className="tku-lecturer-card__header-left">
              <div className="tku-lecturer-card__header-icon tku-lecturer-card__header-icon--blue">
                <BookOpen size={17} />
              </div>
              <div className="tku-lecturer-card__header-titles">
                <h2 className="tku-lecturer-card__title">Khóa học của tôi</h2>
                <p className="tku-lecturer-card__subtitle">
                  Theo dõi nhanh nội dung và số lượng học sinh
                </p>
              </div>
            </div>
            {courses.length > 0 && (
              <Link to="/lecturer/courses" className="tku-lecturer-card__link">
                <span>Quản lý</span>
                <ArrowRight size={14} />
              </Link>
            )}
          </div>

          {isWaitingData ? (
            <DashboardLoading />
          ) : courses.length === 0 ? (
            <div className="tku-lecturer-empty-state">
              <div className="tku-lecturer-empty-state__icon">
                <BookOpen size={24} />
              </div>
              <span className="tku-lecturer-empty-state__title">
                Chưa có dữ liệu
              </span>
              <p className="tku-lecturer-empty-state__desc">
                Hiện tại bạn chưa được phân công phụ trách khóa học nào.
              </p>
            </div>
          ) : (
            <div className="tku-lecturer-course-list">
              {courses.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className="tku-lecturer-course-item"
                  onClick={() => navigate(`/lecturer/courses/${c.id}/curriculum`)}
                  title={`Biên soạn giáo trình: ${c.title}`}
                >
                  <div className="tku-lecturer-course-left">
                    <div
                      className={`tku-lecturer-course-symbol tku-lecturer-course-symbol--${c.symbolType || 'blue'}`}
                    >
                      {c.symbol || '∑'}
                    </div>
                    <div className="tku-lecturer-course-info">
                      <span className="tku-lecturer-course-title">{c.title}</span>
                      <span className="tku-lecturer-course-meta">
                        {c.studentCount ?? c.studentsCount ?? 0} học sinh •{' '}
                        {c.chapterCount ?? c.chaptersCount ?? 0} chương •{' '}
                        {formatUpdatedLabel(c.updatedAt)}
                      </span>
                    </div>
                  </div>

                  <div className="tku-lecturer-course-right">
                    <div className="tku-lecturer-course-pct">
                      {c.progressPercent}%
                      <span className="tku-lecturer-course-pct-label">
                        hoàn thành
                      </span>
                    </div>
                    <div className="tku-lecturer-progress-track">
                      <div
                        className="tku-lecturer-progress-fill"
                        style={{ width: `${c.progressPercent}%` }}
                      />
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Khối 2: Bài làm cần chấm */}
        <div className="tku-lecturer-card">
          <div className="tku-lecturer-card__header">
            <div className="tku-lecturer-card__header-left">
              <div className="tku-lecturer-card__header-icon tku-lecturer-card__header-icon--amber">
                <ClipboardCheck size={17} />
              </div>
              <div className="tku-lecturer-card__header-titles">
                <h2 className="tku-lecturer-card__title">Bài làm cần chấm</h2>
                <p className="tku-lecturer-card__subtitle">
                  Ưu tiên xử lý các bài đã nộp gần đây
                </p>
              </div>
            </div>
            <Link to="/lecturer/results" className="tku-lecturer-card__link">
              <span>Xem tất cả</span>
              <ArrowRight size={14} />
            </Link>
          </div>

          {isWaitingData ? (
            <DashboardLoading />
          ) : submissions.length === 0 ? (
            <div className="tku-lecturer-empty-state">
              <div className="tku-lecturer-empty-state__icon">
                <ClipboardCheck size={24} />
              </div>
              <span className="tku-lecturer-empty-state__title">
                Chưa có bài làm chờ chấm
              </span>
              <p className="tku-lecturer-empty-state__desc">
                Tất cả bài nộp gần đây đã được xử lý hoặc chưa có lượt nộp tự luận mới.
              </p>
              <Link to="/lecturer/results" className="tku-lecturer-empty-state__cta">
                <span>Xem kết quả &amp; thống kê</span>
                <ArrowRight size={14} />
              </Link>
            </div>
          ) : (
            <div className="tku-lecturer-table-wrap">
              <table className="tku-lecturer-table">
                <thead>
                  <tr>
                    <th>Học sinh</th>
                    <th>Bài kiểm tra</th>
                    <th>Ngày nộp</th>
                    <th>Trạng thái</th>
                    <th style={{ textAlign: 'right' }}>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {submissions.map((sub) => (
                    <tr key={sub.id}>
                      <td>
                        <div className="tku-lecturer-student-cell">
                          <div className="tku-lecturer-student-avatar">
                            {sub.studentInitials || 'HS'}
                          </div>
                          <div>
                            <div className="tku-lecturer-student-name">
                              {sub.studentName}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div className="tku-lecturer-exam-title" title={sub.examTitle}>
                          {sub.examTitle}
                        </div>
                      </td>
                      <td>
                        <div className="tku-lecturer-exam-time">
                          {sub.submittedAt}
                        </div>
                      </td>
                      <td>
                        <span
                          className={`tku-lecturer-status-pill ${
                            sub.status === 'pending'
                              ? 'tku-lecturer-status-pill--pending'
                              : 'tku-lecturer-status-pill--recheck'
                          }`}
                        >
                          {sub.statusText}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <button
                          type="button"
                          className="tku-lecturer-grade-btn"
                          onClick={() => navigate('/lecturer/results')}
                          title="Xem kết quả & thống kê bài làm chi tiết"
                        >
                          Xem kết quả
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};

export default LecturerDashboardPage;
