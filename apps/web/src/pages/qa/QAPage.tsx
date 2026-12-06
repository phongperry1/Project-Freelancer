import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Home,
  ChevronRight,
  Sparkles,
  MessageSquare,
  ShieldCheck,
  Clock,
  Award,
  Search,
  X,
  CheckCircle2,
  Send,
  HelpCircle,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Plus,
  MessageCircle,
  User,
  GraduationCap,
  Pin,
  Play,
  Trash2,
  Loader2,
  ExternalLink,
  RotateCcw,
} from 'lucide-react';
import { CustomSelect, type CustomSelectOption } from '../../components/common/CustomSelect';
import { MathText } from '../../components/common/MathText';
import { useAuth } from '../../context/useAuth';
import { toast } from '../../context/useToast';
import {
  courseService,
  type PublicDiscussionItem,
  type PublicCourseItem,
  type PublicCourseDetailResponse,
} from '../../services/course.service';
import '../course/coursesPage.css';
import './qaPage.css';
import {
  getCourseGradeLabel,
  inferCourseGrade,
  normalizeCourseGrade,
} from '../../utils/courseDisplay';
import { formatRelativeTime, formatVideoTime } from '../../utils/dateFormat';
import { getInitials } from '../../utils/userDisplay';

export type GradeTab = 'all' | 'exam' | '12' | '11' | '10' | 'other';
export type SubFilter = 'ALL' | 'ANSWERED' | 'WAITING' | 'MY_QUESTIONS';

const GRADE_TABS: Array<{ key: GradeTab; label: string }> = [
  { key: 'all', label: 'Tất cả khối lớp' },
  { key: 'exam', label: 'Luyện thi THPT 9+' },
  { key: '12', label: 'Hóa học Lớp 12' },
  { key: '11', label: 'Hóa học Lớp 11' },
  { key: '10', label: 'Hóa học Lớp 10' },
  { key: 'other', label: 'Chuyên đề khác' },
];

const GRADE_TAB_LABELS: Record<GradeTab, string> = GRADE_TABS.reduce(
  (acc, tab) => {
    acc[tab.key] = tab.label;
    return acc;
  },
  {} as Record<GradeTab, string>,
);

const STATUS_CHIPS: Array<{
  key: SubFilter;
  label: string;
  Icon: React.ComponentType<{ size?: number }>;
  requiresAuth?: boolean;
}> = [
  { key: 'ALL', label: 'Tất cả', Icon: MessageSquare },
  { key: 'ANSWERED', label: 'Đã có câu trả lời', Icon: CheckCircle2 },
  { key: 'WAITING', label: 'Đang chờ giải đáp', Icon: Clock },
  { key: 'MY_QUESTIONS', label: 'Câu hỏi của tôi', Icon: User, requiresAuth: true },
];

const parseVideoTimestamp = (str: string): number | null => {
  const clean = str.trim();
  if (!clean) return null;
  if (/^\d+$/.test(clean)) return parseInt(clean, 10);
  const match = clean.match(/^(\d+):(\d{1,2})$/);
  if (match) {
    const m = parseInt(match[1], 10);
    const s = parseInt(match[2], 10);
    if (s < 60) return m * 60 + s;
  }
  return null;
};

const getGradeBadgeInfo = (grade: GradeTab): { label: string; className: string } => {
  const normalized = normalizeCourseGrade(grade);
  return {
    label: getCourseGradeLabel(normalized, 'short'),
    className: `tku-qa-grade--${normalized}`,
  };
};

/**
 * Phân loại khối lớp của câu hỏi dựa trên grade hoặc tiêu đề khóa học / bài giảng
 */
const getQuestionGrade = (item: PublicDiscussionItem): GradeTab =>
  inferCourseGrade(
    item.courseGrade,
    `${item.courseTitle || ''} ${item.lessonTitle || ''}`,
  );

interface QAReplyFormProps {
  isSubmitting: boolean;
  onSubmit: (text: string) => Promise<boolean>;
}

const QAReplyForm: React.FC<QAReplyFormProps> = React.memo(({ isSubmitting, onSubmit }) => {
  const [draft, setDraft] = useState('');

  const handleTriggerSubmit = async () => {
    const ok = await onSubmit(draft);
    if (ok) {
      setDraft('');
    }
  };

  return (
    <div className="tku-qa-reply-form">
      <input
        type="text"
        placeholder="Nhập câu trả lời hoặc góp ý của bạn..."
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing && !isSubmitting) {
            void handleTriggerSubmit();
          }
        }}
        className="tku-qa-reply-input"
      />
      <button
        type="button"
        onClick={() => void handleTriggerSubmit()}
        disabled={isSubmitting}
        className="tku-qa-reply-submit-btn"
      >
        {isSubmitting ? <Loader2 size={14} className="tku-spin" /> : <Send size={14} />}
        <span>Gửi</span>
      </button>
    </div>
  );
});
QAReplyForm.displayName = 'QAReplyForm';

