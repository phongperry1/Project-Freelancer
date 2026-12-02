import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import {
  Home,
  ChevronRight,
  Sparkles,
  GraduationCap,
  BookOpen,
  Clock,
  Layers,
  Award,
  CheckCircle2,
  Compass,
  AlertCircle,
  RefreshCw,
  ArrowRight,
  KeyRound,
  Video,
  Users,
  FlaskConical,
} from 'lucide-react';
import { useAuth } from '../../context/useAuth';
import {
  courseService,
  type PublicCourseItem,
  type StudentLessonsOverviewResponse,
} from '../../services/course.service';
import {
  getCourseGradeLabel,
  inferCourseGrade,
  isStudentCourseEnrolled,
  type NormalizedCourseGrade,
} from '../../utils/courseDisplay';
import '../course/coursesPage.css';
import './roadmapPage.css';

export type RoadmapTab = 'all' | 'exam' | '12' | '11' | '10' | 'other';

interface TabDefinition {
  key: RoadmapTab;
  label: string;
}

const ROADMAP_TABS: TabDefinition[] = [
  { key: 'all', label: 'Tất cả lộ trình' },
  { key: 'exam', label: 'Luyện thi THPT & ĐGNL' },
  { key: '12', label: 'Hóa học Lớp 12' },
  { key: '11', label: 'Hóa học Lớp 11' },
  { key: '10', label: 'Hóa học Lớp 10' },
  { key: 'other', label: 'Chuyên đề khác' },
];

const ROADMAP_TAB_LABELS: Record<RoadmapTab, string> = ROADMAP_TABS.reduce(
  (acc, tab) => {
    acc[tab.key] = tab.label;
    return acc;
  },
  {} as Record<RoadmapTab, string>,
);

const ROADMAP_ADVICE_ITEMS: Array<{
  tone: 'blue' | 'amber' | 'emerald';
  title: string;
  text: string;
  Icon: React.ComponentType<{ size?: number }>;
}> = [
  {
    tone: 'blue',
    title: 'Học cuốn chiếu từng chuyên đề',
    text: 'Không nhảy cóc bài giảng. Học kỹ video lý thuyết, ghi chép bản chất hóa học và làm bài tập củng cố ngay sau mỗi bài học.',
    Icon: CheckCircle2,
  },
  {
    tone: 'amber',
    title: 'Tự kiểm tra & Đo lường định kỳ',
    text: 'Thực hiện các bài kiểm tra trắc nghiệm online sau mỗi chương học để đánh giá chính xác mức độ hiểu bài và phát hiện lỗ hổng kịp thời.',
    Icon: Clock,
  },
  {
    tone: 'emerald',
    title: 'Hỏi đáp & Trao đổi 24/7',
    text: 'Chủ động đặt câu hỏi thắc mắc tại mục Hỏi đáp để được Giảng viên và trợ lý học tập giải đáp bản chất và phương pháp giải nhanh.',
    Icon: Award,
  },
];

interface RoadmapStageCardProps {
  course: PublicCourseItem;
  index: number;
  courseGrade: NormalizedCourseGrade;
  isEnrolled: boolean;
  isCourseOwner: boolean;
  progressPct: number;
  isStaff: boolean;
  hasThumbFailed: boolean;
  onNavigateCourse: (targetPath: string) => void;
  onThumbError: (courseId: string) => void;
}

