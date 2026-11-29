import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  Users,
  GraduationCap,
  Award,
  ArrowUpRight,
  Edit3,
  BookOpen,
  RotateCw,
  AlertCircle,
  X,
  RotateCcw,
  Eye,
  EyeOff,
  KeyRound,
} from 'lucide-react';
import {
  adminService,
  type AdminCourseItem,
  type AdminCoursesResponse,
} from '../../services/admin.service';
import { toast } from '../../context/toastService';
import { CustomSelect, type CustomSelectOption } from '../../components/common/CustomSelect';
import { AdminReasonConfirmModal } from '../../components/admin/AdminReasonConfirmModal';
import './adminCourses.css';

const GRADE_OPTIONS: CustomSelectOption[] = [
  { value: 'ALL', label: 'Tất cả khối lớp' },
  { value: '10', label: 'Hóa học Lớp 10', icon: <GraduationCap size={14} /> },
  { value: '11', label: 'Hóa học Lớp 11', icon: <GraduationCap size={14} /> },
  { value: '12', label: 'Hóa học Lớp 12', icon: <GraduationCap size={14} /> },
  { value: 'exam', label: 'Luyện thi THPT & ĐGNL', icon: <Award size={14} /> },
  { value: 'other', label: 'Chuyên đề khác', icon: <BookOpen size={14} /> },
];

