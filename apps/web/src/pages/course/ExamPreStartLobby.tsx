import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  CloudCheck,
  ExternalLink,
  FileText,
  History,
  Home,
  Layers,
  Loader2,
  PlayCircle,
  ShieldAlert,
  ShieldCheck,
  Shuffle,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import {
  courseService,
  type AssessmentOverviewResponse,
} from '../../services/course.service';
import { Navbar } from '../../components/common/Navbar';
import { Footer } from '../../components/common/Footer';
import './coursesPage.css';
import './courseExamRoom.css';

const TYPE_LABEL_MAP: Record<'QUIZ' | 'TEST' | 'EXAM', string> = {
  QUIZ: 'Bài tập ngắn (Quiz)',
  TEST: 'Kiểm tra định kỳ',
  EXAM: 'Đề thi học kỳ',
};

const SOLUTION_POLICY_MAP: Record<'IMMEDIATELY' | 'AFTER_DEADLINE' | 'NEVER', string> = {
  IMMEDIATELY: 'Hiển thị lời giải chi tiết ngay sau khi nộp bài.',
  AFTER_DEADLINE: 'Lời giải chi tiết sẽ được mở sau khi hết hạn nộp bài.',
  NEVER: 'Bài kiểm tra không công bố đáp án/lời giải tự động.',
};

const formatDateTime = (iso?: string | null): string => {
  if (!iso) return 'Không giới hạn';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Không xác định';
  return d.toLocaleString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
};

