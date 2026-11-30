import React, { Suspense, useEffect, useMemo, useState } from 'react';
import {
  Outlet,
  useLocation,
  useNavigate,
  useOutletContext,
  useSearchParams,
} from 'react-router-dom';
import {
  BarChart3,
  GraduationCap,
  Loader2,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  lecturerService,
  type AssessmentResultsSummary,
  type AssignmentItem,
  type LecturerCourseItem,
  type MonitoredStudentsResponse,
  type StudentProgressDetailResponse,
} from '../../services/lecturer.service';
import { toast } from '../../context/toastService';
import './lecturerStudents.css';

export interface StudentMonitoringContextValue {
  courses: LecturerCourseItem[];
  isLoadingCourses: boolean;
  studentsCache: Record<string, MonitoredStudentsResponse>;
  setStudentsCache: React.Dispatch<
    React.SetStateAction<Record<string, MonitoredStudentsResponse>>
  >;
  progressCache: Record<string, StudentProgressDetailResponse>;
  setProgressCache: React.Dispatch<
    React.SetStateAction<Record<string, StudentProgressDetailResponse>>
  >;
  assessmentsCache: AssignmentItem[] | null;
  setAssessmentsCache: React.Dispatch<
    React.SetStateAction<AssignmentItem[] | null>
  >;
  resultsCache: Record<string, AssessmentResultsSummary>;
  setResultsCache: React.Dispatch<
    React.SetStateAction<Record<string, AssessmentResultsSummary>>
  >;
}

const MONITORING_CONTEXT_FALLBACK: StudentMonitoringContextValue = {
  courses: [],
  isLoadingCourses: false,
  studentsCache: {},
  setStudentsCache: () => undefined,
  progressCache: {},
  setProgressCache: () => undefined,
  assessmentsCache: null,
  setAssessmentsCache: () => undefined,
  resultsCache: {},
  setResultsCache: () => undefined,
};

// eslint-disable-next-line react-refresh/only-export-components
export function useStudentMonitoringContext(): StudentMonitoringContextValue {
  return useOutletContext<StudentMonitoringContextValue>() ?? MONITORING_CONTEXT_FALLBACK;
}

type MonitoringTabKey = 'students' | 'progress' | 'results';

const BANNER_META: Record<
  MonitoringTabKey,
  { pill: string; title: string; desc: string }
> = {
  students: {
    pill: 'Học vụ & Giám sát đào tạo',
    title: 'Theo dõi học sinh tham gia khóa học',
    desc: 'Quản lý danh sách học sinh theo từng lớp học phần, theo dõi sát sao tiến độ hoàn thành bài giảng, tỷ lệ nộp bài tập và đánh giá năng lực học tập.',
  },
  progress: {
    pill: 'Học vụ & Giám sát tiến độ',
    title: 'Tiến độ học tập của học sinh',
    desc: 'Theo dõi chi tiết mức độ hoàn thành từng chương, bài học, lịch sử làm bài và điểm số các bài kiểm tra để hỗ trợ học sinh kịp thời.',
  },
  results: {
    pill: 'Khảo thí & Đánh giá kết quả',
    title: 'Kết quả học tập & Thống kê khảo thí',
    desc: 'Theo dõi chi tiết phổ điểm, đánh giá mức độ hoàn thành bài thi và kiểm tra chi tiết bài làm của học sinh trong từng lớp học phần.',
  },
};

const preloadMonitoringChunks = (): void => {
  void import('./LecturerStudentsPage');
  void import('./LecturerStudentProgressPage');
  void import('./LecturerResultsPage');
};

