import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Check,
  Clock,
  Flame,
  Play,
  Target,
} from 'lucide-react';
import { useAuth } from '../../context/useAuth';
import { authService } from '../../services/auth.service';
import {
  courseService,
  type StudentStudySummaryResponse,
} from '../../services/course.service';
import { toast } from '../../context/useToast';
import './StudyEngagementBanner.css';

const WEEKLY_GOAL_PRESETS = [3, 5, 7, 10] as const;

export const StudyEngagementBanner: React.FC = () => {
  const { isAuthenticated, isLoading: authLoading, user } = useAuth();
  const isStudent = isAuthenticated && user?.role === 'STUDENT';
  const currentUserId = user?.id ?? null;

  const [summaryState, setSummaryState] = useState<{
    userId: string;
    data: StudentStudySummaryResponse;
  } | null>(() => {
    if (!isStudent || !currentUserId) return null;
    const cached = courseService.peekStudentStudySummary();
    return cached ? { userId: currentUserId, data: cached } : null;
  });
  const [failedUserId, setFailedUserId] = useState<string | null>(null);
  const [updatingGoal, setUpdatingGoal] = useState<boolean>(false);

  useEffect(() => {
    if (!isStudent || !currentUserId) return;
    let isMounted = true;
    courseService
      .getStudentStudySummary()
      .then((res) => {
        if (!isMounted) return;
        setFailedUserId((prev) => (prev === currentUserId ? null : prev));
        setSummaryState({ userId: currentUserId, data: res });
      })
      .catch(() => {
        if (isMounted) {
          setFailedUserId(currentUserId);
        }
      });
    return () => {
      isMounted = false;
    };
  }, [isStudent, currentUserId]);

  const summary =
    isStudent && currentUserId
      ? summaryState && summaryState.userId === currentUserId
        ? summaryState.data
        : courseService.peekStudentStudySummary()
      : null;

  const showSkeleton =
    (authLoading && authService.hasSession() && !summary) ||
    (isStudent && !summary && failedUserId !== currentUserId);

  if (!isStudent && !showSkeleton) {
    return null;
  }

  if (showSkeleton) {
    return (
      <section
        className="tku-engagement-wrap"
        aria-label="Đang tải tiến độ và chuỗi ngày học"
        aria-busy="true"
      >
        <div className="tku-container">
          <div className="tku-engagement-grid">
            <div className="tku-engagement-card tku-engagement-card--skeleton">
              <div className="tku-engagement-skel tku-engagement-skel--title" />
              <div className="tku-engagement-skel tku-engagement-skel--metric" />
              <div className="tku-engagement-week-strip">
                {Array.from({ length: 7 }, (_, i) => (
                  <div key={i} className="tku-engagement-day">
                    <div className="tku-engagement-skel tku-engagement-skel--dot" />
                    <div className="tku-engagement-skel tku-engagement-skel--label" />
                  </div>
                ))}
              </div>
            </div>

            <div className="tku-engagement-card tku-engagement-card--skeleton">
              <div className="tku-engagement-skel tku-engagement-skel--title" />
              <div className="tku-engagement-skel tku-engagement-skel--metric" />
              <div className="tku-engagement-skel tku-engagement-skel--bar" />
              <div className="tku-engagement-skel tku-engagement-skel--footer" />
            </div>

            <div className="tku-engagement-card tku-engagement-card--continue tku-engagement-card--skeleton">
              <div className="tku-engagement-skel tku-engagement-skel--glass-sm" />
              <div className="tku-engagement-skel tku-engagement-skel--glass-lg" />
              <div className="tku-engagement-skel tku-engagement-skel--glass-btn" />
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (!summary) {
    return null;
  }

  const handleChangeGoal = async (nextGoal: number) => {
    if (!currentUserId || updatingGoal || nextGoal === summary.weeklyGoalLessons) return;
    setUpdatingGoal(true);
    try {
      const res = await courseService.updateStudentWeeklyGoal(nextGoal);
      setSummaryState({
        userId: currentUserId,
        data: {
          ...summary,
          weeklyGoalLessons: res.weeklyGoalLessons,
          weeklyGoalPercent:
            res.weeklyGoalLessons > 0
              ? Math.min(
                  100,
                  Math.round(
                    (summary.weeklyCompletedLessons / res.weeklyGoalLessons) * 100,
                  ),
                )
              : 0,
        },
      });
      toast.success(`Đã đặt mục tiêu tuần mới: ${res.weeklyGoalLessons} bài học!`);
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : 'Không thể cập nhật mục tiêu tuần.',
      );
    } finally {
      setUpdatingGoal(false);
    }
  };

  return (
    <section className="tku-engagement-wrap" aria-label="Tiến độ và chuỗi ngày học">
      <div className="tku-container">
        <div className="tku-engagement-grid">
          {/* Card 1: Study Streak */}
          <div className="tku-engagement-card">
            <div className="tku-engagement-card__top">
              <span className="tku-engagement-title">
                <span className="tku-engagement-icon-badge tku-engagement-icon-badge--fire">
                  <Flame size={16} />
                </span>
                <span>Chuỗi ngày học (Streak)</span>
              </span>
            </div>

            <div className="tku-engagement-streak-value">
              <strong>{summary.currentStreakDays} ngày</strong>
              <span>
                {summary.studiedToday
                  ? 'Hôm nay bạn đã duy trì mạch học!'
                  : 'Học 1 bài hôm nay để nối dài streak'}
              </span>
            </div>

            <div className="tku-engagement-week-strip">
              {summary.weekDays.map((day) => (
                <div
                  key={day.date}
                  className={`tku-engagement-day ${day.active ? 'is-active' : ''} ${
                    day.isToday ? 'is-today' : ''
                  }`}
                  title={`${day.label} (${day.date})${day.active ? ' — Đã học' : ''}`}
                >
                  <div className="tku-engagement-day__dot">
                    {day.active ? <Check size={13} /> : day.label}
                  </div>
                  <span>{day.label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Card 2: Weekly Goal */}
          <div className="tku-engagement-card">
            <div className="tku-engagement-card__top">
              <span className="tku-engagement-title">
                <span className="tku-engagement-icon-badge tku-engagement-icon-badge--goal">
                  <Target size={16} />
                </span>
                <span>Mục tiêu tuần này</span>
              </span>
              <span className="tku-engagement-pill-meta">
                {summary.weeklyGoalPercent}% đạt được
              </span>
            </div>

            <div className="tku-engagement-streak-value">
              <strong>
                {summary.weeklyCompletedLessons}/{summary.weeklyGoalLessons}
              </strong>
              <span>bài giảng hoàn thành trong tuần</span>
            </div>

            <div className="tku-engagement-goal-track">
              <div
                className="tku-engagement-goal-fill"
                style={{ width: `${summary.weeklyGoalPercent}%` }}
              />
            </div>

            <div className="tku-engagement-goal-footer">
              <span className="tku-engagement-goal-stats">
                <Clock size={13} />
                <span>~{summary.weeklyStudyMinutes} phút • {summary.weeklyAssessmentsCount} bài thi</span>
              </span>

              <div className="tku-engagement-goal-presets" title="Điều chỉnh mục tiêu số bài/tuần">
                {WEEKLY_GOAL_PRESETS.map((goal) => (
                  <button
                    key={goal}
                    type="button"
                    disabled={updatingGoal}
                    onClick={() => void handleChangeGoal(goal)}
                    className={`tku-engagement-goal-btn ${
                      summary.weeklyGoalLessons === goal ? 'is-active' : ''
                    }`}
                  >
                    {goal}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Card 3: Personalized Continue Lesson */}
          <div className="tku-engagement-card tku-engagement-card--continue">
            {summary.continueLesson ? (
              <>
                <div className="tku-engagement-card__top">
                  <span className="tku-engagement-title">
                    <Play size={15} fill="currentColor" />
                    <span>
                      {summary.continueLesson.isInProgress
                        ? 'Tiếp tục bài học gần nhất'
                        : 'Gợi ý học tiếp hôm nay'}
                    </span>
                  </span>
                  {summary.continueLesson.progressPercent > 0 && (
                    <span className="tku-engagement-pill-meta tku-engagement-pill-meta--glass">
                      {summary.continueLesson.progressPercent}%
                    </span>
                  )}
                </div>

                <div>
                  <h3 className="tku-engagement-continue-title">
                    {summary.continueLesson.lessonTitle}
                  </h3>
                  <p className="tku-engagement-continue-course">
                    {summary.continueLesson.courseTitle} • {summary.continueLesson.chapterTitle}
                  </p>
                </div>

                <div className="tku-engagement-continue-actions">
                  <Link
                    to={`/courses/${summary.continueLesson.courseId}/learn/${summary.continueLesson.lessonId}`}
                    className="tku-engagement-continue-btn"
                  >
                    <span>Học tiếp ngay</span>
                    <ArrowRight size={15} />
                  </Link>
                  <Link
                    to="/wrong-questions"
                    className="tku-engagement-secondary-link"
                  >
                    Ôn kho câu sai →
                  </Link>
                </div>
              </>
            ) : (
              <>
                <div className="tku-engagement-card__top">
                  <span className="tku-engagement-title">
                    <BookOpen size={15} />
                    <span>Lộ trình học tập cá nhân</span>
                  </span>
                </div>
                <div>
                  <h3 className="tku-engagement-continue-title">
                    Bắt đầu khóa học Hóa học đầu tiên của bạn
                  </h3>
                  <p className="tku-engagement-continue-course">
                    Tham gia khóa học để ghi nhận chuỗi ngày học và tiến độ mục tiêu hàng tuần.
                  </p>
                </div>
                <div className="tku-engagement-continue-actions">
                  <Link to="/courses" className="tku-engagement-continue-btn">
                    <span>Khám phá khóa học</span>
                    <ArrowRight size={15} />
                  </Link>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