export const ExamPreStartLobby: React.FC = () => {
  const { courseId, assessmentId } = useParams<{ courseId: string; assessmentId: string }>();
  const navigate = useNavigate();
  const [overview, setOverview] = useState<AssessmentOverviewResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isRuleConfirmed, setIsRuleConfirmed] = useState<boolean>(false);

  useEffect(() => {
    let isMounted = true;
    const fetchOverview = async () => {
      if (!courseId || !assessmentId) {
        setErrorMessage('Thiếu mã khóa học hoặc mã bài kiểm tra.');
        setIsLoading(false);
        return;
      }
      setIsLoading(true);
      setErrorMessage(null);
      try {
        const res = await courseService.getAssessmentOverview(courseId, assessmentId);
        if (!isMounted) return;
        setOverview(res);
      } catch (err: unknown) {
        if (!isMounted) return;
        setErrorMessage(
          err instanceof Error
            ? err.message
            : 'Không thể tải thông tin chuẩn bị làm bài. Vui lòng thử lại.',
        );
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    void fetchOverview();
    return () => {
      isMounted = false;
    };
  }, [courseId, assessmentId]);

  const lessonReturnUrl = useMemo(() => {
    if (!courseId) return '/courses';
    return overview?.lesson?.id
      ? `/courses/${courseId}/learn/${overview.lesson.id}`
      : `/courses/${courseId}/learn`;
  }, [courseId, overview?.lesson?.id]);

  if (isLoading) {
    return (
      <div className="tku-courses-page-wrapper">
        <Navbar />
        <main className="tku-exam-lobby-loading" role="status" aria-live="polite">
          <Loader2 size={36} className="tku-learning-spinner" />
          <span>Đang chuẩn bị thông tin & quy định bài kiểm tra...</span>
        </main>
        <Footer />
      </div>
    );
  }

  if (errorMessage || !overview) {
    return (
      <div className="tku-courses-page-wrapper">
        <Navbar />
        <main className="tku-exam-lobby-error-wrap">
          <div className="tku-exam-lobby-error-card">
            <div className="tku-exam-lobby-error-icon">
              <AlertCircle size={32} />
            </div>
            <h2>Không thể mở phòng chờ bài kiểm tra</h2>
            <p>{errorMessage || 'Dữ liệu bài kiểm tra không khả dụng.'}</p>
            <div className="tku-exam-lobby-error-actions">
              <button
                type="button"
                className="tku-exam-back-btn"
                onClick={() => navigate('/courses')}
              >
                <ArrowLeft size={16} />
                <span>Danh sách khóa học</span>
              </button>
              <button
                type="button"
                className="tku-exam-modal-btn tku-exam-modal-btn--primary"
                onClick={() => navigate(courseId ? `/courses/${courseId}/learn` : '/courses')}
              >
                <BookOpen size={16} />
                <span>Vào khóa học</span>
              </button>
            </div>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  const { assessment, course, lesson, settings, studentState } = overview;
  const isResuming = studentState.hasActiveDraft;
  const maxAttemptsValue =
    settings.maxAttempts && settings.maxAttempts < 999
      ? `${studentState.submissionsCount}/${settings.maxAttempts}`
      : `${studentState.submissionsCount} lượt`;

  const startButtonDisabled = !studentState.canTake || !isRuleConfirmed;

  return (
    <div className="tku-courses-page-wrapper">
      <Navbar />

      <main className="tku-courses-page-main">
        {/* ================================================================
            1. ACADEMIC HERO BANNER (ĐỒNG BỘ 100% HỆ THỐNG STUDENT TKU)
            ================================================================ */}
        <section className="tku-courses-hub-hero">
          <div className="tku-container">
            <nav className="tku-hero-breadcrumbs" aria-label="Đường dẫn điều hướng">
              <Link to="/" className="tku-hero-breadcrumb-link">
                <Home size={14} />
                <span>Trang chủ</span>
              </Link>
              <ChevronRight size={13} className="tku-hero-breadcrumb-sep" />
              <Link to="/courses" className="tku-hero-breadcrumb-link">
                <span>Khóa học</span>
              </Link>
              <ChevronRight size={13} className="tku-hero-breadcrumb-sep" />
              <Link to={`/courses/${course.id}`} className="tku-hero-breadcrumb-link">
                <span>{course.title}</span>
              </Link>
              <ChevronRight size={13} className="tku-hero-breadcrumb-sep" />
              <Link to={lessonReturnUrl} className="tku-hero-breadcrumb-link">
                <span>{lesson ? lesson.title : 'Phòng học'}</span>
              </Link>
              <ChevronRight size={13} className="tku-hero-breadcrumb-sep" />
              <span className="tku-hero-breadcrumb-current">Chuẩn bị làm bài</span>
            </nav>

            <div className="tku-courses-hub-hero__grid">
              {/* Cột Trái: Tiêu đề, Khóa học, Giảng viên & Trạng thái */}
              <div className="tku-courses-hub-hero__main">
                <div className="tku-courses-hub-hero__tag-wrap">
                  <span className="tku-courses-hub-hero__tag">
                    <Sparkles size={13} />
                    <span>{TYPE_LABEL_MAP[assessment.type]}</span>
                  </span>

                  {lesson && (
                    <span className="tku-courses-hub-hero__subtag">
                      Bài học: {lesson.title}
                    </span>
                  )}
                </div>

                <h1 className="tku-courses-hub-hero__title">{assessment.title}</h1>

                <p className="tku-courses-hub-hero__desc">
                  Khóa học: <strong>{course.title}</strong>
                  {course.teacherName ? ` • Giảng viên: ${course.teacherName}` : ''}. Vui lòng
                  kiểm tra kỹ cấu trúc đề, thời gian và quy định phòng thi trước khi bắt đầu tính giờ.
                </p>
              </div>

              {/* Cột Phải: 4 Thẻ Thống Kê Glassmorphism */}
              <div className="tku-courses-hub-stats-grid">
                <div className="tku-hub-glass-card">
                  <div className="tku-hub-glass-card__icon tku-hub-glass-card__icon--blue">
                    <FileText size={20} />
                  </div>
                  <div className="tku-hub-glass-card__content">
                    <span className="tku-hub-glass-card__num">
                      {assessment.totalQuestions} câu
                    </span>
                    <span className="tku-hub-glass-card__lbl">
                      {assessment.multipleChoiceCount > 0 && assessment.essayCount > 0
                        ? `${assessment.multipleChoiceCount} TN • ${assessment.essayCount} TL`
                        : assessment.essayCount > 0
                        ? 'Câu hỏi tự luận'
                        : 'Trắc nghiệm'}
                    </span>
                  </div>
                </div>

                <div className="tku-hub-glass-card">
                  <div className="tku-hub-glass-card__icon tku-hub-glass-card__icon--amber">
                    <Clock size={20} />
                  </div>
                  <div className="tku-hub-glass-card__content">
                    <span className="tku-hub-glass-card__num">
                      {assessment.durationMinutes
                        ? `${assessment.durationMinutes} phút`
                        : 'Tự do'}
                    </span>
                    <span className="tku-hub-glass-card__lbl">Thời gian làm bài</span>
                  </div>
                </div>

                <div className="tku-hub-glass-card">
                  <div className="tku-hub-glass-card__icon tku-hub-glass-card__icon--emerald">
                    <Award size={20} />
                  </div>
                  <div className="tku-hub-glass-card__content">
                    <span className="tku-hub-glass-card__num">
                      {assessment.totalScore} điểm
                    </span>
                    <span className="tku-hub-glass-card__lbl">Thang điểm bài thi</span>
                  </div>
                </div>

                <div className="tku-hub-glass-card">
                  <div className="tku-hub-glass-card__icon tku-hub-glass-card__icon--purple">
                    <Layers size={20} />
                  </div>
                  <div className="tku-hub-glass-card__content">
                    <span className="tku-hub-glass-card__num">{maxAttemptsValue}</span>
                    <span className="tku-hub-glass-card__lbl">
                      {settings.maxAttempts && settings.maxAttempts < 999
                        ? `Lượt tiếp: Lần ${studentState.nextAttemptNumber}`
                        : `Đã làm: ${studentState.nextAttemptNumber} Lần`}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================
            2. BODY CONTENT (BỐ CỤC 2 CỘT ĐỒNG BỘ CONTAINER TKU)
            ================================================================ */}
        <div className="tku-container tku-exam-lobby-body">
          <div className="tku-exam-lobby-grid">
            {/* Left Column: Quy định phòng thi & Quy trình chuẩn bị */}
            <div className="tku-exam-lobby-left-col">
              <section className="tku-exam-lobby-card">
                <div className="tku-exam-lobby-card__header">
                  <div className="tku-exam-lobby-card__title-wrap">
                    <ShieldCheck size={18} className="tku-exam-lobby-header-icon" />
                    <h2>Quy định phòng thi &amp; Cấu hình bài làm</h2>
                  </div>
                </div>

                <div className="tku-exam-lobby-rules-list">
                  <div className="tku-exam-lobby-rule-item">
                    <div className="tku-exam-lobby-rule-icon tku-exam-lobby-rule-icon--blue">
                      <Clock size={16} />
                    </div>
                    <div>
                      <strong>Cách tính thời gian làm bài</strong>
                      <p>
                        {assessment.durationMinutes
                          ? `Đồng hồ đếm ngược ${assessment.durationMinutes} phút chỉ bắt đầu chạy sau khi bạn bấm nút Bắt đầu. Hệ thống tự nộp khi hết giờ.`
                          : 'Bài tập không giới hạn thời lượng; bạn có thể rà soát cẩn thận các câu trả lời trước khi nộp.'}
                      </p>
                    </div>
                  </div>

                  <div className="tku-exam-lobby-rule-item">
                    <div className="tku-exam-lobby-rule-icon tku-exam-lobby-rule-icon--emerald">
                      <CloudCheck size={16} />
                    </div>
                    <div>
                      <strong>Tự động lưu nháp liên tục</strong>
                      <p>
                        Đáp án và các câu đánh dấu cờ được tự động đồng bộ lên máy chủ, giúp khôi
                        phục bài làm nếu mất kết nối đột ngột.
                      </p>
                    </div>
                  </div>

                  {settings.enableAntiCheat && (
                    <div className="tku-exam-lobby-rule-item is-warning">
                      <div className="tku-exam-lobby-rule-icon tku-exam-lobby-rule-icon--amber">
                        <ShieldAlert size={16} />
                      </div>
                      <div>
                        <strong>Chế độ giám sát thi nghiêm túc (Anti-cheat)</strong>
                        <p>
                          Giảng viên đã bật giám sát chuyển tab và thoát toàn màn hình. Vui lòng tắt
                          thông báo ngoài và giữ tập trung trong suốt giờ làm bài.
                        </p>
                      </div>
                    </div>
                  )}

                  {(settings.shuffleQuestions || settings.shuffleOptions) && (
                    <div className="tku-exam-lobby-rule-item">
                      <div className="tku-exam-lobby-rule-icon tku-exam-lobby-rule-icon--purple">
                        <Shuffle size={16} />
                      </div>
                      <div>
                        <strong>Đề thi xáo trộn ngẫu nhiên</strong>
                        <p>
                          {[
                            settings.shuffleQuestions ? 'Thứ tự câu hỏi' : '',
                            settings.shuffleOptions ? 'Thứ tự đáp án' : '',
                          ]
                            .filter(Boolean)
                            .join(' và ')}{' '}
                          sẽ được trộn riêng cho mỗi lượt làm bài.
                        </p>
                      </div>
                    </div>
                  )}

                  <div className="tku-exam-lobby-rule-item">
                    <div className="tku-exam-lobby-rule-icon tku-exam-lobby-rule-icon--slate">
                      <CheckCircle2 size={16} />
                    </div>
                    <div>
                      <strong>Chế độ xem điểm &amp; lời giải</strong>
                      <p>{SOLUTION_POLICY_MAP[settings.showSolution]}</p>
                    </div>
                  </div>
                </div>
              </section>

              <section className="tku-exam-lobby-card">
                <div className="tku-exam-lobby-card__header">
                  <div className="tku-exam-lobby-card__title-wrap">
                    <UserCheck size={18} className="tku-exam-lobby-header-icon" />
                    <h2>Quy trình tham gia làm bài</h2>
                  </div>
                </div>

                <div className="tku-exam-lobby-steps">
                  <div className="tku-exam-lobby-step is-done">
                    <span className="tku-exam-lobby-step-num">1</span>
                    <div>
                      <strong>Nhận thông báo &amp; Kiểm tra thông tin</strong>
                      <span>Bạn đang rà soát cấu trúc đề, thời gian và lịch nộp bài.</span>
                    </div>
                  </div>
                  <div
                    className={`tku-exam-lobby-step ${
                      isRuleConfirmed ? 'is-done' : 'is-active'
                    }`}
                  >
                    <span className="tku-exam-lobby-step-num">2</span>
                    <div>
                      <strong>Ôn tập &amp; Xác nhận sẵn sàng</strong>
                      <span>Có thể quay lại bài giảng để ôn nhanh trước khi xác nhận vào thi.</span>
                    </div>
                  </div>
                  <div className="tku-exam-lobby-step">
                    <span className="tku-exam-lobby-step-num">3</span>
                    <div>
                      <strong>Vào phòng thi trực tuyến</strong>
                      <span>Đồng hồ bắt đầu đếm giờ và lưu bài làm theo thời gian thực.</span>
                    </div>
                  </div>
                </div>
              </section>
            </div>

            {/* Right Column: Lịch thi, CTA bắt đầu & Lịch sử nộp bài */}
            <aside className="tku-exam-lobby-right-col">
              <section className="tku-exam-lobby-card">
                <div className="tku-exam-lobby-card__header">
                  <div className="tku-exam-lobby-card__title-wrap">
                    <Calendar size={18} className="tku-exam-lobby-header-icon" />
                    <h2>Thời gian &amp; Bắt đầu làm bài</h2>
                  </div>
                </div>

                <div className="tku-exam-lobby-schedule">
                  <div className="tku-exam-lobby-schedule-row">
                    <span>Thời gian mở đề:</span>
                    <strong>
                      {assessment.startDate ? formatDateTime(assessment.startDate) : 'Mở ngay'}
                    </strong>
                  </div>
                  <div className="tku-exam-lobby-schedule-row">
                    <span>Hạn chót nộp bài:</span>
                    <strong>{formatDateTime(assessment.dueDate)}</strong>
                  </div>
                </div>

                {studentState.blockedReason ? (
                  <div className="tku-exam-lobby-alert tku-exam-lobby-alert--danger">
                    <AlertCircle size={18} />
                    <div>
                      <strong>Chưa thể bắt đầu làm bài</strong>
                      <p>{studentState.blockedReason}</p>
                    </div>
                  </div>
                ) : (
                  <label className="tku-exam-lobby-confirm-check">
                    <input
                      type="checkbox"
                      checked={isRuleConfirmed}
                      onChange={(e) => setIsRuleConfirmed(e.target.checked)}
                    />
                    <span>
                      Tôi đã đọc kỹ thông tin đề thi, thời lượng làm bài và xác nhận sẵn sàng bắt đầu
                      tính giờ.
                    </span>
                  </label>
                )}

                <div className="tku-exam-lobby-cta-group">
                  {studentState.canTake && (
                    <button
                      type="button"
                      className="tku-exam-lobby-start-btn"
                      onMouseEnter={() => {
                        void import('./CourseExamRoomPage');
                      }}
                      onClick={() => {
                        if (courseId && assessmentId) {
                          navigate(`/courses/${courseId}/exams/${assessmentId}/take`);
                        }
                      }}
                      disabled={startButtonDisabled}
                    >
                      <PlayCircle size={18} />
                      <span>
                        {isResuming
                          ? `Tiếp tục làm bài (Lần ${studentState.nextAttemptNumber})`
                          : studentState.submissionsCount > 0
                          ? `Bắt đầu làm lại (Lần ${studentState.nextAttemptNumber})`
                          : 'Bắt đầu làm bài thi'}
                      </span>
                    </button>
                  )}

                  <Link to={lessonReturnUrl} className="tku-exam-lobby-secondary-btn">
                    <BookOpen size={16} />
                    <span>
                      {lesson ? 'Ôn lại bài giảng trước khi thi' : 'Quay lại nội dung khóa học'}
                    </span>
                  </Link>
                </div>
              </section>

              {studentState.submissions.length > 0 && (
                <section className="tku-exam-lobby-card">
                  <div className="tku-exam-lobby-card__header">
                    <div className="tku-exam-lobby-card__title-wrap">
                      <History size={18} className="tku-exam-lobby-header-icon" />
                      <h2>Lịch sử làm bài gần đây ({studentState.submissions.length})</h2>
                    </div>
                  </div>

                  <div className="tku-exam-lobby-history-list">
                    {studentState.submissions.map((sub) => (
                      <div key={sub.id} className="tku-exam-lobby-history-item">
                        <div>
                          <strong>Lần thử #{sub.attemptNumber}</strong>
                          <span>{formatDateTime(sub.submittedAt)}</span>
                        </div>
                        <div className="tku-exam-lobby-history-right">
                          {studentState.canShowScore && sub.score !== null ? (
                            <span className="tku-exam-lobby-score-pill">{sub.score} đ</span>
                          ) : (
                            <span className="tku-exam-lobby-pending-pill">Đã nộp</span>
                          )}
                          <Link
                            to={`/courses/${course.id}/exams/${assessment.id}/results/${sub.id}`}
                            className="tku-exam-lobby-view-result-link"
                            title="Xem chi tiết bài làm"
                          >
                            <ExternalLink size={14} />
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </aside>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default ExamPreStartLobby;
