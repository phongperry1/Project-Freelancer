import React, { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  FlaskConical,
  GraduationCap,
  Layers,
  RefreshCw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { Badge } from '../../../components/common/Badge';
import { EmptyState } from '../../../components/common/EmptyState';
import { courseService, type PublicCourseItem } from '../../../services/course.service';
import { AcademicCourseCard } from '../../course/components/AcademicCourseCard';
import { useAuth } from '../../../context/useAuth';
import {
  isStudentCourseEnrolled,
  normalizeCourseGrade,
  type NormalizedCourseGrade,
} from '../../../utils/courseDisplay';

type CategoryFilterKey = 'all' | NormalizedCourseGrade;

interface LandingCourseCategory {
  key: NormalizedCourseGrade;
  tabLabel: string;
  badgeLabel: string;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ size?: number }>;
}

const LANDING_COURSE_CATEGORIES: readonly LandingCourseCategory[] = [
  {
    key: '10',
    tabLabel: 'Hóa học Lớp 10',
    badgeLabel: 'Khối 10',
    title: 'Hóa học Lớp 10 — Nền tảng',
    subtitle:
      'Xây dựng gốc rễ Cấu tạo nguyên tử, Bảng tuần hoàn, Liên kết hóa học và Phản ứng oxi hóa - khử.',
    icon: BookOpen,
  },
  {
    key: '11',
    tabLabel: 'Hóa học Lớp 11',
    badgeLabel: 'Khối 11',
    title: 'Hóa học Lớp 11 — Trọng tâm',
    subtitle:
      'Nắm chắc Cân bằng hóa học, Nitơ - Lưu huỳnh và bước đệm Hóa học Hữu cơ chuyên sâu.',
    icon: FlaskConical,
  },
  {
    key: '12',
    tabLabel: 'Hóa học Lớp 12',
    badgeLabel: 'Khối 12',
    title: 'Hóa học Lớp 12 — Trọng tâm THPT',
    subtitle:
      'Hệ thống kiến thức Este - Lipit, Cacbohiđrat, Hợp chất chứa Nitơ, Polime và Đại cương Kim loại.',
    icon: GraduationCap,
  },
  {
    key: 'exam',
    tabLabel: 'Luyện thi THPT & ĐGNL',
    badgeLabel: 'Luyện thi 9+',
    title: 'Luyện thi THPT Quốc gia & Đánh giá năng lực',
    subtitle:
      'Tổng ôn lý thuyết chuẩn BGD, xử lý câu hỏi bẫy và bứt phá nhóm câu hỏi phân hóa 8,5 - 10 điểm.',
    icon: Sparkles,
  },
  {
    key: 'other',
    tabLabel: 'Chuyên đề bổ trợ',
    badgeLabel: 'Chuyên đề',
    title: 'Chuyên đề Kỹ năng & Phương pháp Giải nhanh',
    subtitle:
      'Thực hành thí nghiệm, tư duy đồ thị và các kỹ thuật Bảo toàn - Quy đổi giải nhanh trắc nghiệm.',
    icon: Layers,
  },
];

// Subcomponent: Skeleton Loading
const CourseSkeleton: React.FC = memo(() => {
  return (
    <div className="tku-course-skeleton" aria-hidden="true">
      <div className="tku-skeleton-thumb" />
      <div className="tku-skeleton-body">
        <div className="tku-skeleton-line tku-skeleton-line--half" />
        <div className="tku-skeleton-line tku-skeleton-line--title" />
        <div className="tku-skeleton-line tku-skeleton-line--desc" />
        <div className="tku-skeleton-footer">
          <div className="tku-skeleton-line" style={{ width: '80px' }} />
          <div
            className="tku-skeleton-line"
            style={{ width: '100px', height: '32px', borderRadius: '999px' }}
          />
        </div>
      </div>
    </div>
  );
});

CourseSkeleton.displayName = 'CourseSkeleton';