export const QAPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();

  // Danh sách toàn bộ câu hỏi thật từ API (khởi tạo ngay từ cache nếu đã có)
  const [allQuestions, setAllQuestions] = useState<PublicDiscussionItem[]>(
    () => courseService.peekPublicDiscussions()?.questions || [],
  );
  const [isLoading, setIsLoading] = useState<boolean>(
    () => !courseService.peekPublicDiscussions(),
  );

  // Bộ lọc khối lớp & trạng thái
  const [activeTab, setActiveTab] = useState<GradeTab>('all');
  const [subFilter, setSubFilter] = useState<SubFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Expand discussion threads & reply submission state
  const [expandedQuestionId, setExpandedQuestionId] = useState<string | null>(null);
  const [submittingReply, setSubmittingReply] = useState<Record<string, boolean>>({});

  // Ask Question Modal State
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [availableCourses, setAvailableCourses] = useState<PublicCourseItem[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<string>('');
  const [courseDetail, setCourseDetail] = useState<PublicCourseDetailResponse | null>(null);
  const [selectedLessonId, setSelectedLessonId] = useState<string>('');
  const [questionContent, setQuestionContent] = useState<string>('');
  const [videoTimestampInput, setVideoTimestampInput] = useState<string>('');
  const [isSubmittingQuestion, setIsSubmittingQuestion] = useState<boolean>(false);
  const [isLoadingLessons, setIsLoadingLessons] = useState<boolean>(false);

  const isMountedRef = useRef<boolean>(true);
  const courseDetailReqRef = useRef<number>(0);

  useEffect(() => {
    window.scrollTo(0, 0);
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!isModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmittingQuestion) {
        setIsModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isModalOpen, isSubmittingQuestion]);

  const applyDiscussionsFromApi = useCallback(
    (forceRefresh: boolean, isCancelled?: () => boolean) =>
      courseService
        .getPublicDiscussions(undefined, { forceRefresh })
        .then((res) => {
          if (isCancelled?.() || !isMountedRef.current) return;
          setAllQuestions(res?.questions || []);
        })
        .catch(() => {
          if (isCancelled?.() || !isMountedRef.current) return;
          toast.error('Không thể tải danh sách câu hỏi thảo luận.');
        })
        .finally(() => {
          if (!isCancelled?.() && isMountedRef.current) {
            setIsLoading(false);
          }
        }),
    [],
  );

  // Fetch toàn bộ câu hỏi từ API khi reload sau thao tác gửi câu hỏi
  const loadDiscussions = useCallback(async () => {
    setIsLoading(true);
    await applyDiscussionsFromApi(true);
  }, [applyDiscussionsFromApi]);

  useEffect(() => {
    let isMounted = true;
    void applyDiscussionsFromApi(false, () => !isMounted);
    return () => {
      isMounted = false;
    };
  }, [applyDiscussionsFromApi]);

  // Chuẩn hóa 1 lượt duy nhất: grade, badge, initials, searchText, stats & tabCounts
  const { preparedQuestions, stats, tabCounts } = useMemo(() => {
    const counts: Record<GradeTab, number> = {
      all: allQuestions.length,
      exam: 0,
      '12': 0,
      '11': 0,
      '10': 0,
      other: 0,
    };
    let answeredCount = 0;
    const prepared: Array<{
      question: PublicDiscussionItem;
      grade: GradeTab;
      gradeInfo: { label: string; className: string };
      searchText: string;
      initials: string;
      formattedTime: string;
      lessonTargetUrl: string;
    }> = [];

    for (const question of allQuestions) {
      const grade = getQuestionGrade(question);
      counts[grade] += 1;
      if (question.replyCount > 0) answeredCount += 1;

      const searchText = [
        question.content,
        question.user?.fullName,
        question.courseTitle,
        question.lessonTitle,
      ]
        .filter(Boolean)
        .join('\n')
        .toLowerCase();

      prepared.push({
        question,
        grade,
        gradeInfo: getGradeBadgeInfo(grade),
        searchText,
        initials: getInitials(question.user?.fullName),
        formattedTime: formatRelativeTime(question.createdAt),
        lessonTargetUrl: `/courses/${question.courseId}/learn/${question.lessonId}`,
      });
    }

    return {
      preparedQuestions: prepared,
      stats: {
        totalQuestions: allQuestions.length,
        answeredCount,
        waitingCount: allQuestions.length - answeredCount,
      },
      tabCounts: counts,
    };
  }, [allQuestions]);

  // Tùy chọn khối lớp / chuyên đề cho CustomSelect (đồng bộ chuẩn LessonsPage)
  const gradeSelectOptions = useMemo<CustomSelectOption[]>(
    () =>
      GRADE_TABS.map((tab) => ({
        value: tab.key,
        label: `${tab.label} (${tabCounts[tab.key] ?? 0})`,
      })),
    [tabCounts],
  );

  const effectiveSubFilter: SubFilter =
    !isAuthenticated && subFilter === 'MY_QUESTIONS' ? 'ALL' : subFilter;
  const trimmedSearch = searchQuery.trim();

  const hasActiveFilter = Boolean(
    activeTab !== 'all' || effectiveSubFilter !== 'ALL' || trimmedSearch,
  );

  const handleResetFilters = useCallback(() => {
    setActiveTab('all');
    setSubFilter('ALL');
    setSearchQuery('');
  }, []);

  // Bộ đếm số lượng cho các chip lọc trạng thái theo khối lớp hiện tại (1 lượt duyệt)
  const subFilterCounts = useMemo<Record<SubFilter, number>>(() => {
    let all = 0;
    let answered = 0;
    let waiting = 0;
    let mine = 0;

    for (const entry of preparedQuestions) {
      if (activeTab !== 'all' && entry.grade !== activeTab) continue;
      all += 1;
      if (entry.question.replyCount > 0) answered += 1;
      else waiting += 1;
      if (user && entry.question.userId === user.id) mine += 1;
    }

    return {
      ALL: all,
      ANSWERED: answered,
      WAITING: waiting,
      MY_QUESTIONS: mine,
    };
  }, [preparedQuestions, activeTab, user]);

  // Danh sách câu hỏi sau khi lọc qua khối lớp, sub-filter và từ khóa
  const filteredQuestions = useMemo(() => {
    const q = trimmedSearch.toLowerCase();

    return preparedQuestions.filter(({ question, grade, searchText }) => {
      if (activeTab !== 'all' && grade !== activeTab) return false;
      if (effectiveSubFilter === 'ANSWERED' && question.replyCount === 0) return false;
      if (effectiveSubFilter === 'WAITING' && question.replyCount > 0) return false;
      if (effectiveSubFilter === 'MY_QUESTIONS' && (!user || question.userId !== user.id)) {
        return false;
      }
      if (q && !searchText.includes(q)) return false;

      return true;
    });
  }, [preparedQuestions, activeTab, effectiveSubFilter, trimmedSearch, user]);

  // Toggle discussion expansion
  const toggleDiscussion = useCallback((questionId: string) => {
    setExpandedQuestionId((prev) => (prev === questionId ? null : questionId));
  }, []);

  // Submit reply to a question
  const handleSendReply = useCallback(
    async (question: PublicDiscussionItem, rawText: string): Promise<boolean> => {
      const text = rawText.trim();
      if (!text) {
        toast.warning('Vui lòng nhập nội dung phản hồi thảo luận.');
        return false;
      }

      if (!isAuthenticated) {
        toast.info('Vui lòng đăng nhập tài khoản để tham gia thảo luận.');
        navigate('/login?redirect=/qa');
        return false;
      }

      setSubmittingReply((prev) => ({ ...prev, [question.id]: true }));
      try {
        const createdComment = await courseService.createLessonComment(
          question.courseId,
          question.lessonId,
          {
            content: text,
            parentId: question.id,
          },
        );
        if (!isMountedRef.current) return false;

        const isTeacherOrAdmin = user?.role === 'TEACHER' || user?.role === 'ADMIN';
        const nowIso = new Date().toISOString();
        setAllQuestions((prevList) =>
          prevList.map((item) => {
            if (item.id !== question.id) return item;
            const newReply = {
              id: createdComment.id || `reply-${Date.now()}`,
              content: text,
              isPinned: false,
              createdAt: nowIso,
              updatedAt: nowIso,
              userId: user?.id || '',
              user: {
                id: user?.id || '',
                fullName: user?.fullName || 'Học sinh',
                avatarUrl: user?.avatarUrl,
                role: (user?.role as 'STUDENT' | 'TEACHER' | 'ADMIN') || 'STUDENT',
              },
            };
            return {
              ...item,
              replyCount: item.replyCount + 1,
              hasTeacherReply: item.hasTeacherReply || isTeacherOrAdmin,
              replies: [...(item.replies || []), newReply],
            };
          }),
        );

        toast.success('Đã gửi phản hồi thảo luận thành công!');
        return true;
      } catch (err: unknown) {
        if (isMountedRef.current) {
          const msg = err instanceof Error ? err.message : 'Không thể gửi phản hồi.';
          toast.error(msg);
        }
        return false;
      } finally {
        if (isMountedRef.current) {
          setSubmittingReply((prev) => ({ ...prev, [question.id]: false }));
        }
      }
    },
    [isAuthenticated, navigate, user],
  );

  // Load Course Lessons (guard against race condition when switching course quickly)
  const loadCourseDetail = useCallback(async (courseId: string) => {
    const reqId = ++courseDetailReqRef.current;
    setIsLoadingLessons(true);
    try {
      const detail = await courseService.getPublicCourseById(courseId);
      if (!isMountedRef.current || reqId !== courseDetailReqRef.current) return;
      setCourseDetail(detail);

      const firstLesson = detail.chapters?.flatMap((ch) => ch.lessons || [])[0];
      setSelectedLessonId(firstLesson ? firstLesson.id : '');
    } catch {
      if (isMountedRef.current && reqId === courseDetailReqRef.current) {
        toast.error('Không thể tải danh mục bài học của khóa này.');
      }
    } finally {
      if (isMountedRef.current && reqId === courseDetailReqRef.current) {
        setIsLoadingLessons(false);
      }
    }
  }, []);

  // Open Ask Question Modal & load active courses
  const handleOpenAskModal = useCallback(async () => {
    if (!isAuthenticated) {
      toast.info('Vui lòng đăng nhập để đặt câu hỏi học tập.');
      navigate('/login?redirect=/qa');
      return;
    }

    setIsModalOpen(true);
    try {
      const res = await courseService.getPublicCourses();
      if (!isMountedRef.current) return;
      const courses = res?.courses || [];
      setAvailableCourses(courses);

      if (courses.length > 0) {
        setSelectedCourseId(courses[0].id);
        void loadCourseDetail(courses[0].id);
      }
    } catch {
      if (isMountedRef.current) {
        toast.error('Không thể tải danh sách khóa học.');
      }
    }
  }, [isAuthenticated, navigate, loadCourseDetail]);

  const handleCourseChange = useCallback(
    (e: React.ChangeEvent<HTMLSelectElement>) => {
      const courseId = e.target.value;
      setSelectedCourseId(courseId);
      void loadCourseDetail(courseId);
    },
    [loadCourseDetail],
  );

  // Submit new Question
  const handleCreateQuestion = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!selectedCourseId) {
        toast.warning('Vui lòng chọn khóa học liên quan.');
        return;
      }
      if (!selectedLessonId) {
        toast.warning('Vui lòng chọn bài giảng cụ thể để đặt câu hỏi.');
        return;
      }
      if (!questionContent.trim()) {
        toast.warning('Vui lòng nhập nội dung câu hỏi thắc mắc.');
        return;
      }

      const timestampSec = parseVideoTimestamp(videoTimestampInput);

      setIsSubmittingQuestion(true);
      try {
        await courseService.createLessonComment(selectedCourseId, selectedLessonId, {
          content: questionContent.trim(),
          videoTimestamp: timestampSec,
        });
        if (!isMountedRef.current) return;

        toast.success('Đã đăng câu hỏi thành công! Giảng viên và cộng đồng sẽ sớm giải đáp.');
        setIsModalOpen(false);
        setQuestionContent('');
        setVideoTimestampInput('');

        await loadDiscussions();
      } catch (err: unknown) {
        if (isMountedRef.current) {
          const msg = err instanceof Error ? err.message : 'Không thể đăng câu hỏi.';
          toast.error(msg);
        }
      } finally {
        if (isMountedRef.current) {
          setIsSubmittingQuestion(false);
        }
      }
    },
    [selectedCourseId, selectedLessonId, questionContent, videoTimestampInput, loadDiscussions],
  );

  // Toggle Pin reply (Teacher / Admin)
  const handleTogglePin = useCallback(
    async (question: PublicDiscussionItem, replyId: string) => {
      try {
        await courseService.togglePinComment(question.courseId, question.lessonId, replyId);
        if (!isMountedRef.current) return;
        setAllQuestions((prevList) =>
          prevList.map((item) =>
            item.id === question.id
              ? {
                  ...item,
                  replies: item.replies.map((r) =>
                    r.id === replyId ? { ...r, isPinned: !r.isPinned } : r,
                  ),
                }
              : item,
          ),
        );
        toast.success('Đã cập nhật trạng thái ghim câu trả lời!');
      } catch (err: unknown) {
        if (isMountedRef.current) {
          const msg = err instanceof Error ? err.message : 'Không thể thao tác.';
          toast.error(msg);
        }
      }
    },
    [],
  );

  // Delete reply (Author / Admin)
  const handleDeleteReply = useCallback(
    async (question: PublicDiscussionItem, replyId: string) => {
      if (!window.confirm('Bạn có chắc chắn muốn xóa phản hồi này không?')) return;

      try {
        await courseService.deleteLessonComment(question.courseId, question.lessonId, replyId);
        if (!isMountedRef.current) return;
        setAllQuestions((prevList) =>
          prevList.map((item) => {
            if (item.id !== question.id) return item;
            const remainingReplies = item.replies.filter((r) => r.id !== replyId);
            const hasTeacherReply = remainingReplies.some(
              (r) => r.user?.role === 'TEACHER' || r.user?.role === 'ADMIN',
            );
            return {
              ...item,
              replyCount: Math.max(0, item.replyCount - 1),
              hasTeacherReply,
              replies: remainingReplies,
            };
          }),
        );
        toast.success('Đã xóa phản hồi thảo luận thành công.');
      } catch (err: unknown) {
        if (isMountedRef.current) {
          const msg = err instanceof Error ? err.message : 'Không thể xóa phản hồi.';
          toast.error(msg);
        }
      }
    },
    [],
  );

  const visibleStatusChips = useMemo(
    () => STATUS_CHIPS.filter((chip) => !chip.requiresAuth || isAuthenticated),
    [isAuthenticated],
  );

  const heroStats = useMemo(
    () => [
      {
        tone: 'blue',
        Icon: MessageSquare,
        num: isLoading ? '...' : stats.totalQuestions,
        lbl: 'Tổng câu hỏi',
      },
      {
        tone: 'emerald',
        Icon: ShieldCheck,
        num: isLoading ? '...' : stats.answeredCount,
        lbl: 'Đã có lời giải',
      },
      {
        tone: 'amber',
        Icon: Clock,
        num: isLoading ? '...' : stats.waitingCount,
        lbl: 'Chờ giải đáp',
      },
      {
        tone: 'purple',
        Icon: Award,
        num: '24/7',
        lbl: 'Hỗ trợ chuyên môn',
      },
    ],
    [isLoading, stats],
  );

  const modalCourseOptions = useMemo(
    () =>
      availableCourses.map((c) => ({
        id: c.id,
        label: `${c.title} (${getGradeBadgeInfo((c.grade as GradeTab) || 'other').label})`,
      })),
    [availableCourses],
  );

  const modalLessonOptions = useMemo(
    () =>
      courseDetail?.chapters?.flatMap((ch) =>
        (ch.lessons || []).map((ls) => ({
          id: ls.id,
          label: `${ch.title} - ${ls.title}`,
        })),
      ) || [],
    [courseDetail],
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
              <span className="tku-hero-breadcrumb-current">Hỏi đáp học tập</span>
            </nav>

            <div className="tku-courses-hub-hero__grid">
              {/* Cột Trái: Tiêu đề & Thông tin học thuật */}
              <div className="tku-courses-hub-hero__main">
                <div className="tku-courses-hub-hero__tag-wrap">
                  <span className="tku-courses-hub-hero__tag">
                    <Sparkles size={14} />
                    <span>Hệ thống Hỏi đáp & Giải đáp Thắc mắc TKU</span>
                  </span>
                  <span className="tku-courses-hub-hero__subtag">
                    Học tập tương tác 24/7
                  </span>
                </div>

                <h1 className="tku-courses-hub-hero__title">
                  Hỏi đáp & Giải đáp Thắc mắc Bài giảng
                </h1>

                <p className="tku-courses-hub-hero__desc">
                  Không gian kết nối giữa Học sinh và Giảng viên TKU E-Learning. Đặt câu hỏi thắc mắc trực tiếp theo từng bài giảng, thảo luận bản chất hóa học và nhận giải đáp chuẩn mực từ ban chuyên môn.
                </p>
              </div>

              {/* Cột Phải: 4 Thẻ Thống Kê Dữ Liệu Thật Glassmorphism */}
              <div className="tku-courses-hub-stats-grid">
                {heroStats.map(({ tone, Icon, num, lbl }) => (
                  <div key={lbl} className="tku-hub-glass-card">
                    <div className={`tku-hub-glass-card__icon tku-hub-glass-card__icon--${tone}`}>
                      <Icon size={20} />
                    </div>
                    <div className="tku-hub-glass-card__content">
                      <span className="tku-hub-glass-card__num">{num}</span>
                      <span className="tku-hub-glass-card__lbl">{lbl}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================
            2. TOOLBAR: TÌM KIẾM, LỌC KHỐI LỚP & TRẠNG THÁI (ĐỒNG BỘ TKU HUB)
            ================================================================ */}
        <div className="tku-container tku-courses-hub-container">
          {/* Unified Toolbar Card (Đồng bộ LessonsPage & StudentNotificationsPage) */}
          <div className="tku-qa-toolbar-card">
            <div className="tku-qa-toolbar-top">
              {/* Search Input */}
              <div className="tku-qa-search-wrap">
                <Search size={16} className="tku-qa-search-icon" aria-hidden="true" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm kiếm câu hỏi theo nội dung, bài học, khóa học hoặc người hỏi..."
                  className="tku-qa-search-input"
                  aria-label="Tìm kiếm câu hỏi"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="tku-qa-search-clear"
                    aria-label="Xóa từ khóa tìm kiếm"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              {/* Grade Filter Dropdown + Primary Ask Question Button */}
              <div className="tku-qa-toolbar-actions">
                <CustomSelect
                  value={activeTab}
                  onChange={(val) => setActiveTab(val as GradeTab)}
                  options={gradeSelectOptions}
                  icon={<GraduationCap size={15} />}
                  ariaLabel="Lọc câu hỏi theo khối lớp"
                  className="tku-qa-grade-select"
                />

                <button
                  type="button"
                  onClick={handleOpenAskModal}
                  className="tku-qa-ask-btn"
                >
                  <Plus size={16} />
                  <span>Đặt câu hỏi học tập</span>
                </button>
              </div>
            </div>

            {/* Sub-Controls Row: Status Filters & Summary Count */}
            <div className="tku-qa-control-row">
              <div className="tku-qa-sub-filters" role="tablist" aria-label="Lọc câu hỏi theo trạng thái">
                {visibleStatusChips.map(({ key, label, Icon }) => {
                  const isActive = effectiveSubFilter === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setSubFilter(key)}
                      className={`tku-qa-filter-chip ${isActive ? 'is-active' : ''}`}
                    >
                      <Icon size={14} />
                      <span>{label}</span>
                      <span className="tku-qa-chip-count">{subFilterCounts[key]}</span>
                    </button>
                  );
                })}
              </div>

              <div className="tku-qa-control-right">
                {hasActiveFilter && (
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="tku-qa-reset-btn"
                  >
                    <RotateCcw size={13} />
                    <span>Đặt lại</span>
                  </button>
                )}
                <span className="tku-qa-summary-count">
                  {filteredQuestions.length} câu hỏi phù hợp
                </span>
              </div>
            </div>
          </div>

          {/* Search Result Feedback Bar */}
          {trimmedSearch && (
            <div className="tku-courses-search-result-bar">
              <div className="tku-courses-search-result-left">
                <Search size={18} className="tku-courses-search-result-icon" />
                <span>Kết quả tìm kiếm cho: <strong>"{trimmedSearch}"</strong></span>
                <span className="tku-courses-search-result-count">{filteredQuestions.length} câu hỏi</span>
              </div>
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="tku-courses-search-result-clear-btn"
              >
                <X size={14} />
                <span>Xóa tìm kiếm</span>
              </button>
            </div>
          )}

          {/* ================================================================
              3. DANH SÁCH CÂU HỎI THẢO LUẬN (REAL DATABASE DATA ONLY)
              ================================================================ */}
          {isLoading ? (
            /* Loading Skeletons */
            <div className="tku-qa-cards-list">
              {[1, 2, 3].map((n) => (
                <div key={n} className="tku-qa-card tku-qa-skeleton-card">
                  <div className="tku-qa-skeleton-row">
                    <div className="tku-qa-skeleton-avatar" />
                    <div className="tku-qa-skeleton-meta">
                      <div className="tku-qa-skeleton-line tku-qa-skeleton-line--title" />
                      <div className="tku-qa-skeleton-line tku-qa-skeleton-line--sub" />
                    </div>
                  </div>
                  <div className="tku-qa-skeleton-line tku-qa-skeleton-line--body" />
                  <div className="tku-qa-skeleton-line tku-qa-skeleton-line--body-short" />
                </div>
              ))}
            </div>
          ) : filteredQuestions.length > 0 ? (
            <div className="tku-qa-cards-list">
              {filteredQuestions.map(
                ({ question, gradeInfo, initials, formattedTime, lessonTargetUrl }) => {
                  const isExpanded = expandedQuestionId === question.id;
                  const authorRole = question.user?.role || 'STUDENT';
                  const isAuthorTeacher = authorRole === 'TEACHER';
                  const isAuthorAdmin = authorRole === 'ADMIN';

                  return (
                    <article
                      key={question.id}
                      className={`tku-qa-card ${question.isPinned ? 'is-pinned' : ''} ${
                        question.hasTeacherReply ? 'is-teacher-answered' : ''
                      }`}
                    >
                      {/* Header: Author & Status Pills */}
                      <div className="tku-qa-card__head">
                        <div className="tku-qa-card__author">
                          <div className="tku-qa-card__avatar">
                            {question.user?.avatarUrl ? (
                              <img src={question.user.avatarUrl} alt={question.user.fullName} />
                            ) : (
                              <span>{initials}</span>
                            )}
                          </div>
                          <div className="tku-qa-card__author-info">
                            <div className="tku-qa-card__author-row">
                              <span className="tku-qa-card__author-name">
                                {question.user?.fullName || 'Học sinh'}
                              </span>

                              {isAuthorTeacher && (
                                <span className="tku-qa-role-badge tku-qa-role-badge--teacher">
                                  Giảng viên TKU
                                </span>
                              )}
                              {isAuthorAdmin && (
                                <span className="tku-qa-role-badge tku-qa-role-badge--admin">
                                  Quản trị viên
                                </span>
                              )}
                              {!isAuthorTeacher && !isAuthorAdmin && (
                                <span className="tku-qa-role-badge tku-qa-role-badge--student">
                                  Học sinh
                                </span>
                              )}
                              {user?.id === question.userId && (
                                <span className="tku-qa-role-badge tku-qa-role-badge--mine">
                                  Của bạn
                                </span>
                              )}
                            </div>

                            <div className="tku-qa-card__author-meta">
                              <Clock size={12} aria-hidden="true" />
                              <span>{formattedTime}</span>
                            </div>
                          </div>
                        </div>

                      <div className="tku-qa-card__badges">
                        <span className={`tku-qa-grade-pill ${gradeInfo.className}`}>
                          {gradeInfo.label}
                        </span>

                        {/* Video Timestamp if attached */}
                        {typeof question.videoTimestamp === 'number' &&
                          Number.isFinite(question.videoTimestamp) &&
                          question.videoTimestamp >= 0 && (
                          <span className="tku-qa-timestamp-pill" title="Mốc thời gian trong video bài giảng">
                            <Play size={10} fill="currentColor" aria-hidden="true" />
                            <span>Mốc {formatVideoTime(question.videoTimestamp)}</span>
                          </span>
                        )}

                        {/* Pinned Badge */}
                        {question.isPinned && (
                          <span className="tku-qa-pin-badge">
                            <Pin size={12} />
                            <span>Đã ghim</span>
                          </span>
                        )}

                        {/* Answered / Waiting Status */}
                        {question.hasTeacherReply ? (
                          <span className="tku-qa-status-pill tku-qa-status-pill--answered">
                            <CheckCircle2 size={13} />
                            <span>Đã có lời giải GV</span>
                          </span>
                        ) : question.replyCount > 0 ? (
                          <span className="tku-qa-status-pill tku-qa-status-pill--answered">
                            <CheckCircle2 size={13} />
                            <span>{question.replyCount} câu trả lời</span>
                          </span>
                        ) : (
                          <span className="tku-qa-status-pill tku-qa-status-pill--pending">
                            <Clock size={13} />
                            <span>Chờ giải đáp</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Course & Lesson Context Strip */}
                    <Link
                      to={lessonTargetUrl}
                      className="tku-qa-card__context"
                      title={`Mở bài học: ${question.courseTitle} — ${question.lessonTitle}`}
                    >
                      <span className="tku-qa-card__context-course-pill">
                        <BookOpen size={12} className="tku-qa-card__context-icon" />
                        <span className="tku-qa-card__context-course">{question.courseTitle}</span>
                      </span>
                      <span className="tku-qa-card__context-lesson">{question.lessonTitle}</span>
                      <ChevronRight size={14} className="tku-qa-card__context-arrow" />
                    </Link>

                    {/* Question Content Body */}
                    <div className="tku-qa-card__content">
                      <MathText content={question.content} />
                    </div>

                    {/* Card Footer: Metadata & Actions */}
                    <div className="tku-qa-card__footer">
                      <div className="tku-qa-card__meta-left">
                        {question.hasTeacherReply ? (
                          <span className="tku-qa-card__meta-item tku-qa-card__meta-item--teacher">
                            <GraduationCap size={14} />
                            <span>Giảng viên đã giải đáp • {question.replyCount} thảo luận</span>
                          </span>
                        ) : question.replyCount > 0 ? (
                          <span className="tku-qa-card__meta-item">
                            <MessageSquare size={14} />
                            <span>{question.replyCount} thảo luận từ cộng đồng</span>
                          </span>
                        ) : (
                          <span className="tku-qa-card__meta-item">
                            <Clock size={14} />
                            <span>Đang chờ Giảng viên &amp; cộng đồng giải đáp</span>
                          </span>
                        )}
                      </div>

                      <div className="tku-qa-card__actions-right">
                        <Link
                          to={lessonTargetUrl}
                          className="tku-qa-card__learn-btn"
                          title="Vào bài giảng để xem video và làm bài tập"
                        >
                          <span>Vào bài học</span>
                          <ExternalLink size={13} />
                        </Link>

                        <button
                          type="button"
                          onClick={() => toggleDiscussion(question.id)}
                          className={`tku-qa-card__toggle-btn ${isExpanded ? 'is-expanded' : ''}`}
                        >
                          <MessageCircle size={15} />
                          <span>
                            {isExpanded
                              ? 'Thu gọn'
                              : question.replyCount > 0
                              ? `Xem thảo luận (${question.replyCount})`
                              : user?.id === question.userId
                              ? 'Mở thảo luận'
                              : 'Trả lời câu hỏi'}
                          </span>
                          {isExpanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                        </button>
                      </div>
                    </div>

                    {/* Expanded Discussion Thread */}
                    {isExpanded && (
                      <div className="tku-qa-discussion-wrap">
                        {question.replies && question.replies.length > 0 ? (
                          <div className="tku-qa-replies-list">
                            {question.replies.map((reply) => {
                              const rRole = reply.user?.role || 'STUDENT';
                              const isReplyTeacher = rRole === 'TEACHER' || rRole === 'ADMIN';
                              const isMyReply = user?.id === reply.userId;
                              const canPin = user?.role === 'TEACHER' || user?.role === 'ADMIN';
                              const canDelete = isMyReply || user?.role === 'ADMIN';
                              const canManage = canPin || canDelete;

                              return (
                                <div
                                  key={reply.id}
                                  className={`tku-qa-reply-item ${isReplyTeacher ? 'tku-qa-reply-item--teacher' : ''} ${reply.isPinned ? 'tku-qa-reply-item--pinned' : ''}`}
                                >
                                  <div className="tku-qa-reply-head">
                                    <div className="tku-qa-reply-author-wrap">
                                      <div className="tku-qa-reply-avatar">
                                        {reply.user?.avatarUrl ? (
                                          <img src={reply.user.avatarUrl} alt={reply.user.fullName} />
                                        ) : (
                                          <span>{getInitials(reply.user?.fullName)}</span>
                                        )}
                                      </div>
                                      <span className="tku-qa-reply-author">
                                        {reply.user?.fullName || 'Người dùng'}
                                      </span>

                                      {isReplyTeacher && (
                                        <span className="tku-qa-role-badge tku-qa-role-badge--teacher">
                                          Giảng viên TKU
                                        </span>
                                      )}

                                      {reply.isPinned && (
                                        <span className="tku-qa-pin-badge">
                                          <Pin size={11} />
                                          <span>Lời giải chuẩn</span>
                                        </span>
                                      )}
                                    </div>

                                    <span className="tku-qa-reply-time">
                                      {formatRelativeTime(reply.createdAt)}
                                    </span>
                                  </div>

                                  <div className="tku-qa-reply-body">
                                    <MathText content={reply.content} />
                                  </div>

                                  {canManage && (
                                    <div className="tku-qa-reply-actions">
                                      {canPin && (
                                        <button
                                          type="button"
                                          onClick={() => handleTogglePin(question, reply.id)}
                                          className="tku-qa-reply-action-btn"
                                          title={reply.isPinned ? 'Bỏ ghim lời giải' : 'Ghim làm lời giải chuẩn'}
                                        >
                                          <Pin size={12} />
                                          <span>{reply.isPinned ? 'Bỏ ghim' : 'Ghim chuẩn'}</span>
                                        </button>
                                      )}

                                      {canDelete && (
                                        <button
                                          type="button"
                                          onClick={() => handleDeleteReply(question, reply.id)}
                                          className="tku-qa-reply-action-btn"
                                          title="Xóa phản hồi này"
                                        >
                                          <Trash2 size={12} />
                                          <span>Xóa</span>
                                        </button>
                                      )}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          <div className="tku-qa-replies-empty">
                            Chưa có câu trả lời nào. Hãy là người đầu tiên chia sẻ lời giải hoặc đóng góp ý kiến!
                          </div>
                        )}

                        {/* Reply Input Form */}
                        <QAReplyForm
                          isSubmitting={Boolean(submittingReply[question.id])}
                          onSubmit={(text) => handleSendReply(question, text)}
                        />
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          ) : (
            /* Elegant Empty State When 0 Discussions in Active Tab / Filter */
            <div className="tku-qa-empty-state">
              <div className="tku-qa-empty-icon">
                <HelpCircle size={32} />
              </div>
              <h3 className="tku-qa-empty-title">
                {trimmedSearch
                  ? 'Không tìm thấy câu hỏi thảo luận phù hợp'
                  : activeTab !== 'all'
                  ? `Chưa có câu hỏi nào trong danh mục ${GRADE_TAB_LABELS[activeTab]}`
                  : 'Hiện chưa có câu hỏi thảo luận nào'}
              </h3>
              <p className="tku-qa-empty-desc">
                {trimmedSearch
                  ? `Không có câu hỏi nào khớp với từ khóa "${trimmedSearch}". Hãy thử tìm kiếm với cụm từ khác hoặc đặt câu hỏi mới.`
                  : activeTab !== 'all'
                  ? `Chuyên mục ${GRADE_TAB_LABELS[activeTab]} hiện chưa có câu hỏi nào. Bạn có thể chuyển sang bộ lọc khác hoặc đặt câu hỏi mới ngay tại đây!`
                  : 'Chưa có câu hỏi nào trong hệ thống. Hãy là người đầu tiên đặt câu hỏi để Giảng viên TKU và cộng đồng học sinh cùng trao đổi, giải đáp!'}
              </p>
              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="tku-qa-empty-reset-btn"
                >
                  <RotateCcw size={14} />
                  <span>Đặt lại bộ lọc</span>
                </button>
              )}
            </div>
          )}

          {/* ================================================================
              4. KHỐI QUY CHUẨN GIẢI ĐÁP HỌC THUẬT TKU
              ================================================================ */}
          <section className="tku-qa-guidelines-card">
            <div className="tku-qa-guidelines-head">
              <div className="tku-qa-guidelines-icon">
                <GraduationCap size={22} />
              </div>
              <div className="tku-qa-guidelines-head-info">
                <h3 className="tku-qa-guidelines-title">Quy chuẩn Hỏi đáp & Hỗ trợ Học thuật TKU</h3>
                <p className="tku-qa-guidelines-subtitle">
                  Đội ngũ Giảng viên và Trợ lý học tập TKU cam kết đồng hành cùng học sinh với các nguyên tắc chuẩn mực:
                </p>
              </div>
            </div>

            <div className="tku-qa-advice-grid">
              <div className="tku-qa-advice-box">
                <div className="tku-qa-advice-box__target tku-qa-advice-box__target--blue">
                  <CheckCircle2 size={16} />
                  <span>Giải đáp bản chất hóa học</span>
                </div>
                <p className="tku-qa-advice-box__text">
                  Không chỉ đưa ra đáp án thuần túy mà phân tích chi tiết cơ chế phản ứng, bản chất hiện tượng và chỉ rõ các bẫy thường gặp.
                </p>
              </div>

              <div className="tku-qa-advice-box">
                <div className="tku-qa-advice-box__target tku-qa-advice-box__target--amber">
                  <Clock size={16} />
                  <span>Tương tác nhanh chóng</span>
                </div>
                <p className="tku-qa-advice-box__text">
                  Các câu hỏi trong giờ học hoặc trước kỳ thi luôn được thầy cô và ban chuyên môn phản hồi hỗ trợ kịp thời.
                </p>
              </div>

              <div className="tku-qa-advice-box">
                <div className="tku-qa-advice-box__target tku-qa-advice-box__target--emerald">
                  <ShieldCheck size={16} />
                  <span>Ghim lời giải chuẩn xác</span>
                </div>
                <p className="tku-qa-advice-box__text">
                  Mỗi câu hỏi hay đều được ghim lời giải chuẩn mực từ Giảng viên làm tư liệu học tập dùng chung cho toàn bộ học sinh.
                </p>
              </div>
            </div>
          </section>
        </div>
      </main>

      {/* ================================================================
          MODAL: ĐẶT CÂU HỎI HỌC THUẬT MỚI (CHỌN KHÓA HỌC & BÀI HỌC THẬT)
          ================================================================ */}
      {isModalOpen && (
        <div
          className="tku-qa-modal-backdrop"
          onClick={() => {
            if (!isSubmittingQuestion) setIsModalOpen(false);
          }}
        >
          <div
            className="tku-qa-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="qa-ask-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="tku-qa-modal__head">
              <h3 id="qa-ask-modal-title" className="tku-qa-modal__title">
                Đặt câu hỏi học tập mới
              </h3>
              <button
                type="button"
                onClick={() => {
                  if (!isSubmittingQuestion) setIsModalOpen(false);
                }}
                disabled={isSubmittingQuestion}
                className="tku-qa-modal__close-btn"
                aria-label="Đóng cửa sổ"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleCreateQuestion}>
              {/* Chọn khóa học */}
              <div className="tku-qa-form-group">
                <label htmlFor="qa-course-select" className="tku-qa-form-label">
                  Chọn khóa học liên quan *
                </label>
                <select
                  id="qa-course-select"
                  value={selectedCourseId}
                  onChange={handleCourseChange}
                  className="tku-qa-form-select"
                  required
                >
                  {modalCourseOptions.length === 0 ? (
                    <option value="">Đang tải danh sách khóa học...</option>
                  ) : (
                    modalCourseOptions.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))
                  )}
                </select>
              </div>

              {/* Chọn bài giảng */}
              <div className="tku-qa-form-group">
                <label htmlFor="qa-lesson-select" className="tku-qa-form-label">
                  Chọn bài giảng / chuyên đề *
                </label>
                {isLoadingLessons ? (
                  <div className="tku-qa-form-loading">
                    Đang tải danh mục bài giảng...
                  </div>
                ) : (
                  <select
                    id="qa-lesson-select"
                    value={selectedLessonId}
                    onChange={(e) => setSelectedLessonId(e.target.value)}
                    className="tku-qa-form-select"
                    required
                  >
                    {modalLessonOptions.length === 0 ? (
                      <option value="">Khóa học chưa có bài giảng</option>
                    ) : (
                      modalLessonOptions.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))
                    )}
                  </select>
                )}
              </div>

              {/* Mốc thời gian video nếu có */}
              <div className="tku-qa-form-group">
                <label htmlFor="qa-video-timestamp" className="tku-qa-form-label">
                  Mốc thời gian video (Tùy chọn)
                </label>
                <input
                  id="qa-video-timestamp"
                  type="text"
                  placeholder="Ví dụ: 05:24 hoặc 324 (giây)"
                  value={videoTimestampInput}
                  onChange={(e) => setVideoTimestampInput(e.target.value)}
                  className="tku-qa-form-input"
                />
                <p className="tku-qa-form-hint">
                  Nếu bạn thắc mắc ở một đoạn cụ thể trong bài giảng, hãy điền mốc phút:giây để Giảng viên dễ đối chiếu.
                </p>
              </div>

              {/* Nội dung câu hỏi chi tiết */}
              <div className="tku-qa-form-group">
                <label htmlFor="qa-question-content" className="tku-qa-form-label">
                  Nội dung câu hỏi thắc mắc *
                </label>
                <textarea
                  id="qa-question-content"
                  placeholder="Nhập chi tiết câu hỏi, dữ kiện bài tập hoặc phần kiến thức bạn chưa hiểu rõ..."
                  value={questionContent}
                  onChange={(e) => setQuestionContent(e.target.value)}
                  className="tku-qa-form-textarea"
                  required
                />
              </div>

              <div className="tku-qa-modal__foot">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="tku-qa-modal-cancel-btn"
                  disabled={isSubmittingQuestion}
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingQuestion || !selectedLessonId}
                  className="tku-qa-modal-submit-btn"
                >
                  {isSubmittingQuestion ? (
                    <>
                      <Loader2 size={15} className="tku-spin" />
                      <span>Đang gửi...</span>
                    </>
                  ) : (
                    <>
                      <Send size={15} />
                      <span>Đăng câu hỏi</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default QAPage;
