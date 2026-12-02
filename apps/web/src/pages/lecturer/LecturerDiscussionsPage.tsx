import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  CornerDownRight,
  GraduationCap,
  Inbox,
  Loader2,
  MessageSquare,
  Pin,
  Play,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from '../../context/useToast';
import { CustomSelect, type CustomSelectOption } from '../../components/common/CustomSelect';
import {
  lecturerService,
  type LecturerDiscussionQuestion,
} from '../../services/lecturer.service';
import { courseService } from '../../services/course.service';
import { notificationService } from '../../services/notification.service';
import { formatRelativeTime, formatVideoTime } from '../../utils/dateFormat';
import { getInitials } from '../../utils/userDisplay';
import './lecturerDiscussions.css';

interface DiscussionComposerProps {
  question: LecturerDiscussionQuestion;
  isSubmitting: boolean;
  onClose: () => void;
  onSend: (question: LecturerDiscussionQuestion, text: string) => Promise<boolean>;
}

const DiscussionComposer: React.FC<DiscussionComposerProps> = memo(
  ({ question, isSubmitting, onClose, onSend }) => {
    const [draft, setDraft] = useState('');
    const trimmedDraft = draft.trim();

    const submitDraft = useCallback(async () => {
      if (!trimmedDraft || isSubmitting) return;
      const sent = await onSend(question, trimmedDraft);
      if (sent) {
        setDraft('');
      }
    }, [trimmedDraft, isSubmitting, onSend, question]);

    return (
      <div className="tku-discussion-reply-composer">
        <div className="tku-discussion-composer-header">
          <span className="tku-discussion-composer-reply-to">
            Trả lời câu hỏi của <strong>{question.student.fullName}</strong>
          </span>
          <button
            type="button"
            className="tku-discussion-composer-close-btn"
            onClick={onClose}
            title="Đóng khung trả lời"
          >
            <X size={15} />
          </button>
        </div>

        <div className="tku-discussion-composer-input-row">
          <textarea
            className="tku-discussion-composer-textarea"
            rows={3}
            autoFocus
            placeholder={`Trả lời câu hỏi của ${question.student.fullName}... (Học sinh sẽ nhận thông báo chuông ngay lập tức)`}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                e.preventDefault();
                void submitDraft();
              }
            }}
          />

          <div className="tku-discussion-composer-actions">
            <span className="tku-discussion-composer-tip">
              <Sparkles size={13} />
              <span>Nhấn Ctrl+Enter để gửi nhanh</span>
            </span>

            <div className="tku-discussion-composer-btn-group">
              <button
                type="button"
                className="tku-btn-cancel-reply"
                onClick={onClose}
              >
                Hủy
              </button>
              <button
                type="button"
                className="tku-btn-send-reply"
                disabled={!trimmedDraft || isSubmitting}
                onClick={() => void submitDraft()}
              >
                {isSubmitting ? (
                  <Loader2 size={14} className="tku-spin" />
                ) : (
                  <Send size={14} />
                )}
                <span>{isSubmitting ? 'Đang gửi...' : 'Gửi lời giải'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  },
);

DiscussionComposer.displayName = 'DiscussionComposer';