export const CoursesSection: React.FC = () => {
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuth();
  const [courses, setCourses] = useState<PublicCourseItem[]>(
    () => courseService.peekPublicCourses()?.courses || [],
  );
  const [isLoading, setIsLoading] = useState<boolean>(
    () => !courseService.peekPublicCourses(),
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [refreshTrigger, setRefreshTrigger] = useState<number>(0);
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilterKey>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const handleRetry = useCallback(() => {
    setIsLoading(true);
    setErrorMessage(null);
    setRefreshTrigger((prev) => prev + 1);
  }, []);

  const handleClearSearch = useCallback(() => {
    setSearchQuery('');
  }, []);

  useEffect(() => {
    let isMounted = true;

    courseService
      .getPublicCourses(undefined, { forceRefresh: refreshTrigger > 0 || isAuthenticated })
      .then((res) => {
        if (isMounted) {
          setCourses(res.courses || []);
        }
      })
      .catch((err: unknown) => {
        if (isMounted) {
          console.error('Lỗi tải danh sách khóa học:', err);
          setErrorMessage(
            err instanceof Error
              ? err.message
              : 'Không thể kết nối đến máy chủ để lấy dữ liệu khóa học. Vui lòng thử lại sau.',
          );
        }
      })
      .finally(() => {
        if (isMounted) {
          setIsLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [refreshTrigger, isAuthenticated, user?.id]);

  const checkCourseJoined = useCallback(
    (course: PublicCourseItem): boolean => {
      if (!isAuthenticated || !user) return false;
      if (user.role === 'TEACHER' && course.teacher?.id === user.id) {
        return true;
      }
      return isStudentCourseEnrolled({
        courseId: course.id,
        isEnrolled: course.isEnrolled,
        isAuthenticated,
        user,
      });
    },
    [isAuthenticated, user],
  );

  // Hiển thị toàn bộ các khóa học học sinh chưa tham gia trên Landing Page
  const availableCourses = useMemo(() => {
    return courses.filter((course) => !checkCourseJoined(course));
  }, [courses, checkCourseJoined]);

  const joinedCount = courses.length - availableCourses.length;

  // Tổng hợp đếm, phân nhóm và danh sách danh mục hiển thị chỉ trong 1 vòng lặp
  const catalogMeta = useMemo(() => {
    const counts: Record<NormalizedCourseGrade, number> = {
      '10': 0,
      '11': 0,
      '12': 0,
      exam: 0,
      other: 0,
    };
    const groupsByGrade: Record<NormalizedCourseGrade, PublicCourseItem[]> = {
      '10': [],
      '11': [],
      '12': [],
      exam: [],
      other: [],
    };

    for (const course of availableCourses) {
      const normalized = normalizeCourseGrade(course.grade);
      counts[normalized] += 1;
      groupsByGrade[normalized].push(course);
    }

    const visibleCategories = LANDING_COURSE_CATEGORIES.filter((cat) => counts[cat.key] > 0);
    return { counts, groupsByGrade, visibleCategories };
  }, [availableCourses]);

  const effectiveCategory: CategoryFilterKey =
    selectedCategory !== 'all' && (catalogMeta.counts[selectedCategory] ?? 0) === 0
      ? 'all'
      : selectedCategory;

  const trimmedQuery = searchQuery.trim().toLowerCase();

  // Chỉ lọc tìm kiếm khi người dùng nhập từ khóa (và chỉ quét đúng danh mục đang chọn)
  const searchResults = useMemo(() => {
    if (!trimmedQuery) return [];
    const pool =
      effectiveCategory === 'all'
        ? availableCourses
        : catalogMeta.groupsByGrade[effectiveCategory];

    return pool.filter((course) => {
      const titleMatch = course.title.toLowerCase().includes(trimmedQuery);
      const descMatch = (course.description || '').toLowerCase().includes(trimmedQuery);
      const teacherMatch = (course.teacher?.fullName || '').toLowerCase().includes(trimmedQuery);
      return titleMatch || descMatch || teacherMatch;
    });
  }, [availableCourses, catalogMeta.groupsByGrade, effectiveCategory, trimmedQuery]);

  // Chỉ tạo danh sách nhóm khi ở chế độ duyệt danh mục (không tìm kiếm)
  const categorizedGroups = useMemo(() => {
    if (trimmedQuery) return [];
    return catalogMeta.visibleCategories
      .filter((cat) => effectiveCategory === 'all' || cat.key === effectiveCategory)
      .map((cat) => ({
        category: cat,
        items: catalogMeta.groupsByGrade[cat.key],
      }));
  }, [catalogMeta.visibleCategories, catalogMeta.groupsByGrade, effectiveCategory, trimmedQuery]);

  const handleSelectAllCategory = useCallback(() => {
    setSelectedCategory('all');
  }, []);

  const handleCategoryTabClick = useCallback((e: React.MouseEvent<HTMLButtonElement>) => {
    const key = e.currentTarget.dataset.category as CategoryFilterKey | undefined;
    if (key) {
      setSelectedCategory(key);
    }
  }, []);

  const handleGoToMyCourses = useCallback(() => {
    navigate('/courses');
  }, [navigate]);

  const handleSelectCourse = useCallback(
    (courseId: string) => {
      const selected = courses.find((c) => c.id === courseId);
      const isJoined = selected ? checkCourseJoined(selected) : false;

      if (isJoined) {
        navigate(`/courses/${courseId}/learn`);
      } else {
        navigate(`/courses/${courseId}`);
      }
    },
    [navigate, courses, checkCourseJoined],
  );

  return (
    <section id="courses" className="tku-section tku-courses-section">
      <div className="tku-container">
        {/* Section Header */}
        <div className="tku-section-header">
          <Badge variant="blue">
            <Sparkles size={14} style={{ marginRight: '6px', verticalAlign: 'middle' }} />
            Khóa học trực tuyến
          </Badge>
          <h2 className="tku-section-title">Lựa chọn lộ trình học của bạn</h2>
          <p className="tku-section-subtitle">
            Khám phá toàn bộ khóa học Hóa học bạn chưa tham gia, được phân loại rõ ràng theo từng
            khối lớp và mục tiêu luyện thi tại TKU E-Learning.
          </p>
        </div>

        {/* Filter Toolbar & Discovery Summary */}
        {!isLoading && !errorMessage && availableCourses.length > 0 && (
          <div className="tku-courses-toolbar tku-landing-filter-panel">
            <div className="tku-landing-filter-top">
              <div className="tku-courses-search-wrap">
                <Search size={18} className="tku-courses-search-icon" aria-hidden="true" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm khóa học chưa tham gia theo tên, chuyên đề hoặc giảng viên..."
                  className="tku-courses-search-input"
                  aria-label="Tìm kiếm khóa học chưa tham gia"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={handleClearSearch}
                    className="tku-courses-search-clear"
                    aria-label="Xóa từ khóa tìm kiếm"
                  >
                    <X size={16} />
                  </button>
                )}
              </div>

              <div className="tku-landing-discovery-meta">
                <span className="tku-landing-meta-pill tku-landing-meta-pill--discover">
                  <Sparkles size={14} aria-hidden="true" />
                  <span>{availableCourses.length} khóa học sẵn sàng khám phá</span>
                </span>
                {joinedCount > 0 && (
                  <Link
                    to="/courses"
                    className="tku-landing-meta-pill tku-landing-meta-pill--enrolled"
                  >
                    <CheckCircle2 size={14} aria-hidden="true" />
                    <span>Đã tham gia {joinedCount} khóa học</span>
                  </Link>
                )}
              </div>
            </div>

            {catalogMeta.visibleCategories.length > 1 && (
              <div
                className="tku-courses-tabs"
                role="tablist"
                aria-label="Phân loại khóa học theo khối lớp và mục tiêu"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={effectiveCategory === 'all'}
                  className={`tku-tab-btn ${effectiveCategory === 'all' ? 'is-active' : ''}`}
                  onClick={handleSelectAllCategory}
                >
                  <span>Tất cả</span>
                  <span className="tku-tab-count">{availableCourses.length}</span>
                </button>

                {catalogMeta.visibleCategories.map((cat) => {
                  const isActive = effectiveCategory === cat.key;
                  return (
                    <button
                      key={cat.key}
                      type="button"
                      role="tab"
                      data-category={cat.key}
                      aria-selected={isActive}
                      className={`tku-tab-btn ${isActive ? 'is-active' : ''}`}
                      onClick={handleCategoryTabClick}
                    >
                      <span>{cat.tabLabel}</span>
                      <span className="tku-tab-count">{catalogMeta.counts[cat.key]}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Content Area - Hiển thị đầy đủ các khóa học chưa tham gia theo phân loại */}
        {isLoading ? (
          <div className="tku-courses-grid" aria-busy="true" aria-label="Đang tải dữ liệu khóa học">
            <CourseSkeleton />
            <CourseSkeleton />
            <CourseSkeleton />
          </div>
        ) : errorMessage ? (
          <div className="tku-empty-state" role="alert">
            <div className="tku-empty-state__icon-wrapper" style={{ color: '#ef4444' }}>
              <AlertCircle size={40} />
            </div>
            <h3 className="tku-empty-state__title">Đã xảy ra sự cố tải dữ liệu</h3>
            <p className="tku-empty-state__desc">{errorMessage}</p>
            <button
              type="button"
              onClick={handleRetry}
              className="tku-empty-state__btn"
            >
              <RefreshCw size={16} />
              <span>Thử lại</span>
            </button>
          </div>
        ) : availableCourses.length > 0 ? (
          trimmedQuery ? (
            searchResults.length > 0 ? (
              <>
                <div className="tku-landing-search-results">
                  <div className="tku-landing-search-bar">
                    <span className="tku-landing-search-bar__text">
                      Tìm thấy <strong>{searchResults.length}</strong> khóa học phù hợp với
                      {' '}“{searchQuery.trim()}”
                    </span>
                    <button
                      type="button"
                      onClick={handleClearSearch}
                      className="tku-landing-cat-filter-btn"
                    >
                      <X size={14} />
                      <span>Xóa tìm kiếm</span>
                    </button>
                  </div>
                  <div className="tku-courses-grid" id="courses-grid">
                    {searchResults.map((course) => (
                      <AcademicCourseCard
                        key={`${course.id}-${course.thumbnailUrl ?? 'default'}`}
                        course={course}
                        onSelect={handleSelectCourse}
                      />
                    ))}
                  </div>
                </div>

                <div className="tku-courses-view-all-wrap">
                  <Link to="/roadmap" className="tku-courses-view-all-btn">
                    <span>Xem lộ trình học tập đề xuất</span>
                    <ArrowRight size={18} />
                  </Link>
                </div>
              </>
            ) : (
              <EmptyState
                title="Không tìm thấy khóa học phù hợp"
                description={`Không có khóa học chưa tham gia nào khớp với từ khóa "${searchQuery.trim()}".`}
                actionText="Xóa từ khóa tìm kiếm"
                onAction={handleClearSearch}
              />
            )
          ) : (
            <>
              <div className="tku-landing-catalog" id="courses-grid">
                {categorizedGroups.map(({ category, items }) => {
                  const IconComponent = category.icon;
                  const isFocused = effectiveCategory === category.key;

                  return (
                    <div
                      key={category.key}
                      className="tku-landing-cat-group"
                      aria-labelledby={`landing-cat-${category.key}`}
                    >
                      <div className="tku-landing-cat-header">
                        <div className="tku-landing-cat-header__left">
                          <div
                            className={`tku-landing-cat-icon tku-landing-cat-icon--${category.key}`}
                          >
                            <IconComponent size={21} />
                          </div>
                          <div className="tku-landing-cat-header__text">
                            <div className="tku-landing-cat-header__meta">
                              <span
                                className={`tku-landing-cat-badge tku-landing-cat-badge--${category.key}`}
                              >
                                {category.badgeLabel}
                              </span>
                              <span className="tku-landing-cat-count">
                                {items.length} khóa học
                              </span>
                            </div>
                            <h3
                              id={`landing-cat-${category.key}`}
                              className="tku-landing-cat-title"
                            >
                              {category.title}
                            </h3>
                            <p className="tku-landing-cat-subtitle">{category.subtitle}</p>
                          </div>
                        </div>

                        {catalogMeta.visibleCategories.length > 1 && (
                          <button
                            type="button"
                            className="tku-landing-cat-filter-btn"
                            data-category={isFocused ? 'all' : category.key}
                            onClick={handleCategoryTabClick}
                          >
                            <span>
                              {isFocused ? 'Xem tất cả nhóm' : `Chỉ xem ${category.badgeLabel}`}
                            </span>
                            <ArrowRight size={14} />
                          </button>
                        )}
                      </div>

                      <div className="tku-courses-grid">
                        {items.map((course) => (
                          <AcademicCourseCard
                            key={`${course.id}-${course.thumbnailUrl ?? 'default'}`}
                            course={course}
                            onSelect={handleSelectCourse}
                          />
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="tku-courses-view-all-wrap">
                <Link to="/roadmap" className="tku-courses-view-all-btn">
                  <span>Xem lộ trình học tập đề xuất</span>
                  <ArrowRight size={18} />
                </Link>
              </div>
            </>
          )
        ) : courses.length > 0 ? (
          <EmptyState
            title="Bạn đã tham gia tất cả khóa học hiện có"
            description="Chúc mừng bạn! Hãy tiếp tục theo dõi bài giảng trong các khóa học đã đăng ký của bạn."
            actionText="Vào Khóa học của tôi"
            onAction={handleGoToMyCourses}
          />
        ) : (
          <EmptyState
            title="Chưa có khóa học nào được phát hành"
            description="Hiện tại các giảng viên đang hoàn thiện nội dung bài giảng. Danh sách khóa học mới sẽ được cập nhật sớm nhất."
            actionText="Tải lại trang"
            onAction={handleRetry}
          />
        )}
      </div>
    </section>
  );
};

export default CoursesSection;