const RoadmapStageCard: React.FC<RoadmapStageCardProps> = React.memo(
  ({
    course,
    index,
    courseGrade,
    isEnrolled,
    isCourseOwner,
    progressPct,
    isStaff,
    hasThumbFailed,
    onNavigateCourse,
    onThumbError,
  }) => {
    const canEnterRoom = isEnrolled || isCourseOwner;
    const targetPath = canEnterRoom ? `/courses/${course.id}/learn` : `/courses/${course.id}`;
    const stageNum = index + 1 < 10 ? `0${index + 1}` : `${index + 1}`;
    const chapterCount = course.chapterCount || course.chapters?.length || 0;
    const clampedProgress = Math.min(100, Math.max(0, progressPct));

    const handleActivate = () => onNavigateCourse(targetPath);

    return (
      <article
        className={`tku-roadmap-stage-block ${canEnterRoom ? 'is-enrolled' : ''}`}
        onClick={handleActivate}
        role="link"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleActivate();
          }
        }}
        aria-label={
          canEnterRoom
            ? `Khóa học ${course.title} - ${isCourseOwner ? 'Khóa học của bạn' : `Đang theo học (${progressPct}%)`}, bấm để vào phòng học`
            : `Khóa học ${course.title} - Bấm để xem chi tiết khóa học`
        }
      >
        {/* Badge Chặng, Trạng thái & Link Hint khi Hover */}
        <div className="tku-roadmap-stage-badge-wrap">
          <div className="tku-roadmap-stage-badges-left">
            <span className="tku-roadmap-stage-num-badge">
              <Compass size={12} />
              <span>Chặng {stageNum}</span>
            </span>

            <span className={`tku-roadmap-stage-grade-badge ${getGradeBadgeClass(courseGrade)}`}>
              {getGradeBadgeLabel(courseGrade)}
            </span>

            {canEnterRoom ? (
              <span className="tku-roadmap-stage-enrolled-badge">
                <CheckCircle2 size={13} />
                <span>{isCourseOwner ? 'Khóa học của bạn' : `Đang theo học (${progressPct}%)`}</span>
              </span>
            ) : isStaff ? (
              <span className="tku-roadmap-stage-key-badge">
                <BookOpen size={12} />
                <span>Xem giáo trình</span>
              </span>
            ) : (
              <span className="tku-roadmap-stage-key-badge">
                <KeyRound size={12} />
                <span>Yêu cầu mã Key</span>
              </span>
            )}
          </div>

          <div className="tku-roadmap-stage-link-hint">
            <span>
              {canEnterRoom
                ? 'Vào phòng học ngay'
                : isStaff
                  ? 'Xem chi tiết khóa học'
                  : 'Xem chi tiết & Kích hoạt'}
            </span>
            <ArrowRight size={14} />
          </div>
        </div>

        {/* Nội dung chính của chặng (Thumbnail khóa học + Thông tin chi tiết) */}
        <div className="tku-roadmap-stage-main">
          <div className="tku-roadmap-stage-thumb">
            {course.thumbnailUrl && !hasThumbFailed ? (
              <img
                src={course.thumbnailUrl}
                alt={course.title}
                loading="lazy"
                className="tku-roadmap-stage-thumb-img"
                onError={() => onThumbError(course.id)}
              />
            ) : (
              <div className="tku-roadmap-stage-thumb-fallback" aria-hidden="true">
                <FlaskConical size={26} />
                <span>TKU E-Learning</span>
              </div>
            )}
          </div>

          <div className="tku-roadmap-stage-info">
            <h4 className="tku-roadmap-stage-title" title={course.title}>
              {course.title}
            </h4>

            <p className="tku-roadmap-stage-desc">
              {course.description ||
                'Khóa học cung cấp kiến thức toàn diện, hệ thống lý thuyết chuẩn mực và bài tập rèn luyện tư duy giải nhanh bám sát ma trận thi.'}
            </p>

            <div className="tku-roadmap-stage-meta-row">
              <span className="tku-roadmap-stage-meta-item tku-roadmap-stage-meta-item--chapters">
                <Layers size={13} />
                <span>{chapterCount} Chương chuyên đề</span>
              </span>

              <span className="tku-roadmap-stage-meta-item tku-roadmap-stage-meta-item--lessons">
                <Video size={13} />
                <span>{course.lessonCount || 0} Bài giảng &amp; Video</span>
              </span>

              <span className="tku-roadmap-stage-meta-item tku-roadmap-stage-meta-item--students">
                <Users size={13} />
                <span>{course.studentCount || 0} Học sinh tham gia</span>
              </span>
            </div>
          </div>
        </div>

        {/* Thanh tiến độ học tập nếu đã ghi danh */}
        {isEnrolled && (
          <div
            className={`tku-roadmap-stage-progress-bar-wrap ${
              progressPct >= 100 ? 'is-complete' : progressPct > 0 ? 'is-active' : ''
            }`}
            title={`Đã hoàn thành ${progressPct}%`}
          >
            <div className="tku-roadmap-stage-progress-meta">
              <span className="tku-roadmap-stage-progress-label">
                <CheckCircle2 size={13} />
                <span>Tiến độ hoàn thành chặng học</span>
              </span>
              <span className="tku-roadmap-stage-progress-val">
                {progressPct >= 100 ? '100% Hoàn thành' : `${progressPct}%`}
              </span>
            </div>
            <div className="tku-roadmap-stage-progress-track">
              <div
                className={`tku-roadmap-stage-progress-fill ${
                  progressPct >= 100 ? 'is-complete' : 'is-active'
                }`}
                style={{ width: `${clampedProgress}%` }}
              />
            </div>
          </div>
        )}
      </article>
    );
  },
);
RoadmapStageCard.displayName = 'RoadmapStageCard';