export const LecturerDiscussionsPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const queryCourseId = searchParams.get('courseId');
  const queryCommentId = searchParams.get('commentId');

  // State
  const [questions, setQuestions] = useState<LecturerDiscussionQuestion[]>([]);
  const [courses, setCourses] = useState<Array<{ id: string; title: string }>>([]);
  const [stats, setStats] = useState({
    unansweredCount: 0,
    answeredCount: 0,
  });
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Filters (tự động reset khi queryCourseId đổi mà không cần setState trong render/effect)
  const [userCourseOverride, setUserCourseOverride] = useState<{
    forQuery: string | null;
    value: string;
  } | null>(null);

  const selectedCourseId =
    userCourseOverride && userCourseOverride.forQuery === queryCourseId
      ? userCourseOverride.value
      : (queryCourseId ?? 'all');

  const [selectedStatus, setSelectedStatus] = useState<'ALL' | 'UNANSWERED' | 'ANSWERED'>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');

  useEffect(() => {
    const trimmed = searchQuery.trim();
    const timer = window.setTimeout(() => {
      setDebouncedSearch(trimmed);
    }, trimmed ? 220 : 0);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  const courseOptions = useMemo<CustomSelectOption[]>(() => {
    return [
      { value: 'all', label: 'Tất cả khóa học' },
      ...courses.map((c) => ({
        value: c.id,
        label: c.title,
      })),
    ];
  }, [courses]);

  const statusOptions = useMemo<CustomSelectOption[]>(() => {
    return [
      { value: 'ALL', label: 'Tất cả trạng thái' },
      { value: 'UNANSWERED', label: `Chờ giải đáp (${stats.unansweredCount})` },
      { value: 'ANSWERED', label: `Đã phản hồi (${stats.answeredCount})` },
    ];
  }, [stats.unansweredCount, stats.answeredCount]);

  const handleCourseSelectChange = useCallback(
    (val: string) => {
      setIsLoading(true);
      setUserCourseOverride({ forQuery: queryCourseId, value: val });
    },
    [queryCourseId],
  );

  const handleStatusSelectChange = useCallback((val: string) => {
    setSelectedStatus(val as 'ALL' | 'UNANSWERED' | 'ANSWERED');
  }, []);

  // Highlight state: tự động tắt sau 3.85s và tự bật lại khi queryCommentId đổi sang ID mới
  const [clearedHighlightId, setClearedHighlightId] = useState<string | null>(null);
  const lastScrolledTargetRef = useRef<string | null>(null);
  const highlightedCommentId =
    queryCommentId && queryCommentId !== clearedHighlightId ? queryCommentId : null;

  // Reply inline composer & collapsed replies state
  const [activeReplyId, setActiveReplyId] = useState<string | null>(null);
  const [expandedRepliesMap, setExpandedRepliesMap] = useState<Record<string, boolean>>({});
  const [submittingReplyId, setSubmittingReplyId] = useState<string | null>(null);
  const [pinningId, setPinningId] = useState<string | null>(null);

  const toggleRepliesExpanded = useCallback((questionId: string) => {
    setExpandedRepliesMap((prev) => ({
      ...prev,
      [questionId]: !prev[questionId],
    }));
  }, []);

  const handleCloseComposer = useCallback(() => {
    setActiveReplyId(null);
  }, []);

  // Check if any filter is active
  const isFiltered =
    searchQuery.trim() !== '' || selectedCourseId !== 'all' || selectedStatus !== 'ALL';

  const requestIdRef = useRef(0);
  const lastFetchAtRef = useRef(0);
  const filtersRef = useRef({
    courseId: selectedCourseId,
    status: selectedStatus,
    search: debouncedSearch,
  });

  useEffect(() => {
    filtersRef.current = {
      courseId: selectedCourseId,
      status: selectedStatus,
      search: debouncedSearch,
    };
  }, [selectedCourseId, selectedStatus, debouncedSearch]);

  useEffect(() => {
    return () => {
      requestIdRef.current += 1;
    };
  }, []);

  const fetchDiscussions = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    lastFetchAtRef.current = Date.now();
    const { courseId, status, search } = filtersRef.current;
    try {
      const res = await lecturerService.getLecturerDiscussions({
        courseId: courseId !== 'all' ? courseId : undefined,
        status,
        search: search || undefined,
      });

      if (requestId === requestIdRef.current) {
        setQuestions(res.questions || []);
        setStats({
          unansweredCount: res.stats?.unansweredCount ?? 0,
          answeredCount: res.stats?.answeredCount ?? 0,
        });
        setCourses(res.courses || []);
        setError(null);
      }
    } catch (err) {
      if (requestId === requestIdRef.current) {
        const msg = err instanceof Error ? err.message : 'Không thể tải danh sách thảo luận.';
        setError(msg);
        toast.error(msg);
      }
    } finally {
      if (requestId === requestIdRef.current) {
        setIsLoading(false);
      }
    }
  }, []);

  // Fetch ngay khi filter đổi
  useEffect(() => {
    void fetchDiscussions();
  }, [fetchDiscussions, selectedCourseId, selectedStatus, debouncedSearch]);

  // Đăng ký 1 lần polling 8s + focus (có cooldown) + notification listener
  useEffect(() => {
    const interval = window.setInterval(() => {
      if (!document.hidden) {
        void fetchDiscussions();
      }
    }, 8000);

    const handleFocus = () => {
      if (!document.hidden && Date.now() - lastFetchAtRef.current >= 2000) {
        void fetchDiscussions();
      }
    };
    const handleNewNotif = () => {
      void fetchDiscussions();
    };

    window.addEventListener('focus', handleFocus);
    window.addEventListener('tku:new-notification', handleNewNotif);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('tku:new-notification', handleNewNotif);
    };
  }, [fetchDiscussions]);

  // Khi có queryCommentId (từ URL khi click thông báo):
  // Xóa param commentId khỏi URL để F5 không tự động cuộn lại
  useEffect(() => {
    if (queryCommentId) {
      lastScrolledTargetRef.current = null;
      try {
        const url = new URL(window.location.href);
        if (url.searchParams.has('commentId')) {
          url.searchParams.delete('commentId');
          window.history.replaceState(null, '', url.pathname + (url.search ? url.search : ''));
        }
      } catch {
        // Bỏ qua lỗi URL replaceState nếu không hỗ trợ
      }
    }
  }, [queryCommentId]);

  const hasQuestions = questions.length > 0;

  // Tự động cuộn đến câu hỏi hoặc phản hồi được chọn từ thông báo (chỉ cuộn 1 lần cho mỗi ID)
  useEffect(() => {
    if (
      !highlightedCommentId ||
      !hasQuestions ||
      lastScrolledTargetRef.current === highlightedCommentId
    ) {
      return;
    }

    lastScrolledTargetRef.current = highlightedCommentId;
    const scrollTimer = window.setTimeout(() => {
      const el =
        document.getElementById(`comment-${highlightedCommentId}`) ||
        document.getElementById(`question-${highlightedCommentId}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 350);

    return () => {
      window.clearTimeout(scrollTimer);
    };
  }, [highlightedCommentId, hasQuestions]);

  // Tự động tắt hiệu ứng highlight tách riêng để không bị reset bởi polling
  useEffect(() => {
    if (!highlightedCommentId) return;
    const clearTimer = window.setTimeout(() => {
      setClearedHighlightId(highlightedCommentId);
    }, 3850);
    return () => {
      window.clearTimeout(clearTimer);
    };
  }, [highlightedCommentId]);

  // Tự động kiểm tra và đánh dấu đã đọc thông báo liên quan (chỉ gọi 1 lần cho mỗi targetId)
  const handledNotifIdsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    const targetId = queryCommentId || highlightedCommentId;
    if (!targetId || handledNotifIdsRef.current.has(targetId)) return;
    handledNotifIdsRef.current.add(targetId);

    let isMounted = true;
    notificationService
      .getNotifications(20)
      .then(async (res) => {
        if (!isMounted) return;
        const unreadTargets = (res.notifications || []).filter(
          (n) => !n.isRead && n.targetUrl && n.targetUrl.includes(targetId)
        );
        if (unreadTargets.length > 0) {
          await Promise.all(
            unreadTargets.map((notif) => notificationService.markAsRead(notif.id))
          );
          if (isMounted) {
            window.dispatchEvent(
              new CustomEvent('tku:notification-read', { detail: { id: targetId } })
            );
          }
        }
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, [queryCommentId, highlightedCommentId]);

  const resetFilters = useCallback(() => {
    setIsLoading(true);
    setUserCourseOverride({ forQuery: queryCourseId, value: 'all' });
    setSelectedStatus('ALL');
    setSearchQuery('');
  }, [queryCourseId]);

  // Handle Reply
  const handleSendReply = useCallback(
    async (question: LecturerDiscussionQuestion, text: string): Promise<boolean> => {
      const trimmed = text.trim();
      if (!trimmed) {
        toast.error('Vui lòng nhập nội dung câu trả lời.');
        return false;
      }

      setSubmittingReplyId(question.id);
      try {
        await lecturerService.replyDiscussion(
          question.course.id,
          question.lesson.id,
          question.id,
          trimmed,
          null,
        );
        toast.success('Đã gửi phản hồi thành công và thông báo tới học sinh!');
        setActiveReplyId(null);
        setExpandedRepliesMap((prev) => ({ ...prev, [question.id]: true }));
        void fetchDiscussions();
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Không thể gửi phản hồi.';
        toast.error(msg);
        return false;
      } finally {
        setSubmittingReplyId(null);
      }
    },
    [fetchDiscussions],
  );

  // Handle Pin/Unpin
  const handleTogglePin = useCallback(
    async (question: LecturerDiscussionQuestion, commentId: string, currentPinned: boolean) => {
      setPinningId(commentId);
      try {
        await courseService.togglePinComment(
          question.course.id,
          question.lesson.id,
          commentId,
        );
        toast.success(
          currentPinned ? 'Đã bỏ ghim câu trả lời.' : 'Đã ghim câu trả lời chuẩn xác!',
        );
        void fetchDiscussions();
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Thao tác ghim thất bại.';
        toast.error(msg);
      } finally {
        setPinningId(null);
      }
    },
    [fetchDiscussions],
  );

  return (
    <div className="tku-discussions-page">
      {/* 1. Academic Header Banner - Synchronized with Lecturer Assignments */}
      <section className="tku-assignments-banner">
        <div className="tku-assignments-banner__content">
          <div className="tku-banner-pill">
            <Sparkles size={14} />
            <span>Tương tác & Giải đáp học sinh</span>
          </div>
          <h1 className="tku-assignments-banner__title">
            Quản lý Hỏi đáp & Thảo luận bài học
          </h1>
          <p className="tku-assignments-banner__desc">
            Theo dõi, phản hồi kịp thời thắc mắc của học sinh trong các bài giảng video, ghim lời giải chuẩn xác và gửi thông báo trực tiếp đến học sinh.
          </p>
        </div>
      </section>

      {/* 2. Filter Bar - Synchronized Unified Toolbar */}
      <section className="tku-discussions-filter-card">
        <div className="tku-discussions-filter-bar">
          <div className="tku-discussions-search-wrap">
            <Search size={16} className="tku-discussions-search-icon" />
            <input
              type="text"
              className="tku-discussions-search-input"
              placeholder="Tìm kiếm theo nội dung câu hỏi, tên học sinh, bài học..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                className="tku-discussions-search-clear"
                onClick={() => setSearchQuery('')}
                title="Xóa tìm kiếm"
              >
                <X size={15} />
              </button>
            )}
          </div>

          <CustomSelect
            value={selectedCourseId}
            onChange={handleCourseSelectChange}
            options={courseOptions}
            icon={<BookOpen size={14} />}
            ariaLabel="Lọc theo khóa học"
            defaultValue="all"
            className="tku-discussions-custom-select tku-discussions-custom-select--course"
          />

          <CustomSelect
            value={selectedStatus}
            onChange={handleStatusSelectChange}
            options={statusOptions}
            icon={<MessageSquare size={14} />}
            ariaLabel="Lọc theo trạng thái câu hỏi"
            defaultValue="ALL"
            className="tku-discussions-custom-select"
          />

          {isFiltered && (
            <button
              type="button"
              className="tku-discussions-reset-btn"
              onClick={resetFilters}
              title="Xóa tất cả bộ lọc"
            >
              <RotateCcw size={14} />
              <span>Đặt lại</span>
            </button>
          )}
        </div>
      </section>

      {/* 4. DISCUSSIONS LIST */}
      <section className="tku-discussions-list-container">
        {isLoading ? (
          <div className="tku-discussions-loading">
            <Loader2 size={36} className="tku-spin" />
            <p>Đang tải danh sách câu hỏi thảo luận...</p>
          </div>
        ) : error ? (
          <div className="tku-discussions-error">
            <AlertCircle size={36} />
            <p>{error}</p>
            <button
              type="button"
              className="tku-btn-primary"
              onClick={() => {
                setIsLoading(true);
                void fetchDiscussions();
              }}
            >
              Thử lại
            </button>
          </div>
        ) : questions.length === 0 ? (
          <div className="tku-discussions-empty">
            <div className="tku-discussions-empty-icon">
              <Inbox size={40} />
            </div>
            <h3>Không tìm thấy câu hỏi nào</h3>
            <p>
              {selectedStatus === 'UNANSWERED'
                ? 'Tuyệt vời! Hiện không còn câu hỏi nào đang chờ bạn giải đáp.'
                : 'Chưa có câu hỏi thảo luận nào từ học sinh trong các khóa học này.'}
            </p>
            {isFiltered && (
              <button
                type="button"
                className="tku-discussions-reset-btn tku-discussions-reset-btn--empty"
                onClick={resetFilters}
              >
                <RotateCcw size={15} />
                <span>Xóa bộ lọc để xem tất cả</span>
              </button>
            )}
          </div>
        ) : (
          <div className="tku-discussions-cards">
            {questions.map((q) => {
              const isReplying = submittingReplyId === q.id;
              const replyCount = q.replies?.length ?? 0;
              const hasHighlightedReply = Boolean(
                highlightedCommentId && q.replies?.some((r) => r.id === highlightedCommentId),
              );
              const isRepliesExpanded =
                replyCount > 0 && (Boolean(expandedRepliesMap[q.id]) || hasHighlightedReply);

              return (
                <article
                  key={q.id}
                  id={`question-${q.id}`}
                  className={`tku-discussion-card ${
                    highlightedCommentId === q.id || hasHighlightedReply
                      ? 'is-target-highlighted'
                      : ''
                  }`}
                >
                  {/* Card Header */}
                  <div className="tku-discussion-card-header">
                    <div className="tku-discussion-author">
                      {q.student.avatarUrl ? (
                        <img
                          src={q.student.avatarUrl}
                          alt={q.student.fullName}
                          className="tku-discussion-avatar"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div className="tku-discussion-avatar-fallback">
                          {getInitials(q.student.fullName)}
                        </div>
                      )}
                      <div className="tku-discussion-author-meta">
                        <div className="tku-discussion-author-name-row">
                          <span className="tku-discussion-author-name">{q.student.fullName}</span>
                          <span className="tku-pill-role-student">Học sinh</span>
                        </div>
                        <div className="tku-discussion-context-row">
                          <span className="tku-discussion-time">
                            <Clock size={12.5} />
                            <span>{formatRelativeTime(q.createdAt)}</span>
                          </span>
                          <span className="tku-discussion-course" title={q.course.title}>
                            <BookOpen size={12} className="tku-discussion-course__icon" />
                            <span>{q.course.title}</span>
                          </span>
                          <span className="tku-discussion-lesson" title={q.lesson.title}>
                            {q.lesson.title}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="tku-discussion-header-badges">
                      {q.videoTimestamp !== null && q.videoTimestamp !== undefined && (
                        <span className="tku-pill-timestamp" title="Thảo luận tại mốc video">
                          <Play size={11} fill="currentColor" />
                          <span>Mốc [{formatVideoTime(q.videoTimestamp)}]</span>
                        </span>
                      )}

                      {q.hasTeacherReply ? (
                        <span className="tku-pill-status tku-pill-status--answered">
                          <CheckCircle2 size={13} />
                          <span>Đã phản hồi</span>
                        </span>
                      ) : (
                        <span className="tku-pill-status tku-pill-status--unanswered">
                          <Clock size={13} />
                          <span>Chờ giải đáp</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Question Content Body - Synchronized with Student Side */}
                  <div className="tku-discussion-question-body">
                    <p>{q.content}</p>
                  </div>

                  {/* Card Actions */}
                  <div className="tku-discussion-card-actions">
                    <button
                      type="button"
                      className={`tku-discussion-action-btn tku-discussion-action-btn--reply ${
                        activeReplyId === q.id ? 'is-active' : ''
                      }`}
                      onClick={() => {
                        setActiveReplyId((prev) => (prev === q.id ? null : q.id));
                      }}
                    >
                      <CornerDownRight size={13} />
                      <span>Trả lời</span>
                    </button>

                    {replyCount > 0 && (
                      <button
                        type="button"
                        className={`tku-discussion-action-btn tku-discussion-action-btn--toggle ${
                          isRepliesExpanded ? 'is-expanded' : ''
                        }`}
                        onClick={() => toggleRepliesExpanded(q.id)}
                        aria-expanded={isRepliesExpanded}
                      >
                        <MessageSquare size={13} />
                        <span>
                          {isRepliesExpanded
                            ? `Thu gọn phản hồi (${replyCount})`
                            : `Xem phản hồi (${replyCount})`}
                        </span>
                        {isRepliesExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      </button>
                    )}
                  </div>

                  {/* Collapsible Nested Replies Section */}
                  {isRepliesExpanded && (
                    <div className="tku-discussion-replies-section">
                      <div className="tku-discussion-replies-heading-row">
                        <div className="tku-discussion-replies-heading">
                          <MessageSquare size={14} />
                          <span>Các phản hồi đã có ({replyCount}):</span>
                        </div>
                        <button
                          type="button"
                          className="tku-discussion-collapse-link"
                          onClick={() => toggleRepliesExpanded(q.id)}
                        >
                          <ChevronUp size={13} />
                          <span>Thu gọn</span>
                        </button>
                      </div>

                      <div className="tku-discussion-replies-list">
                        {q.replies.map((reply) => {
                          const isTeacher = reply.user.role === 'TEACHER';
                          const isAdmin = reply.user.role === 'ADMIN';

                          return (
                            <div
                              key={reply.id}
                              id={`comment-${reply.id}`}
                              className={`tku-discussion-reply-item ${
                                reply.isPinned ? 'is-pinned-solution' : ''
                              } ${isTeacher ? 'is-teacher' : ''} ${
                                highlightedCommentId === reply.id ? 'is-target-highlighted' : ''
                              }`}
                            >
                              <div className="tku-discussion-reply-header">
                                <div className="tku-discussion-reply-user">
                                  {reply.user.avatarUrl ? (
                                    <img
                                      src={reply.user.avatarUrl}
                                      alt={reply.user.fullName}
                                      className="tku-reply-avatar"
                                      referrerPolicy="no-referrer"
                                    />
                                  ) : (
                                    <div className="tku-reply-avatar-fallback">
                                      {getInitials(reply.user.fullName)}
                                    </div>
                                  )}
                                  <span className="tku-reply-user-name">{reply.user.fullName}</span>
                                  {isTeacher && (
                                    <span className="tku-pill-role-teacher">
                                      <GraduationCap size={11} />
                                      <span>Giảng viên</span>
                                    </span>
                                  )}
                                  {isAdmin && (
                                    <span className="tku-pill-role-admin">
                                      <ShieldCheck size={11} />
                                      <span>Quản trị viên</span>
                                    </span>
                                  )}
                                  {reply.user.id === q.student.id && !isTeacher && (
                                    <span className="tku-pill-role-author">Người hỏi</span>
                                  )}
                                  {reply.isPinned && (
                                    <span className="tku-pill-pinned-solution">
                                      <Sparkles size={11} />
                                      <span>Lời giải chuẩn xác</span>
                                    </span>
                                  )}
                                </div>

                                <div className="tku-discussion-reply-meta-right">
                                  <span className="tku-reply-time">
                                    {formatRelativeTime(reply.createdAt)}
                                  </span>
                                  <button
                                    type="button"
                                    className={`tku-btn-pin-toggle ${
                                      reply.isPinned ? 'is-active' : ''
                                    }`}
                                    onClick={() => handleTogglePin(q, reply.id, reply.isPinned)}
                                    disabled={pinningId === reply.id}
                                    title={reply.isPinned ? 'Bỏ ghim lời giải này' : 'Ghim làm lời giải chuẩn xác'}
                                  >
                                    <Pin size={12} />
                                    <span>{reply.isPinned ? 'Đã ghim' : 'Ghim lời giải'}</span>
                                  </button>
                                </div>
                              </div>

                              <div className="tku-discussion-reply-body">
                                <p>{reply.content}</p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Inline Quick Reply Composer - Opens when clicking "Trả lời" */}
                  {activeReplyId === q.id && (
                    <DiscussionComposer
                      question={q}
                      isSubmitting={isReplying}
                      onClose={handleCloseComposer}
                      onSend={handleSendReply}
                    />
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};

export default LecturerDiscussionsPage;