export const AdminCoursesPage: React.FC = () => {
  const [data, setData] = useState<AdminCoursesResponse | null>(
    () => adminService.peekCoursesList(),
  );
  const [isLoading, setIsLoading] = useState<boolean>(
    () => !adminService.peekCoursesList(),
  );
  const [error, setError] = useState<string | null>(null);

  const [searchKeyword, setSearchKeyword] = useState<string>('');
  const [teacherFilter, setTeacherFilter] = useState<string>('ALL');
  const [gradeFilter, setGradeFilter] = useState<string>('ALL');

  const syncCoursesList = useCallback(
    (forceRefresh: boolean, isCancelled?: () => boolean) =>
      adminService
        .getCoursesList({ forceRefresh })
        .then((res) => {
          if (isCancelled?.()) return;
          setData(res);
          setError(null);
        })
        .catch((err: unknown) => {
          if (isCancelled?.()) return;
          setError(
            err instanceof Error
              ? err.message
              : 'Không thể tải danh sách khóa học.',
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
    void syncCoursesList(false, () => !isMounted);
    return () => {
      isMounted = false;
    };
  }, [syncCoursesList]);

  const handleRetry = useCallback(() => {
    setIsLoading(true);
    setError(null);
    void syncCoursesList(true);
  }, [syncCoursesList]);

  const coursesList = data?.courses;
  const filteredCourses = useMemo(() => {
    if (!coursesList) return [];
    const query = searchKeyword.trim().toLowerCase();

    return coursesList.filter((course: AdminCourseItem) => {
      const matchKeyword =
        !query || course.title.toLowerCase().includes(query);

      const matchTeacher =
        teacherFilter === 'ALL' || course.teacherId === teacherFilter;

      const matchGrade =
        gradeFilter === 'ALL' || (course.grade || '10') === gradeFilter;

      return matchKeyword && matchTeacher && matchGrade;
    });
  }, [coursesList, searchKeyword, teacherFilter, gradeFilter]);

  const handleResetFilters = useCallback(() => {
    setSearchKeyword('');
    setTeacherFilter('ALL');
    setGradeFilter('ALL');
  }, []);

  const [togglingCourseId, setTogglingCourseId] = useState<string | null>(null);
  const [hideTargetCourse, setHideTargetCourse] = useState<AdminCourseItem | null>(null);
  const [hideReason, setHideReason] = useState<string>('');

  const executeToggleStatus = useCallback(
    async (course: AdminCourseItem, reason?: string) => {
      const nextStatus: 'ACTIVE' | 'HIDDEN' =
        course.status === 'ACTIVE' ? 'HIDDEN' : 'ACTIVE';
      setTogglingCourseId(course.id);
      try {
        await adminService.updateCourse(course.id, {
          status: nextStatus,
          ...(reason?.trim() ? { reason: reason.trim() } : {}),
        });
        setData((prev) =>
          adminService.applyCourseVisibilityPatch(prev, course.id, nextStatus),
        );
        toast.success(
          nextStatus === 'ACTIVE'
            ? `Đã hiện khóa học "${course.title}".`
            : `Đã ẩn khóa học "${course.title}".`,
        );
        setHideTargetCourse(null);
        setHideReason('');
      } catch (err: unknown) {
        toast.error(
          err instanceof Error
            ? err.message
            : 'Không thể cập nhật trạng thái khóa học.',
        );
      } finally {
        setTogglingCourseId(null);
      }
    },
    [],
  );

  const handleToggleStatus = useCallback(
    (course: AdminCourseItem) => {
      if (course.status === 'ACTIVE') {
        setHideTargetCourse(course);
        setHideReason('');
        return;
      }
      void executeToggleStatus(course);
    },
    [executeToggleStatus],
  );



  const teachers = useMemo(() => data?.teachers ?? [], [data?.teachers]);

  const teacherOptions = useMemo<CustomSelectOption[]>(() => {
    const defaultOption: CustomSelectOption = {
      value: 'ALL',
      label: teachers.length === 0 ? 'Tất cả giảng viên (Chưa có dữ liệu)' : 'Tất cả giảng viên',
    };
    return [
      defaultOption,
      ...teachers.map((t) => ({
        value: t.id,
        label: t.fullName,
        icon: <Users size={14} />,
      })),
    ];
  }, [teachers]);
  const totalInDb = data?.courses?.length ?? 0;

  return (
    <div className="tku-courses-page">
      <header className="tku-admin-header">
        <div className="tku-admin-header__titles">
          <h1 className="tku-admin-header__title">Danh sách khóa học</h1>
          <p className="tku-admin-header__subtitle">
            Xem và lọc toàn bộ khóa học trên hệ thống.
          </p>
        </div>
      </header>

      <div className="tku-courses-content">
        {isLoading ? (
          <div className="tku-admin-loading-wrapper">
            <div className="tku-admin-spinner" />
            <span>Đang tải danh sách khóa học...</span>
          </div>
        ) : error ? (
          <div className="tku-courses-card">
            <div className="tku-courses-empty">
              <div
                className="tku-courses-empty__icon"
                style={{ background: '#fef2f2', color: '#ef4444' }}
              >
                <AlertCircle size={28} />
              </div>
              <h3 className="tku-courses-empty__title">Không thể tải dữ liệu</h3>
              <p className="tku-courses-empty__desc">{error}</p>
              <button
                type="button"
                className="tku-courses-empty__btn"
                onClick={handleRetry}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}
              >
                <RotateCw size={15} />
                <span>Thử lại</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            <section className="tku-courses-banner">
          <div className="tku-courses-banner__content">
            <h2 className="tku-courses-banner__title">
              Danh sách tất cả khóa học
            </h2>
            <p className="tku-courses-banner__desc">
              Theo dõi tên khóa học, giảng viên, số học sinh và bài học.
            </p>
          </div>
          <Link to="/admin/courses/create" className="tku-courses-banner__btn">
            Tạo khóa học
          </Link>
        </section>



        <div className="tku-courses-filter-bar">
          <div className="tku-courses-search-wrap">
            <Search size={16} className="tku-courses-search-icon" />
            <input
              type="text"
              className="tku-courses-search-input"
              placeholder="Tìm theo tên khóa học..."
              value={searchKeyword}
              onChange={(e) => setSearchKeyword(e.target.value)}
            />
            {searchKeyword && (
              <button
                type="button"
                className="tku-courses-search-clear"
                onClick={() => setSearchKeyword('')}
                title="Xóa tìm kiếm"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <CustomSelect
            value={teacherFilter}
            onChange={setTeacherFilter}
            options={teacherOptions}
            icon={<Users size={14} />}
            ariaLabel="Lọc theo giảng viên"
            defaultValue="ALL"
            disabled={teachers.length === 0}
            className="tku-courses-custom-select"
          />

          <CustomSelect
            value={gradeFilter}
            onChange={setGradeFilter}
            options={GRADE_OPTIONS}
            icon={<BookOpen size={14} />}
            ariaLabel="Lọc theo khối lớp"
            defaultValue="ALL"
            className="tku-courses-custom-select"
          />

          {(searchKeyword || teacherFilter !== 'ALL' || gradeFilter !== 'ALL') && (
            <button
              type="button"
              className="tku-courses-filter-reset-btn"
              onClick={handleResetFilters}
              title="Đặt lại bộ lọc"
            >
              <RotateCcw size={13} />
              <span>Đặt lại</span>
            </button>
          )}
        </div>

        <div className="tku-courses-card">

          {totalInDb === 0 ? (
            <div className="tku-courses-empty">
              <div className="tku-courses-empty__icon">
                <BookOpen size={28} />
              </div>
              <h3 className="tku-courses-empty__title">
                Chưa có khóa học nào trên hệ thống
              </h3>
              <p className="tku-courses-empty__desc">
                Cơ sở dữ liệu hiện tại chưa có khóa học nào được khởi tạo. Hãy bấm
                nút bên dưới để tạo khóa học đầu tiên cho nền tảng.
              </p>
              <Link to="/admin/courses/create" className="tku-courses-empty__btn">
                Tạo khóa học mới
              </Link>
            </div>
          ) : filteredCourses.length === 0 ? (
            <div className="tku-courses-empty">
              <div className="tku-courses-empty__icon">
                <Search size={28} />
              </div>
              <h3 className="tku-courses-empty__title">
                Không tìm thấy khóa học phù hợp
              </h3>
              <p className="tku-courses-empty__desc">
                Không có khóa học nào khớp với từ khóa tìm kiếm hoặc các điều kiện
                lọc hiện tại.
              </p>
              <button
                type="button"
                className="tku-courses-empty__btn"
                onClick={handleResetFilters}
              >
                Đặt lại bộ lọc
              </button>
            </div>
          ) : (
            <div className="tku-courses-table-wrap">
              <table className="tku-courses-table">
                <thead>
                  <tr>
                    <th>Khóa học</th>
                    <th>Giảng viên</th>
                    <th>Học sinh</th>
                    <th>Bài học</th>
                    <th style={{ textAlign: 'right' }}>Hành động</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCourses.map((c) => (
                    <tr
                      key={c.id}
                      className={c.status === 'HIDDEN' ? 'tku-courses-row--hidden' : ''}
                    >
                      <td>
                        <div className="tku-course-cell">
                          {c.thumbnailUrl ? (
                            <Link
                              to={`/admin/courses/${c.id}`}
                              className="tku-course-thumb-link"
                              tabIndex={-1}
                              aria-hidden="true"
                            >
                              <img
                                src={c.thumbnailUrl}
                                alt={c.title}
                                className="tku-course-thumb-img"
                                loading="lazy"
                                onError={(e) => {
                                  const parent = (e.currentTarget as HTMLElement).parentElement;
                                  if (parent) {
                                    parent.className = 'tku-course-thumb-placeholder';
                                    parent.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="tku-course-thumb-placeholder-icon"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>';
                                  }
                                }}
                              />
                            </Link>
                          ) : (
                            <div className="tku-course-thumb-placeholder" aria-hidden="true">
                              <BookOpen size={18} className="tku-course-thumb-placeholder-icon" />
                            </div>
                          )}
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', minWidth: 0 }}>
                            <Link
                              to={`/admin/courses/${c.id}`}
                              className="tku-course-item-title-link"
                              title={c.title}
                            >
                              {c.title}
                            </Link>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <span
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  fontSize: '11px',
                                  fontWeight: 600,
                                  color:
                                    c.grade === '10'
                                      ? '#2563eb'
                                      : c.grade === '11'
                                        ? '#0d9488'
                                        : c.grade === '12'
                                          ? '#7c3aed'
                                          : c.grade === 'exam'
                                            ? '#d97706'
                                            : '#64748b',
                                  backgroundColor:
                                    c.grade === '10'
                                      ? '#eff6ff'
                                      : c.grade === '11'
                                        ? '#f0fdfa'
                                        : c.grade === '12'
                                          ? '#f5f3ff'
                                          : c.grade === 'exam'
                                            ? '#fffbeb'
                                            : '#f1f5f9',
                                  padding: '1px 7px',
                                  borderRadius: '4px',
                                  width: 'fit-content',
                                }}
                              >
                                {c.grade === '10'
                                  ? 'Lớp 10'
                                  : c.grade === '11'
                                    ? 'Lớp 11'
                                    : c.grade === '12'
                                      ? 'Lớp 12'
                                      : c.grade === 'exam'
                                        ? 'Luyện thi THPT'
                                        : 'Chuyên đề'}
                              </span>
                              {c.status === 'HIDDEN' && (
                                <span
                                  style={{
                                    fontSize: '10.5px',
                                    color: '#94a3b8',
                                    fontStyle: 'italic',
                                  }}
                                >
                                  (Đang ẩn)
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td>{c.teacherName}</td>
                      <td>{c.studentCount.toLocaleString('vi-VN')}</td>
                      <td>{c.lessonCount.toLocaleString('vi-VN')}</td>

                      <td>
                        <div className="tku-courses-actions">
                          <button
                            type="button"
                            className={`tku-courses-action-btn ${
                              c.status === 'HIDDEN'
                                ? 'tku-courses-action-btn--toggle-hidden'
                                : 'tku-courses-action-btn--toggle-active'
                            }`}
                            title={
                              c.status === 'ACTIVE'
                                ? 'Đang hiện - Bấm để ẩn khóa học'
                                : 'Đang ẩn - Bấm để hiện khóa học'
                            }
                            onClick={() => handleToggleStatus(c)}
                            disabled={togglingCourseId === c.id}
                            aria-label={
                              c.status === 'ACTIVE'
                                ? 'Ẩn khóa học'
                                : 'Hiện khóa học'
                            }
                          >
                            {c.status === 'ACTIVE' ? (
                              <Eye size={15} />
                            ) : (
                              <EyeOff size={15} />
                            )}
                          </button>
                          <Link
                            to={`/admin/courses/${c.id}`}
                            className="tku-courses-action-btn"
                            title="Xem chi tiết"
                          >
                            <ArrowUpRight size={15} />
                          </Link>
                          <Link
                            to={`/admin/activation-keys?courseId=${c.id}`}
                            className="tku-courses-action-btn"
                            title="Quản lý mã Key tham gia"
                            style={{ color: '#2563eb' }}
                          >
                            <KeyRound size={15} />
                          </Link>
                          <Link
                            to={`/admin/courses/${c.id}/edit`}
                            className="tku-courses-action-btn"
                            title="Chỉnh sửa khóa học"
                          >
                            <Edit3 size={15} />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </>
      )}
      </div>

      <AdminReasonConfirmModal
        isOpen={Boolean(hideTargetCourse)}
        title="Xác nhận ẩn khóa học"
        description={
          hideTargetCourse ? (
            <p style={{ margin: 0 }}>
              Khóa học <strong>{hideTargetCourse.title}</strong> sẽ tạm thời ẩn khỏi trang công khai của học sinh.
            </p>
          ) : null
        }
        reasonLabel="Lý do ẩn khóa học (lưu vào Nhật ký hệ thống)"
        reasonPlaceholder="Ví dụ: Đang cập nhật lại chương trình học, tạm ngưng tuyển sinh..."
        reason={hideReason}
        onReasonChange={setHideReason}
        confirmLabel="Xác nhận ẩn"
        confirmIcon={<EyeOff size={14} />}
        isSubmitting={Boolean(togglingCourseId)}
        onCancel={() => setHideTargetCourse(null)}
        onConfirm={() => {
          if (hideTargetCourse) {
            void executeToggleStatus(hideTargetCourse, hideReason);
          }
        }}
      />
    </div>
  );
};

export default AdminCoursesPage;