/**
 * Phân loại khóa học vào đúng tab dựa trên grade hoặc tiêu đề khóa học
 */
const getCourseGrade = (course: PublicCourseItem): NormalizedCourseGrade =>
  inferCourseGrade(course.grade, `${course.title || ''} ${course.description || ''}`);

const getGradeBadgeLabel = (normalized: NormalizedCourseGrade): string => {
  return normalized === 'other'
    ? 'Chuyên đề Hóa học'
    : getCourseGradeLabel(normalized, 'short');
};

const getGradeBadgeClass = (normalized: NormalizedCourseGrade): string =>
  `tku-academic-badge--${normalized}`;

const VALID_ROADMAP_TABS = new Set<string>(ROADMAP_TABS.map((t) => t.key));

export const RoadmapPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { isAuthenticated, user } = useAuth();

  // Tab đang hoạt động (đồng bộ trực tiếp với URL ?tab= và xác thực hợp lệ)
  const rawTabParam = searchParams.get('tab');
  const activeTab: RoadmapTab =
    rawTabParam && VALID_ROADMAP_TABS.has(rawTabParam)
      ? (rawTabParam as RoadmapTab)
      : 'all';

  // Khởi tạo dữ liệu khóa học & trạng thái tải từ cache trong 1 lần gọi duy nhất
  const [coursesState, setCoursesState] = useState<{
    courses: PublicCourseItem[];
    isLoading: boolean;
    error: string | null;
  }>(() => {
    const cached = courseService.peekPublicCourses();
    return {
      courses: cached?.courses || [],
      isLoading: !cached,
      error: null,
    };
  });
  const allCourses = coursesState.courses;
  const isLoadingCourses = coursesState.isLoading;
  const errorMessage = coursesState.error;

  const isMountedRef = useRef<boolean>(true);
  const requestSeqRef = useRef<number>(0);

  const isStaff = user?.role === 'TEACHER' || user?.role === 'ADMIN';
  const isStudentUser = isAuthenticated && user?.role === 'STUDENT';

  // Dữ liệu tiến độ thực tế của học sinh nếu đã đăng nhập
  const [studentProgress, setStudentProgress] = useState<StudentLessonsOverviewResponse | null>(
    () => (isStudentUser ? courseService.peekStudentLessonsOverview() : null),
  );
  const [failedThumbIds, setFailedThumbIds] = useState<Record<string, boolean>>({});

  // Đồng bộ URL query khi chuyển tab
  const handleTabClick = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      const tab = e.currentTarget.dataset.tab as RoadmapTab | undefined;
      if (tab && VALID_ROADMAP_TABS.has(tab)) {
        setSearchParams({ tab }, { replace: true });
      }
    },
    [setSearchParams],
  );

  const handleNavigateCourse = useCallback(
    (targetPath: string) => {
      navigate(targetPath);
    },
    [navigate],
  );

  const handleThumbError = useCallback((courseId: string) => {
    setFailedThumbIds((prev) => (prev[courseId] ? prev : { ...prev, [courseId]: true }));
  }, []);

  const syncRoadmapData = useCallback(
    (forceRefresh: boolean) => {
      const reqId = ++requestSeqRef.current;
      return Promise.all([
        courseService.getPublicCourses(undefined, { forceRefresh }),
        isStudentUser
          ? courseService
              .getStudentLessonsOverview(undefined, { forceRefresh })
              .catch(() => null)
          : Promise.resolve(null),
      ])
        .then(([coursesRes, progressRes]) => {
          if (!isMountedRef.current || reqId !== requestSeqRef.current) return;
          setCoursesState({
            courses: coursesRes.courses || [],
            isLoading: false,
            error: null,
          });
          setStudentProgress(isStudentUser ? progressRes : null);
        })
        .catch((err: unknown) => {
          if (!isMountedRef.current || reqId !== requestSeqRef.current) return;
          console.error('Lỗi tải dữ liệu lộ trình:', err);
          setCoursesState((prev) => ({
            ...prev,
            isLoading: false,
            error:
              err instanceof Error
                ? err.message
                : 'Không thể kết nối đến máy chủ để lấy dữ liệu lộ trình khóa học.',
          }));
        });
    },
    [isStudentUser],
  );

  // Tải danh sách khóa học thật từ Database
  const fetchAllData = useCallback(async () => {
    setCoursesState((prev) => ({ ...prev, isLoading: true, error: null }));
    await syncRoadmapData(true);
  }, [syncRoadmapData]);

  useEffect(() => {
    window.scrollTo(0, 0);
    isMountedRef.current = true;
    void syncRoadmapData(isAuthenticated);

    return () => {
      isMountedRef.current = false;
    };
  }, [syncRoadmapData, isAuthenticated]);

  // Tính toán 1 lượt duy nhất cho tabCounts, coursesByTab, courseGradeById, totalLessons và totalChapters
  const {
    tabCounts,
    coursesByTab,
    courseGradeById,
    totalLessons,
    totalChapters,
  } = useMemo(() => {
    const counts: Record<RoadmapTab, number> = {
      all: allCourses.length,
      exam: 0,
      '12': 0,
      '11': 0,
      '10': 0,
      other: 0,
    };
    const grouped: Record<RoadmapTab, PublicCourseItem[]> = {
      all: allCourses,
      exam: [],
      '12': [],
      '11': [],
      '10': [],
      other: [],
    };
    const gradeMap: Record<string, NormalizedCourseGrade> = {};
    let lessons = 0;
    let chapters = 0;

    for (const c of allCourses) {
      const g = getCourseGrade(c);
      gradeMap[c.id] = g;
      counts[g] += 1;
      grouped[g].push(c);
      lessons += c.lessonCount || 0;
      chapters += c.chapterCount || c.chapters?.length || 0;
    }

    return {
      tabCounts: counts,
      coursesByTab: grouped,
      courseGradeById: gradeMap,
      totalLessons: lessons,
      totalChapters: chapters,
    };
  }, [allCourses]);

  // Danh sách khóa học thuộc Tab đang chọn
  const activeCourses = coursesByTab[activeTab];

  // Bản đồ tra cứu tiến độ & tập khóa học đã ghi danh O(1) (tránh đọc localStorage mỗi lần render card)
  const enrolledProgressMap = useMemo(() => {
    const map = new Map<string, number>();
    if (!isStudentUser || !studentProgress?.enrolledCourses) return map;
    for (const ec of studentProgress.enrolledCourses) {
      map.set(ec.id, ec.progressPercent ?? 0);
    }
    return map;
  }, [isStudentUser, studentProgress]);

  const enrolledCourseIds = useMemo(() => {
    const set = new Set<string>();
    for (const course of allCourses) {
      if (
        enrolledProgressMap.has(course.id) ||
        isStudentCourseEnrolled({
          courseId: course.id,
          isEnrolled: course.isEnrolled,
          isAuthenticated,
          user,
        })
      ) {
        set.add(course.id);
      }
    }
    return set;
  }, [allCourses, enrolledProgressMap, isAuthenticated, user]);

  const heroStats = useMemo(
    () => [
      {
        tone: 'blue',
        Icon: Compass,
        num: '5 Khối lớp',
        lbl: 'Lộ trình trọng tâm',
      },
      {
        tone: 'emerald',
        Icon: BookOpen,
        num: `${allCourses.length} Khóa học`,
        lbl: 'Hệ thống đào tạo',
      },
      {
        tone: 'amber',
        Icon: Layers,
        num: `${totalChapters} Chuyên đề`,
        lbl: 'Chương học cốt lõi',
      },
      {
        tone: 'purple',
        Icon: Award,
        num: `${totalLessons} Bài giảng`,
        lbl: 'Học lý thuyết & bài tập',
      },
    ],
    [allCourses.length, totalChapters, totalLessons],
  );

  return (
    <div className="tku-app tku-courses-page-wrapper">
      <main className="tku-courses-page-main">
        {/* ================================================================
            1. ACADEMIC HERO BANNER (ĐỒNG BỘ 2 CỘT CHUẨN TKU E-LEARNING)
            ================================================================ */}
        <section className="tku-courses-hub-hero">
          <div className="tku-container">
            {/* Breadcrumb Trail */}
            <nav className="tku-hero-breadcrumbs" aria-label="Đường dẫn điều hướng">
              <Link to="/" className="tku-hero-breadcrumb-link">
                <Home size={14} />
                <span>Trang chủ</span>
              </Link>
              <ChevronRight size={13} className="tku-hero-breadcrumb-sep" />
              <span className="tku-hero-breadcrumb-current">Lộ trình học tập</span>
            </nav>

            <div className="tku-courses-hub-hero__grid">
              {/* Cột Trái: Tiêu đề & Thông tin học thuật */}
              <div className="tku-courses-hub-hero__main">
                <div className="tku-courses-hub-hero__tag-wrap">
                  <span className="tku-courses-hub-hero__tag">
                    <Sparkles size={14} />
                    <span>Hệ thống Lộ trình chuẩn hóa TKU</span>
                  </span>
                  <span className="tku-courses-hub-hero__subtag">
                    Bám sát cấu trúc thi BGD & GDPT mới
                  </span>
                </div>

                <h1 className="tku-courses-hub-hero__title">
                  Lộ trình Chinh phục Hóa học Toàn diện
                </h1>

                <p className="tku-courses-hub-hero__desc">
                  Hệ thống lộ trình đào tạo bài bản từ cơ bản đến nâng cao theo từng khối lớp và chương trình luyện thi. Bám sát ma trận đề thi BGD và chương trình GDPT mới. Học tập có định hướng rõ ràng, đo lường tiến độ từng chặng và bứt phá điểm số tối đa.
                </p>
              </div>

              {/* Cột Phải: 4 Thẻ Thống Kê Học Thuật Glassmorphism Dữ Liệu Thật */}
              <div className="tku-courses-hub-stats-grid">
                {heroStats.map((stat) => (
                  <div key={stat.lbl} className="tku-hub-glass-card">
                    <div className={`tku-hub-glass-card__icon tku-hub-glass-card__icon--${stat.tone}`}>
                      <stat.Icon size={20} />
                    </div>
                    <div className="tku-hub-glass-card__content">
                      <span className="tku-hub-glass-card__num">{stat.num}</span>
                      <span className="tku-hub-glass-card__lbl">{stat.lbl}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================
            2. TOOLBAR: TABS CHỌN LỘ TRÌNH THEO KHỐI LỚP (BỘ ĐẾM CHÍNH XÁC)
            ================================================================ */}
        <div className="tku-container tku-courses-hub-container">
          <div className="tku-roadmap-toolbar">
            <div className="tku-roadmap-tabs" role="tablist" aria-label="Danh sách lộ trình học tập theo khối lớp">
              {ROADMAP_TABS.map((tab) => {
                const count = tabCounts[tab.key] ?? 0;
                const isActive = tab.key === activeTab;

                return (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    data-tab={tab.key}
                    aria-selected={isActive}
                    onClick={handleTabClick}
                    className={`tku-roadmap-tab-btn ${isActive ? 'is-active' : ''}`}
                  >
                    <span>{tab.label}</span>
                    <span className="tku-roadmap-tab-count">{count}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Error Message if courses failed to load */}
          {errorMessage && (
            <div className="tku-roadmap-error-banner" role="alert">
              <div className="tku-roadmap-error-banner__msg">
                <AlertCircle size={18} />
                <span>{errorMessage}</span>
              </div>
              <button
                type="button"
                onClick={fetchAllData}
                className="tku-roadmap-retry-btn"
              >
                <RefreshCw size={13} />
                <span>Thử lại</span>
              </button>
            </div>
          )}

          {/* ================================================================
              4. HÀNH TRÌNH TỪNG CHẶNG / KHÓA HỌC THẬT TỪ CƠ SỞ DỮ LIỆU
              ================================================================ */}
          <div className="tku-roadmap-milestones-container">
            <div className="tku-roadmap-section-header">
              <div className="tku-roadmap-section-header__badge">
                <Layers size={13} />
                <span>Chi tiết các chặng đào tạo thực tế</span>
              </div>
              <h3 className="tku-roadmap-section-header__title">
                Hành trình {activeCourses.length} Chặng từ Nền tảng đến Bứt phá
              </h3>
              <p className="tku-roadmap-section-header__subtitle">
                Mỗi chặng là một khóa học bài bản trên hệ thống TKU kèm danh mục chương mục cụ thể, giúp học sinh học tập và rèn luyện trực tiếp.
              </p>
            </div>

            {/* Danh sách các khóa học thực tế đại diện cho từng chặng */}
            {isLoadingCourses ? (
              <div className="tku-roadmap-stepper-list">
                {[1, 2].map((n) => (
                  <div key={n} className="tku-roadmap-stage-block tku-roadmap-stage-skeleton">
                    <div className="tku-roadmap-skeleton-line tku-roadmap-skeleton-line--xs" />
                    <div className="tku-roadmap-skeleton-line tku-roadmap-skeleton-line--md" />
                    <div className="tku-roadmap-skeleton-line tku-roadmap-skeleton-line--lg" />
                  </div>
                ))}
              </div>
            ) : activeCourses.length > 0 ? (
              <div className="tku-roadmap-stepper-list">
                {activeCourses.map((course, index) => {
                  const courseGrade = courseGradeById[course.id] ?? 'other';
                  const isCourseOwner = Boolean(isStaff && course.teacher?.id === user?.id);
                  const progressPct = enrolledProgressMap.get(course.id) ?? 0;
                  const isEnrolled = enrolledCourseIds.has(course.id);

                  return (
                    <RoadmapStageCard
                      key={course.id}
                      course={course}
                      index={index}
                      courseGrade={courseGrade}
                      isEnrolled={isEnrolled}
                      isCourseOwner={isCourseOwner}
                      progressPct={progressPct}
                      isStaff={isStaff}
                      hasThumbFailed={Boolean(failedThumbIds[course.id])}
                      onNavigateCourse={handleNavigateCourse}
                      onThumbError={handleThumbError}
                    />
                  );
                })}
              </div>
            ) : (
              /* Empty State khi chưa có khóa học trong Tab này */
              <div className="tku-roadmap-empty-state">
                <div className="tku-roadmap-empty-icon">
                  <Compass size={32} />
                </div>
                <h4 className="tku-roadmap-empty-title">
                  Chưa có khóa học trong lộ trình {ROADMAP_TAB_LABELS[activeTab]}
                </h4>
                <p className="tku-roadmap-empty-desc">
                  Hiện tại ban chuyên môn TKU đang hoàn thiện và cập nhật các khóa học mới cho lộ trình này. Bạn có thể xem các khóa học ở những khối lớp khác để bắt đầu học tập ngay!
                </p>
              </div>
            )}
          </div>

          {/* ================================================================
              5. KHỐI QUY CHUẨN & ĐỊNH HƯỚNG HỌC TẬP THEO LỘ TRÌNH TKU
              ================================================================ */}
          <section className="tku-roadmap-advisor-card">
            <div className="tku-roadmap-advisor-head">
              <div className="tku-roadmap-advisor-icon">
                <GraduationCap size={22} />
              </div>
              <div className="tku-roadmap-advisor-head-info">
                <h3 className="tku-roadmap-advisor-title">Định hướng Học tập Hiệu quả theo Lộ trình TKU</h3>
                <p className="tku-roadmap-advisor-subtitle">
                  Phương pháp học tập khoa học được đúc kết từ các thủ khoa và đội ngũ Giảng viên TKU E-Learning:
                </p>
              </div>
            </div>

            <div className="tku-roadmap-advice-grid">
              {ROADMAP_ADVICE_ITEMS.map(({ tone, title, text, Icon }) => (
                <div key={title} className="tku-roadmap-advice-box">
                  <div className={`tku-roadmap-advice-box__target tku-roadmap-advice-box__target--${tone}`}>
                    <Icon size={16} />
                    <span>{title}</span>
                  </div>
                  <p className="tku-roadmap-advice-box__text">{text}</p>
                </div>
              ))}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
};

export default RoadmapPage;
