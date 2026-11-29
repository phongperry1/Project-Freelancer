import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  BookOpen,
  FileText,
  KeyRound,
  GraduationCap,
  UserCheck,
  Inbox,
  AlertCircle,
  RotateCw,
  ArrowUpRight,
  Plus,
} from 'lucide-react';
import { useAuth } from '../../context/useAuth';
import { adminService, type DashboardStats } from '../../services/admin.service';
import './adminDashboard.css';

export const AdminDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(
    () => adminService.peekDashboardStats(),
  );
  const [isLoading, setIsLoading] = useState<boolean>(
    () => !adminService.peekDashboardStats(),
  );
  const [error, setError] = useState<string | null>(null);

  const syncDashboardStats = useCallback(
    (forceRefresh: boolean, isCancelled?: () => boolean) =>
      adminService
        .getDashboardStats({ forceRefresh })
        .then((data) => {
          if (isCancelled?.()) return;
          setStats(data);
          setError(null);
        })
        .catch((err: unknown) => {
          if (isCancelled?.()) return;
          setError(
            err instanceof Error
              ? err.message
              : 'Không thể tải dữ liệu bảng điều khiển.',
          );
        })
        .finally(() => {
          if (!isCancelled?.()) {
            setIsLoading(false);
          }
        }),
    [],
  );

  useEffect(() => {
    let isMounted = true;
    void syncDashboardStats(false, () => !isMounted);
    return () => {
      isMounted = false;
    };
  }, [syncDashboardStats]);

  const handleRetry = useCallback(() => {
    setIsLoading(true);
    setError(null);
    void syncDashboardStats(true);
  }, [syncDashboardStats]);

  const roleBreakdown = useMemo(() => {
    if (!stats || stats.totalUsers <= 0) return [];
    const total = stats.totalUsers;
    const { students, teachers, admins, others } = stats.userRoleDistribution;
    const items = [
      { key: 'students', label: 'Học sinh', count: students, color: '#1d68f2' },
      { key: 'teachers', label: 'Giảng viên', count: teachers, color: '#6366f1' },
      { key: 'admins', label: 'Admin', count: admins, color: '#0ea5e9' },
    ];
    if (others > 0) {
      items.push({ key: 'others', label: 'Khác', count: others, color: '#94a3b8' });
    }
    return items.map((item) => ({
      ...item,
      percentage: Math.round((item.count / total) * 100),
    }));
  }, [stats]);

  const donutData = useMemo(() => {
    if (!stats || stats.totalUsers <= 0) return null;
    const total = stats.totalUsers;
    const circumference = 2 * Math.PI * 40;
    let offset = 0;

    return roleBreakdown.map((item) => {
      const dash = (item.count / total) * circumference;
      const segment = {
        ...item,
        dash,
        offset,
        circumference,
      };
      offset -= dash;
      return segment;
    });
  }, [stats, roleBreakdown]);

  const monthlyChartSummary = useMemo(() => {
    const months = stats?.userActivityByMonth ?? [];
    const maxVal = months.reduce(
      (max, item) => Math.max(max, item.totalCount, item.studentCount),
      0,
    );
    const rawMax = Math.max(maxVal, 4);
    const scaleMax = rawMax % 2 === 0 ? rawMax : rawMax + 1;
    const totalNew = months.reduce((sum, item) => sum + item.totalCount, 0);
    const studentNew = months.reduce((sum, item) => sum + item.studentCount, 0);
    const peakItem = months.reduce<(typeof months)[number] | null>(
      (best, item) => (!best || item.totalCount > best.totalCount ? item : best),
      null,
    );

    return {
      yTicks: [scaleMax, scaleMax / 2, 0],
      totalNew,
      studentNew,
      peakLabel:
        peakItem && peakItem.totalCount > 0 ? peakItem.month : 'Chưa có',
      items: months.map((item) => ({
        month: item.month,
        bars: [
          {
            key: 'total',
            title: `${item.month} — Tổng tài khoản mới: ${item.totalCount}`,
            count: item.totalCount,
            heightPct:
              item.totalCount > 0
                ? Math.max((item.totalCount / scaleMax) * 100, 10)
                : 0,
            barClass: 'tku-dashboard-bar--total',
            valClass: '',
          },
          {
            key: 'student',
            title: `${item.month} — Học viên mới: ${item.studentCount}`,
            count: item.studentCount,
            heightPct:
              item.studentCount > 0
                ? Math.max((item.studentCount / scaleMax) * 100, 10)
                : 0,
            barClass: 'tku-dashboard-bar--student',
            valClass: 'tku-dashboard-bar-col__val--student',
          },
        ],
      })),
    };
  }, [stats?.userActivityByMonth]);

  const kpiCards = useMemo(() => {
    if (!stats) return [];
    const studentSharePct =
      stats.totalUsers > 0
        ? Math.round((stats.userRoleDistribution.students / stats.totalUsers) * 100)
        : 0;

    return [
      {
        key: 'courses',
        to: '/admin/courses',
        label: 'Khóa học hoạt động',
        value: stats.activeCourses.toLocaleString('vi-VN'),
        meta: 'Đang mở giảng dạy',
        linkText: 'Quản lý',
        tone: 'blue',
        icon: <BookOpen size={20} />,
      },
      {
        key: 'lessons',
        to: '/admin/content',
        label: 'Tổng bài học',
        value: stats.totalLessons.toLocaleString('vi-VN'),
        meta: 'Học liệu & bài giảng',
        linkText: 'Giáo trình',
        tone: 'emerald',
        icon: <FileText size={20} />,
      },
      {
        key: 'students',
        to: '/admin/users',
        label: 'Học viên hệ thống',
        value: stats.userRoleDistribution.students.toLocaleString('vi-VN'),
        meta: `Chiếm ${studentSharePct}% tài khoản`,
        linkText: 'Học viên',
        tone: 'amber',
        icon: <GraduationCap size={20} />,
      },
      {
        key: 'active-users',
        to: '/admin/users',
        label: 'Tài khoản hoạt động',
        value: stats.activeUsers.toLocaleString('vi-VN'),
        meta: `Trên tổng ${stats.totalUsers.toLocaleString('vi-VN')} tài khoản`,
        linkText: 'Chi tiết',
        tone: 'purple',
        icon: <UserCheck size={20} />,
      },
    ];
  }, [stats]);

  return (
    <>
      <header className="tku-admin-header">
        <div className="tku-admin-header__titles">
          <h1 className="tku-admin-header__title">Dashboard</h1>
          <p className="tku-admin-header__subtitle">
            Tổng quan hoạt động và vận hành của nền tảng học tập
          </p>
        </div>
      </header>

      <div className="tku-admin-content">
        {isLoading ? (
          <div className="tku-admin-loading-wrapper">
            <div className="tku-admin-spinner" />
            <span>Đang tải số liệu hệ thống...</span>
          </div>
        ) : error ? (
          <div className="tku-admin-card">
            <div className="tku-admin-empty-state">
              <div className="tku-admin-empty-state__icon">
                <AlertCircle size={24} color="#ef4444" />
              </div>
              <span className="tku-admin-empty-state__text">{error}</span>
              <button
                type="button"
                className="tku-admin-select"
                onClick={handleRetry}
                style={{ marginTop: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}
              >
                <RotateCw size={14} />
                <span>Thử lại</span>
              </button>
            </div>
          </div>
        ) : stats ? (
          <>
            <section className="tku-admin-banner">
              <div className="tku-admin-banner__content">
                <h2 className="tku-admin-banner__title">
                  Chào mừng trở lại, {user?.fullName || 'Admin'}
                </h2>
                <p className="tku-admin-banner__desc">
                  Theo dõi nhanh người dùng, giáo trình, khóa học đang mở và các hoạt động mới nhất trên hệ thống đào tạo.
                </p>
              </div>
              <div className="tku-admin-banner__actions">
                <Link to="/admin/courses/create" className="tku-admin-banner__action-btn tku-admin-banner__action-btn--primary">
                  <Plus size={15} />
                  <span>Tạo khóa học</span>
                </Link>
                <Link to="/admin/activation-keys" className="tku-admin-banner__action-btn">
                  <KeyRound size={15} />
                  <span>Quản lý mã key</span>
                </Link>
              </div>
            </section>

            {/* Hàng 1: 4 KPI Cards ngang tinh gọn cho nền tảng học tập */}
            <section className="tku-dashboard-kpi-grid" aria-label="Chỉ số tổng quan hệ thống">
              {kpiCards.map((card) => (
                <Link key={card.key} to={card.to} className="tku-dashboard-kpi-card">
                  <div className="tku-dashboard-kpi-card__top">
                    <span className="tku-dashboard-kpi-card__label">{card.label}</span>
                    <span
                      className={`tku-admin-stat-card__icon tku-dashboard-kpi-card__icon tku-admin-stat-card__icon--${card.tone}`}
                    >
                      {card.icon}
                    </span>
                  </div>
                  <div className="tku-dashboard-kpi-card__value">{card.value}</div>
                  <div className="tku-dashboard-kpi-card__footer">
                    <span className="tku-dashboard-kpi-card__meta">{card.meta}</span>
                    <span className="tku-dashboard-kpi-card__link">
                      <span>{card.linkText}</span>
                      <ArrowUpRight size={14} />
                    </span>
                  </div>
                </Link>
              ))}
            </section>

            {/* Hàng 2: Biểu đồ tăng trưởng 6 tháng + Phân bổ người dùng theo vai trò */}
            <div className="tku-admin-charts-grid">
              <div className="tku-admin-card">
                <div className="tku-admin-card__header tku-dashboard-card-header-wrap">
                  <div className="tku-admin-card__title-group">
                    <h3 className="tku-admin-card__title">Tài khoản mới 6 tháng gần nhất</h3>
                    <span className="tku-admin-card__subtitle">
                      So sánh tổng lượt tạo tài khoản và học viên mới theo tháng
                    </span>
                  </div>
                  <div className="tku-dashboard-chart-legend">
                    <span className="tku-dashboard-chart-legend__item">
                      <span className="tku-dashboard-chart-legend__dot" style={{ backgroundColor: '#60a5fa' }} />
                      <span>Tổng tài khoản</span>
                    </span>
                    <span className="tku-dashboard-chart-legend__item">
                      <span className="tku-dashboard-chart-legend__dot" style={{ backgroundColor: '#1d68f2' }} />
                      <span>Học viên</span>
                    </span>
                  </div>
                </div>

                {monthlyChartSummary.items.length === 0 ? (
                  <div className="tku-admin-empty-state">
                    <div className="tku-admin-empty-state__icon">
                      <Users size={24} />
                    </div>
                    <span className="tku-admin-empty-state__text">Chưa có dữ liệu thống kê theo tháng</span>
                  </div>
                ) : (
                  <div className="tku-dashboard-bar-chart" role="img" aria-label="Biểu đồ tài khoản mới 6 tháng gần nhất">
                    <div className="tku-dashboard-chart-summary">
                      <div className="tku-dashboard-chart-summary__item">
                        <span className="tku-dashboard-chart-summary__label">Tổng 6 tháng</span>
                        <span className="tku-dashboard-chart-summary__val">
                          {monthlyChartSummary.totalNew.toLocaleString('vi-VN')} tài khoản
                        </span>
                      </div>
                      <div className="tku-dashboard-chart-summary__item">
                        <span className="tku-dashboard-chart-summary__label">Học viên mới</span>
                        <span className="tku-dashboard-chart-summary__val tku-dashboard-chart-summary__val--primary">
                          {monthlyChartSummary.studentNew.toLocaleString('vi-VN')} học viên
                        </span>
                      </div>
                      <div className="tku-dashboard-chart-summary__item">
                        <span className="tku-dashboard-chart-summary__label">Tháng cao điểm</span>
                        <span className="tku-dashboard-chart-summary__val">
                          {monthlyChartSummary.peakLabel}
                        </span>
                      </div>
                    </div>

                    <div className="tku-dashboard-bar-chart__frame">
                      <div className="tku-dashboard-bar-chart__yaxis" aria-hidden="true">
                        {monthlyChartSummary.yTicks.map((tick) => (
                          <span key={tick}>{tick}</span>
                        ))}
                      </div>

                      <div className="tku-dashboard-bar-chart__main">
                        <div className="tku-dashboard-bar-chart__plot">
                          <div className="tku-dashboard-bar-chart__gridlines" aria-hidden="true">
                            <span />
                            <span />
                            <span />
                          </div>
                          <div className="tku-dashboard-bar-chart__columns">
                            {monthlyChartSummary.items.map((item) => (
                              <div key={item.month} className="tku-dashboard-bar-col">
                                <div className="tku-dashboard-bar-col__pair">
                                  {item.bars.map((bar) => (
                                    <div
                                      key={bar.key}
                                      className="tku-dashboard-bar-col__bar-wrap"
                                      title={bar.title}
                                    >
                                      {bar.count > 0 && (
                                        <span className={`tku-dashboard-bar-col__val ${bar.valClass}`}>
                                          {bar.count}
                                        </span>
                                      )}
                                      <div
                                        className={`tku-dashboard-bar ${
                                          bar.count > 0 ? bar.barClass : 'tku-dashboard-bar--empty'
                                        }`}
                                        style={bar.count > 0 ? { height: `${bar.heightPct}%` } : undefined}
                                      />
                                    </div>
                                  ))}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="tku-dashboard-bar-chart__xaxis">
                          {monthlyChartSummary.items.map((item) => (
                            <span key={item.month} className="tku-dashboard-bar-col__month">
                              {item.month}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="tku-admin-card">
                <div className="tku-admin-card__header">
                  <div className="tku-admin-card__title-group">
                    <h3 className="tku-admin-card__title">Phân bổ người dùng</h3>
                    <span className="tku-admin-card__subtitle">
                      Theo vai trò trên hệ thống
                    </span>
                  </div>
                  <span className="tku-dashboard-pill-count">
                    {stats.totalUsers.toLocaleString('vi-VN')} tài khoản
                  </span>
                </div>

                {stats.totalUsers === 0 ? (
                  <div className="tku-admin-empty-state">
                    <div className="tku-admin-empty-state__icon">
                      <Users size={24} />
                    </div>
                    <span className="tku-admin-empty-state__text">
                      Chưa có dữ liệu người dùng
                    </span>
                    <span className="tku-admin-empty-state__sub">
                      Hệ thống hiện chưa có tài khoản nào
                    </span>
                  </div>
                ) : (
                  <div className="tku-admin-donut-wrapper">
                    <div className="tku-admin-donut-container">
                      <svg className="tku-admin-donut-svg" viewBox="0 0 100 100">
                        <circle
                          cx="50"
                          cy="50"
                          r="40"
                          fill="transparent"
                          stroke="#f1f5f9"
                          strokeWidth="13"
                        />
                        {donutData?.map((seg) => (
                          <circle
                            key={seg.key}
                            cx="50"
                            cy="50"
                            r="40"
                            fill="transparent"
                            stroke={seg.color}
                            strokeWidth="13"
                            strokeDasharray={`${seg.dash} ${seg.circumference - seg.dash}`}
                            strokeDashoffset={seg.offset}
                          />
                        ))}
                      </svg>
                      <div className="tku-admin-donut-center">
                        <span className="tku-admin-donut-number">
                          {stats.totalUsers.toLocaleString('vi-VN')}
                        </span>
                        <span className="tku-admin-donut-sub">Tài khoản</span>
                      </div>
                    </div>

                    <div className="tku-dashboard-role-list">
                      {roleBreakdown.map((role) => (
                        <div key={role.key} className="tku-dashboard-role-row">
                          <div className="tku-dashboard-role-row__head">
                            <div className="tku-admin-legend-label">
                              <span
                                className="tku-admin-legend-dot"
                                style={{ backgroundColor: role.color }}
                              />
                              <span>{role.label}</span>
                            </div>
                            <div className="tku-dashboard-role-row__metrics">
                              <span className="tku-admin-legend-value">
                                {role.count.toLocaleString('vi-VN')}
                              </span>
                              <span className="tku-dashboard-role-row__pct">
                                {role.percentage}%
                              </span>
                            </div>
                          </div>
                          <div className="tku-dashboard-role-row__track">
                            <div
                              className="tku-dashboard-role-row__fill"
                              style={{
                                width: `${role.percentage}%`,
                                backgroundColor: role.color,
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Hàng 3: Khóa học mới cập nhật + Hoạt động gần đây */}
            <div className="tku-admin-bottom-grid">
              <div className="tku-admin-card">
                <div className="tku-admin-card__header">
                  <div className="tku-admin-card__title-group">
                    <h3 className="tku-admin-card__title">Khóa học mới nhất</h3>
                    <span className="tku-admin-card__subtitle">
                      Giảng viên phụ trách và sĩ số học viên
                    </span>
                  </div>
                  <Link to="/admin/courses" className="tku-dashboard-header-link">
                    <span>Xem tất cả</span>
                    <ArrowUpRight size={14} />
                  </Link>
                </div>

                {stats.recentCourses.length === 0 ? (
                  <div className="tku-admin-empty-state">
                    <div className="tku-admin-empty-state__icon">
                      <BookOpen size={24} />
                    </div>
                    <span className="tku-admin-empty-state__text">
                      Chưa có khóa học nào
                    </span>
                    <span className="tku-admin-empty-state__sub">
                      Các khóa học mới tạo sẽ hiển thị tại đây
                    </span>
                  </div>
                ) : (
                  <div className="tku-dashboard-course-list">
                    {stats.recentCourses.map((course) => (
                      <Link
                        key={course.id}
                        to={`/admin/courses/${course.id}`}
                        className="tku-dashboard-course-item"
                      >
                        <div className="tku-dashboard-course-item__main">
                          <div className="tku-dashboard-course-item__icon">
                            <BookOpen size={16} />
                          </div>
                          <div className="tku-dashboard-course-item__meta">
                            <span className="tku-dashboard-course-item__title">
                              {course.title}
                            </span>
                            <span className="tku-dashboard-course-item__sub">
                              GV: {course.teacherName} • {course.subTitle}
                            </span>
                          </div>
                        </div>
                        <div className="tku-dashboard-course-item__right">
                          <span className="tku-dashboard-course-item__students">
                            {course.studentCount.toLocaleString('vi-VN')} học viên
                          </span>
                          <span
                            className={`tku-dashboard-course-status ${
                              course.status === 'ACTIVE'
                                ? 'tku-dashboard-course-status--active'
                                : 'tku-dashboard-course-status--draft'
                            }`}
                          >
                            {course.statusText}
                          </span>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              <div className="tku-admin-card">
                <div className="tku-admin-card__header">
                  <div className="tku-admin-card__title-group">
                    <h3 className="tku-admin-card__title">Hoạt động gần đây</h3>
                    <span className="tku-admin-card__subtitle">
                      Các thao tác mới nhất trên hệ thống
                    </span>
                  </div>
                </div>

                {stats.recentActivities.length === 0 ? (
                  <div className="tku-admin-empty-state">
                    <div className="tku-admin-empty-state__icon">
                      <Inbox size={24} />
                    </div>
                    <span className="tku-admin-empty-state__text">
                      Chưa có hoạt động gần đây
                    </span>
                    <span className="tku-admin-empty-state__sub">
                      Các thao tác người dùng và hệ thống sẽ xuất hiện tại đây
                    </span>
                  </div>
                ) : (
                  <div className="tku-admin-activity-list">
                    {stats.recentActivities.map((act) => (
                      <div key={act.id} className="tku-admin-activity-item">
                        <div className="tku-admin-activity-left">
                          <div
                            className={`tku-admin-activity-icon ${
                              act.type === 'COURSE'
                                ? 'tku-admin-activity-icon--course'
                                : act.type === 'CONTENT'
                                  ? 'tku-admin-activity-icon--content'
                                  : act.type === 'KEY'
                                    ? 'tku-admin-activity-icon--key'
                                    : ''
                            }`}
                          >
                            {act.type === 'COURSE' ? (
                              <BookOpen size={16} />
                            ) : act.type === 'CONTENT' ? (
                              <FileText size={16} />
                            ) : act.type === 'KEY' ? (
                              <KeyRound size={16} />
                            ) : (
                              <Users size={16} />
                            )}
                          </div>
                          <div className="tku-admin-activity-meta">
                            <span className="tku-admin-activity-title">
                              {act.title}
                            </span>
                            <span className="tku-admin-activity-desc">
                              {act.description}
                            </span>
                          </div>
                        </div>
                        <span className="tku-admin-activity-time">
                          {act.timeAgo}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </>
        ) : null}
      </div>
    </>
  );
};

export default AdminDashboardPage;
