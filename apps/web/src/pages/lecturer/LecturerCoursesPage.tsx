import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BookOpen,
  CheckCircle2,
  Users,
  Layers,
  Search,
  X,
  Filter,
  ArrowUpDown,
  AlertCircle,
  RotateCw,
  Pencil,
} from 'lucide-react';
import {
  lecturerService,
  type LecturerCoursesResponse,
} from '../../services/lecturer.service';
import { CustomSelect, type CustomSelectOption } from '../../components/common/CustomSelect';
import './lecturerCourses.css';

const STATUS_OPTIONS: CustomSelectOption[] = [
  { value: 'ALL', label: 'Tất cả trạng thái' },
  { value: 'ACTIVE', label: 'Đang hoạt động' },
  { value: 'HIDDEN', label: 'Đã ẩn' },
];

const SORT_OPTIONS: CustomSelectOption[] = [
  { value: 'newest', label: 'Mới nhất' },
  { value: 'students', label: 'Nhiều học viên nhất' },
  { value: 'lessons', label: 'Nhiều bài học nhất' },
];

function normalizeVietnameseSearch(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

function getCourseSortTimestamp(createdAt: string, updatedAt: string): number {
  const match = updatedAt.match(/(\d{2})\/(\d{2})\/(\d{4})/);
  if (match) {
    const [, dd, mm, yyyy] = match;
    const parsedDay = new Date(Number(yyyy), Number(mm) - 1, Number(dd)).getTime();
    if (!Number.isNaN(parsedDay)) {
      return parsedDay;
    }
  }
  const createdMs = Date.parse(createdAt);
  return Number.isNaN(createdMs) ? 0 : createdMs;
}

export const LecturerCoursesPage: React.FC = () => {
  const navigate = useNavigate();
  const [data, setData] = useState<LecturerCoursesResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Filters state
  const [searchKeyword, setSearchKeyword] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<'newest' | 'students' | 'lessons'>('newest');

  const fetchCourses = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await lecturerService.getAssignedCourses();
      setData(res);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Không thể tải danh sách khóa học được phân công.',
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;
    lecturerService
      .getAssignedCourses()
      .then((res) => {
        if (!isMounted) return;
        setData(res);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!isMounted) return;
        setError(
          err instanceof Error
            ? err.message
            : 'Không thể tải danh sách khóa học được phân công.',
        );
      })
      .finally(() => {
        if (isMounted) {
          setIsLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  // Filtered & Sorted Courses
  const coursesList = data?.courses;

  const filteredCourses = useMemo(() => {
    if (!coursesList) return [];

    const normalizedQuery = normalizeVietnameseSearch(searchKeyword);

    const filtered = coursesList.filter((course) => {
      if (normalizedQuery) {
        const normalizedTitle = normalizeVietnameseSearch(course.title);
        if (!normalizedTitle.includes(normalizedQuery)) {
          return false;
        }
      }
      if (statusFilter !== 'ALL' && course.status !== statusFilter) {
        return false;
      }
      if (sortBy === 'students' && course.studentCount <= 0) {
        return false;
      }
      if (sortBy === 'lessons' && course.lessonCount <= 0) {
        return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'students') {
        const diff = b.studentCount - a.studentCount;
        if (diff !== 0) return diff;
      } else if (sortBy === 'lessons') {
        const diff = b.lessonCount - a.lessonCount;
        if (diff !== 0) return diff;
      } else {
        const timeDiff =
          getCourseSortTimestamp(b.createdAt, b.updatedAt) -
          getCourseSortTimestamp(a.createdAt, a.updatedAt);
        if (timeDiff !== 0) return timeDiff;
      }

      const fallbackCreated =
        Date.parse(b.createdAt) - Date.parse(a.createdAt);
      if (!Number.isNaN(fallbackCreated) && fallbackCreated !== 0) {
        return fallbackCreated;
      }
      return a.title.localeCompare(b.title, 'vi');
    });
  }, [coursesList, searchKeyword, statusFilter, sortBy]);

  const handleStatusChange = useCallback((val: string) => {
    setStatusFilter(val);
  }, []);

  const handleSortChange = useCallback((val: string) => {
    setSortBy(val as 'newest' | 'students' | 'lessons');
  }, []);


  const stats = data?.stats || {
    totalCourses: 0,
    activeCourses: 0,
    hiddenCourses: 0,
    totalStudents: 0,
    totalLessons: 0,
  };

  const totalAssigned = data?.courses.length || 0;

  return (
    <div className="tku-lecturer-courses-page">
      {/* 1. Academic Banner */}
      <section className="tku-lecturer-courses-banner">
        <div className="tku-lecturer-courses-banner__content">
          <h1 className="tku-lecturer-courses-banner__title">
            Khóa học của tôi
          </h1>
          <p className="tku-lecturer-courses-banner__desc">
            Danh sách các khóa học bạn được phân công phụ trách giảng dạy. Bạn có
            thể quản lý và biên soạn giáo trình, tạo chương, thêm bài học và upload
            video bài giảng.
          </p>
        </div>
      </section>

      {/* 2. Stats Grid */}
      <section className="tku-lecturer-courses-stats-grid">
        <div className="tku-lecturer-courses-stat-card">
          <div className="tku-lecturer-courses-stat-icon tku-lecturer-courses-stat-icon--blue">
            <BookOpen size={22} />
          </div>
          <div className="tku-lecturer-courses-stat-info">
            <span className="tku-lecturer-courses-stat-label">Tổng khóa học</span>
            <span className="tku-lecturer-courses-stat-value">
              {stats.totalCourses}
            </span>
          </div>
        </div>

        <div className="tku-lecturer-courses-stat-card">
          <div className="tku-lecturer-courses-stat-icon tku-lecturer-courses-stat-icon--emerald">
            <CheckCircle2 size={22} />
          </div>
          <div className="tku-lecturer-courses-stat-info">
            <span className="tku-lecturer-courses-stat-label">Đang hoạt động</span>
            <span className="tku-lecturer-courses-stat-value">
              {stats.activeCourses}
            </span>
          </div>
        </div>

        <div className="tku-lecturer-courses-stat-card">
          <div className="tku-lecturer-courses-stat-icon tku-lecturer-courses-stat-icon--purple">
            <Users size={22} />
          </div>
          <div className="tku-lecturer-courses-stat-info">
            <span className="tku-lecturer-courses-stat-label">Tổng học viên</span>
            <span className="tku-lecturer-courses-stat-value">
              {stats.totalStudents.toLocaleString('vi-VN')}
            </span>
          </div>
        </div>

        <div className="tku-lecturer-courses-stat-card">
          <div className="tku-lecturer-courses-stat-icon tku-lecturer-courses-stat-icon--amber">
            <Layers size={22} />
          </div>
          <div className="tku-lecturer-courses-stat-info">
            <span className="tku-lecturer-courses-stat-label">Tổng bài giảng</span>
            <span className="tku-lecturer-courses-stat-value">
              {stats.totalLessons.toLocaleString('vi-VN')}
            </span>
          </div>
        </div>
      </section>

      {/* 3. Filter Bar */}
      <section className="tku-lecturer-courses-filter-bar">
        <div className="tku-lecturer-courses-search-wrap">
          <Search size={16} className="tku-lecturer-courses-search-icon" />
          <input
            type="text"
            className="tku-lecturer-courses-search-input"
            placeholder="Tìm kiếm khóa học theo tên..."
            value={searchKeyword}
            onChange={(e) => setSearchKeyword(e.target.value)}
          />
          {searchKeyword && (
            <button
              type="button"
              className="tku-lecturer-courses-search-clear"
              onClick={() => setSearchKeyword('')}
              title="Xóa tìm kiếm"
            >
              <X size={14} />
            </button>
          )}
        </div>

        <CustomSelect
          value={statusFilter}
          onChange={handleStatusChange}
          options={STATUS_OPTIONS}
          icon={<Filter size={14} />}
          ariaLabel="Lọc theo trạng thái"
          defaultValue="ALL"
          className="tku-lecturer-courses-custom-select"
        />

        <CustomSelect
          value={sortBy}
          onChange={handleSortChange}
          options={SORT_OPTIONS}
          icon={<ArrowUpDown size={14} />}
          ariaLabel="Sắp xếp theo"
          defaultValue="newest"
          className="tku-lecturer-courses-custom-select"
        />
      </section>

      {/* 4. Main Content Area */}
      {isLoading ? (
        <div className="tku-lecturer-courses-empty">
          <div className="tku-lecturer-spinner" />
          <span style={{ color: '#64748b', fontSize: '14px', fontWeight: 600 }}>
            Đang tải danh sách khóa học được phân công...
          </span>
        </div>
      ) : error ? (
        <div className="tku-lecturer-courses-empty">
          <div
            className="tku-lecturer-courses-empty-icon"
            style={{ backgroundColor: '#fef2f2', color: '#ef4444' }}
          >
            <AlertCircle size={32} />
          </div>
          <h3 className="tku-lecturer-courses-empty-title">
            Không thể tải dữ liệu
          </h3>
          <p className="tku-lecturer-courses-empty-desc">{error}</p>
          <button
            type="button"
            className="tku-lecturer-courses-reset-btn"
            onClick={fetchCourses}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}
          >
            <RotateCw size={14} />
            <span>Thử lại</span>
          </button>
        </div>
      ) : totalAssigned === 0 ? (
        /* Empty State chuẩn mực khi chưa có khóa học phân công */
        <div className="tku-lecturer-courses-empty">
          <div className="tku-lecturer-courses-empty-icon">
            <BookOpen size={32} />
          </div>
          <h3 className="tku-lecturer-courses-empty-title">
            Chưa có khóa học nào được phân công
          </h3>
          <p className="tku-lecturer-courses-empty-desc">
            Hiện tại bạn chưa được quản trị viên phân công phụ trách khóa học nào
            trên hệ thống. Khi có phân công khóa học mới, thông tin sẽ xuất hiện
            tại đây.
          </p>
        </div>
      ) : filteredCourses.length === 0 ? (
        /* Empty State khi lọc tìm kiếm không có kết quả */
        <div className="tku-lecturer-courses-empty">
          <div className="tku-lecturer-courses-empty-icon">
            <Search size={30} />
          </div>
          <h3 className="tku-lecturer-courses-empty-title">
            Không tìm thấy khóa học phù hợp
          </h3>
          <p className="tku-lecturer-courses-empty-desc">
            Không có kết quả nào khớp với bộ lọc tìm kiếm hiện tại. Hãy thử thay đổi từ khóa hoặc bộ lọc của bạn.
          </p>
        </div>
      ) : (
        /* Table / List View */
        <div className="tku-lecturer-courses-table-card">
          <div className="tku-lecturer-courses-table-wrap">
            <table className="tku-lecturer-courses-table">
              <thead>
                <tr>
                  <th>Khóa học</th>
                  <th>Trạng thái</th>
                  <th>Học viên</th>
                  <th>Chương</th>
                  <th>Bài giảng</th>
                  <th style={{ textAlign: 'right' }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {filteredCourses.map((c) => {
                  const cleanDesc = c.description
                    ? c.description.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
                    : '';
                  return (
                    <tr key={c.id}>
                      <td>
                        <div className="tku-lecturer-table-course-cell">
                          {c.thumbnailUrl ? (
                            <img
                              src={c.thumbnailUrl}
                              alt={c.title}
                              className="tku-lecturer-table-thumb"
                            />
                          ) : (
                            <div className="tku-lecturer-table-thumb tku-lecturer-table-thumb--placeholder">
                              <BookOpen size={20} />
                            </div>
                          )}
                          <div className="tku-lecturer-table-course-text">
                            <span className="tku-lecturer-table-course-title">
                              {c.title}
                            </span>
                            <span className="tku-lecturer-table-course-sub">
                              {cleanDesc ? `${cleanDesc} • ${c.updatedAt}` : c.updatedAt}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span
                          className={`tku-lecturer-course-status-badge ${
                            c.status === 'ACTIVE' ? 'is-active' : 'is-hidden'
                          }`}
                        >
                          {c.statusText}
                        </span>
                      </td>
                      <td>
                        <strong>{c.studentCount}</strong> học viên
                      </td>
                      <td>{c.chapterCount} chương</td>
                      <td>{c.lessonCount} bài</td>
                      <td style={{ textAlign: 'right' }}>
                        <button
                          type="button"
                          className="tku-lecturer-pencil-action-btn"
                          onClick={() =>
                            navigate(`/lecturer/courses/${c.id}/curriculum`)
                          }
                          title="Biên soạn nội dung & giáo trình"
                          aria-label="Biên soạn nội dung & giáo trình"
                        >
                          <Pencil size={15} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default LecturerCoursesPage;