export const LecturerStudentMonitoringLayout: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [courses, setCourses] = useState<LecturerCourseItem[]>([]);
  const [isLoadingCourses, setIsLoadingCourses] = useState<boolean>(true);
  const [studentsCache, setStudentsCache] = useState<
    Record<string, MonitoredStudentsResponse>
  >({});
  const [progressCache, setProgressCache] = useState<
    Record<string, StudentProgressDetailResponse>
  >({});
  const [assessmentsCache, setAssessmentsCache] = useState<
    AssignmentItem[] | null
  >(null);
  const [resultsCache, setResultsCache] = useState<
    Record<string, AssessmentResultsSummary>
  >({});

  // Preload all 3 sub-tab chunks immediately so switching tabs never suspends
  useEffect(() => {
    preloadMonitoringChunks();
  }, []);

  // Load lecturer courses once while staying inside student monitoring tabs
  useEffect(() => {
    let isMounted = true;
    lecturerService
      .getMyCourses()
      .then((res) => {
        if (!isMounted) return;
        setCourses(res.courses || []);
      })
      .catch(() => {
        if (!isMounted) return;
        toast.error('Không thể tải danh sách khóa học');
      })
      .finally(() => {
        if (isMounted) setIsLoadingCourses(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const activeTab: MonitoringTabKey = useMemo(() => {
    if (
      location.pathname.includes('/results') ||
      location.pathname.includes('/grading')
    ) {
      return 'results';
    }
    if (location.pathname.includes('/progress')) {
      return 'progress';
    }
    return 'students';
  }, [location.pathname]);

  const queryCourseId = searchParams.get('courseId');
  const buildTabPath = (basePath: string) =>
    queryCourseId && queryCourseId !== 'ALL'
      ? `${basePath}?courseId=${encodeURIComponent(queryCourseId)}`
      : basePath;

  const bannerMeta = BANNER_META[activeTab];

  const contextValue = useMemo<StudentMonitoringContextValue>(
    () => ({
      courses,
      isLoadingCourses,
      studentsCache,
      setStudentsCache,
      progressCache,
      setProgressCache,
      assessmentsCache,
      setAssessmentsCache,
      resultsCache,
      setResultsCache,
    }),
    [
      courses,
      isLoadingCourses,
      studentsCache,
      progressCache,
      assessmentsCache,
      resultsCache,
    ],
  );

  return (
    <div className="tku-students-page tku-students-page--shell">
      {/* Persistent Academic Header Banner */}
      <section className="tku-students-banner">
        <div className="tku-students-banner__content">
          <div className="tku-banner-pill">
            <GraduationCap size={13} />
            <span>{bannerMeta.pill}</span>
          </div>
          <h1 className="tku-students-banner__title">{bannerMeta.title}</h1>
          <p className="tku-students-banner__desc">{bannerMeta.desc}</p>
        </div>
      </section>

      {/* Persistent Segmented Navigation Tabs (Zero unmount flicker) */}
      <nav
        className="tku-students-nav-tabs"
        aria-label="Phân hệ theo dõi học sinh"
      >
        <button
          type="button"
          className={`tku-students-nav-tab ${
            activeTab === 'students' ? 'tku-students-nav-tab--active' : ''
          }`}
          onMouseEnter={preloadMonitoringChunks}
          onClick={() => {
            if (activeTab !== 'students') {
              navigate(buildTabPath('/lecturer/students'));
            }
          }}
        >
          <Users size={16} />
          <span>Danh sách học sinh</span>
        </button>

        <button
          type="button"
          className={`tku-students-nav-tab ${
            activeTab === 'progress' ? 'tku-students-nav-tab--active' : ''
          }`}
          onMouseEnter={preloadMonitoringChunks}
          onClick={() => {
            if (activeTab !== 'progress') {
              navigate(buildTabPath('/lecturer/students/progress'));
            }
          }}
        >
          <TrendingUp size={16} />
          <span>Tiến độ học tập</span>
        </button>

        <button
          type="button"
          className={`tku-students-nav-tab ${
            activeTab === 'results' ? 'tku-students-nav-tab--active' : ''
          }`}
          onMouseEnter={preloadMonitoringChunks}
          onClick={() => {
            if (activeTab !== 'results') {
              navigate(buildTabPath('/lecturer/results'));
            }
          }}
        >
          <BarChart3 size={16} />
          <span>Kết quả học tập</span>
        </button>
      </nav>

      {/* Active Sub-Tab Panel */}
      <Suspense
        fallback={
          <div
            className="tku-lecturer-loading-wrapper"
            style={{ minHeight: '280px' }}
          >
            <Loader2 size={32} className="tku-lecturer-spin-icon" />
          </div>
        }
      >
        <Outlet context={contextValue} />
      </Suspense>
    </div>
  );
};

export default LecturerStudentMonitoringLayout;
