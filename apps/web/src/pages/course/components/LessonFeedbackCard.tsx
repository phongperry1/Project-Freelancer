import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  GraduationCap,
  HelpCircle,
  Loader2,
  MessageSquareHeart,
  Send,
  ShieldCheck,
  Star,
  ThumbsUp,
  Trash2,
} from 'lucide-react';
import {
  courseService,
  type LessonFeedbackResponse,
} from '../../../services/course.service';
import { useAuth } from '../../../context/useAuth';
import { toast } from '../../../context/useToast';

interface LessonFeedbackCardProps {
  courseId: string;
  lessonId: string;
  lessonTitle: string;
  isCourseTeacher?: boolean;
}

const STAR_RATINGS = [1, 2, 3, 4, 5] as const;

const getInitials = (name: string): string => {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'HV';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ''}${parts[parts.length - 1][0] || ''}`.toUpperCase();
};

export const LessonFeedbackCard: React.FC<LessonFeedbackCardProps> = ({
  courseId,
  lessonId,
  lessonTitle,
  isCourseTeacher = false,
}) => {
  const { user } = useAuth();
  const [feedbackData, setFeedbackData] = useState<LessonFeedbackResponse | null>(null);
  const [selectedUnderstanding, setSelectedUnderstanding] = useState<
    'EASY' | 'NEED_EXPLANATION' | null
  >(null);
  const [comment, setComment] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isUpdatingUnderstanding, setIsUpdatingUnderstanding] = useState(false);
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);
  const [deletingFeedbackId, setDeletingFeedbackId] = useState<string | null>(null);

  const [courseRating, setCourseRating] = useState<number>(5);
  const [hasChangedRating, setHasChangedRating] = useState(false);

  useEffect(() => {
    let mounted = true;
    const isStudent = user?.role === 'STUDENT';
    Promise.allSettled([
      courseService.getLessonFeedback(courseId, lessonId),
      isStudent ? courseService.getCourseReviews(courseId) : Promise.resolve(null),
    ])
      .then(([fbResult, revResult]) => {
        if (!mounted) return;
        if (fbResult.status === 'fulfilled') {
          setFeedbackData(fbResult.value);
          setSelectedUnderstanding(fbResult.value.myFeedback?.understanding ?? null);
        }
        if (revResult.status === 'fulfilled' && revResult.value) {
          setCourseRating(revResult.value.myReview?.rating ?? 5);
        }
      })
      .finally(() => {
        if (mounted) setIsLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [courseId, lessonId, user?.role]);

  const handleQuickUnderstanding = useCallback(
    async (understanding: 'EASY' | 'NEED_EXPLANATION') => {
      if (understanding === selectedUnderstanding || isUpdatingUnderstanding) return;
      const previousUnderstanding = selectedUnderstanding;
      setSelectedUnderstanding(understanding);
      setIsUpdatingUnderstanding(true);
      try {
        const res = await courseService.submitLessonFeedback(courseId, lessonId, {
          understanding,
        });
        setFeedbackData(res);
      } catch (err: unknown) {
        setSelectedUnderstanding(previousUnderstanding);
        toast.error(
          err instanceof Error ? err.message : 'Không thể gửi phản hồi bài giảng.',
        );
      } finally {
        setIsUpdatingUnderstanding(false);
      }
    },
    [courseId, lessonId, selectedUnderstanding, isUpdatingUnderstanding],
  );

  const handleSubmitCommentOnly = useCallback(async () => {
    const trimmed = comment.trim();
    if (!trimmed && !hasChangedRating) {
      toast.warning('Vui lòng nhập nội dung góp ý hoặc chọn số sao đánh giá.');
      return;
    }

    setIsSubmittingComment(true);
    try {
      if (trimmed) {
        const targetUnderstanding = selectedUnderstanding || 'NEED_EXPLANATION';
        setSelectedUnderstanding(targetUnderstanding);

        const [fbRes] = await Promise.all([
          courseService.submitLessonFeedback(courseId, lessonId, {
            understanding: targetUnderstanding,
            comment: trimmed,
            rating: courseRating,
          }),
          courseService.submitCourseReview(courseId, {
            rating: courseRating,
            comment: trimmed,
          }),
        ]);

        setFeedbackData(fbRes);
        setComment('');
        setHasChangedRating(false);
        toast.success('Đã lưu góp ý và đánh giá khóa học cho giảng viên!');
      } else {
        await courseService.submitCourseReview(courseId, {
          rating: courseRating,
        });
        setHasChangedRating(false);
        toast.success(`Đã lưu đánh giá ${courseRating}/5 sao cho khóa học!`);
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Không thể lưu góp ý.');
    } finally {
      setIsSubmittingComment(false);
    }
  }, [
    courseId,
    lessonId,
    selectedUnderstanding,
    comment,
    courseRating,
    hasChangedRating,
  ]);

  const handleDeleteFeedback = useCallback(
    async (feedbackId: string) => {
      if (deletingFeedbackId) return;
      setDeletingFeedbackId(feedbackId);
      try {
        const res = await courseService.deleteLessonFeedback(
          courseId,
          lessonId,
          feedbackId,
        );
        setFeedbackData(res);
        setSelectedUnderstanding(res.myFeedback?.understanding ?? null);
        toast.success('Đã xóa góp ý bài giảng.');
      } catch (err: unknown) {
        toast.error(err instanceof Error ? err.message : 'Không thể xóa góp ý.');
      } finally {
        setDeletingFeedbackId(null);
      }
    },
    [courseId, lessonId, deletingFeedbackId],
  );

  return (
    <div className="tku-lesson-feedback-card">
      <div className="tku-lesson-feedback-card__header">
        <div className="tku-lesson-feedback-card__heading-wrap">
          <div className="tku-lesson-feedback-card__icon" aria-hidden="true">
            <MessageSquareHeart size={19} />
          </div>
          <div>
            <div className="tku-lesson-feedback-card__title-row">
              <h4 className="tku-lesson-feedback-card__title">
                Cảm nhận &amp; Đánh giá bài học &ldquo;{lessonTitle}&rdquo;
              </h4>
            </div>
            <p className="tku-lesson-feedback-card__subtitle">
              Chọn mức độ hiểu bài, chấm sao khóa học và gửi góp ý trực tiếp cho giảng viên.
            </p>
          </div>
        </div>

        <div className="tku-lesson-feedback-rating-box">
          <span className="tku-lesson-feedback-rating-label">Đánh giá khóa học</span>
          <div className="tku-lesson-feedback-stars" role="group" aria-label="Chấm sao khóa học">
            {STAR_RATINGS.map((star) => (
              <button
                key={star}
                type="button"
                className="tku-lesson-feedback-star-btn"
                onClick={() => {
                  setCourseRating(star);
                  setHasChangedRating(true);
                }}
                title={`${star} sao`}
                aria-label={`${star} sao`}
              >
                <Star
                  size={17}
                  color="#f59e0b"
                  fill={star <= courseRating ? '#f59e0b' : 'none'}
                />
              </button>
            ))}
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="tku-lesson-feedback-loading">
          <Loader2 size={15} className="tku-learning-spinner" />
          <span>Đang tải trạng thái phản hồi...</span>
        </div>
      ) : (
        <>
          <div className="tku-lesson-feedback-actions">
            <button
              type="button"
              className={`tku-lesson-fb-choice tku-lesson-fb-choice--easy ${
                selectedUnderstanding === 'EASY' ? 'is-selected' : ''
              }`}
              onClick={() => void handleQuickUnderstanding('EASY')}
            >
              <span className="tku-lesson-fb-choice__icon">
                <ThumbsUp size={15} />
              </span>
              <span className="tku-lesson-fb-choice__text">
                <strong>Dễ hiểu</strong>
                <small>Nắm tốt nội dung bài giảng</small>
              </span>
              {selectedUnderstanding === 'EASY' && (
                <CheckCircle2 size={16} className="tku-lesson-fb-choice__check" />
              )}
            </button>

            <button
              type="button"
              className={`tku-lesson-fb-choice tku-lesson-fb-choice--need ${
                selectedUnderstanding === 'NEED_EXPLANATION' ? 'is-selected' : ''
              }`}
              onClick={() => void handleQuickUnderstanding('NEED_EXPLANATION')}
            >
              <span className="tku-lesson-fb-choice__icon">
                <HelpCircle size={15} />
              </span>
              <span className="tku-lesson-fb-choice__text">
                <strong>Cần giải thích thêm</strong>
                <small>Đoạn nào khó để giảng viên hỗ trợ</small>
              </span>
              {selectedUnderstanding === 'NEED_EXPLANATION' && (
                <CheckCircle2 size={16} className="tku-lesson-fb-choice__check" />
              )}
            </button>
          </div>

          <div className="tku-lesson-feedback-comment-row">
            <input
              type="text"
              className="tku-lesson-feedback-input"
              placeholder="Góp ý ngắn cho bài giảng hoặc cảm nhận chung về khóa học..."
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void handleSubmitCommentOnly();
                }
              }}
            />
            <button
              type="button"
              className="tku-lesson-feedback-submit"
              disabled={isSubmittingComment}
              onClick={() => void handleSubmitCommentOnly()}
            >
              {isSubmittingComment ? (
                <Loader2 size={14} className="tku-learning-spinner" />
              ) : (
                <Send size={14} />
              )}
              <span>Gửi góp ý</span>
            </button>
          </div>

          {feedbackData && feedbackData.feedbacks.length > 0 && (
            <div className="tku-lesson-feedback-list-section">
              <div className="tku-lesson-feedback-list-head">
                <span>Góp ý đã gửi ({feedbackData.feedbacks.length})</span>
              </div>

              <div className="tku-discussion__list">
                {feedbackData.feedbacks.map((fb) => {
                  const canDelete =
                    user?.id === fb.studentId ||
                    user?.role === 'ADMIN' ||
                    isCourseTeacher;
                  const isEasy = fb.understanding === 'EASY';

                  return (
                    <article key={fb.id} className="tku-discussion__card">
                      <div className="tku-discussion__card-header">
                        <div className="tku-discussion__author">
                          {fb.student.avatarUrl ? (
                            <img
                              src={fb.student.avatarUrl}
                              alt={fb.student.fullName}
                              className="tku-discussion__avatar"
                              referrerPolicy="no-referrer"
                            />
                          ) : (
                            <div className="tku-discussion__avatar-fallback">
                              {getInitials(fb.student.fullName)}
                            </div>
                          )}

                          <div className="tku-discussion__author-meta">
                            <div className="tku-discussion__author-top">
                              <span className="tku-discussion__author-name">
                                {fb.student.fullName}
                              </span>

                              {fb.student.role === 'TEACHER' && (
                                <span className="tku-discussion__role-badge tku-discussion__role-badge--teacher">
                                  <GraduationCap size={11} />
                                  <span>Giảng viên</span>
                                </span>
                              )}
                              {fb.student.role === 'ADMIN' && (
                                <span className="tku-discussion__role-badge tku-discussion__role-badge--admin">
                                  <ShieldCheck size={11} />
                                  <span>Quản trị viên</span>
                                </span>
                              )}
                            </div>

                            <div className="tku-discussion__post-time">
                              {new Date(fb.createdAt).toLocaleDateString('vi-VN')}
                            </div>
                          </div>
                        </div>

                        <div className="tku-lesson-fb-card-badges">
                          {typeof fb.rating === 'number' && fb.rating >= 1 && (
                            <span
                              className="tku-lesson-fb-stars-badge"
                              title={`Đánh giá khóa học ${fb.rating}/5 sao`}
                            >
                              {STAR_RATINGS.map((star) => (
                                <Star
                                  key={star}
                                  size={12}
                                  color="#f59e0b"
                                  fill={star <= (fb.rating ?? 0) ? '#f59e0b' : 'none'}
                                />
                              ))}
                              <span>{fb.rating}/5</span>
                            </span>
                          )}

                          <span
                            className={`tku-lesson-fb-badge ${
                              isEasy
                                ? 'tku-lesson-fb-badge--easy'
                                : 'tku-lesson-fb-badge--need'
                            }`}
                          >
                            {isEasy ? (
                              <>
                                <ThumbsUp size={11} />
                                <span>Dễ hiểu</span>
                              </>
                            ) : (
                              <>
                                <HelpCircle size={11} />
                                <span>Cần giải thích thêm</span>
                              </>
                            )}
                          </span>
                        </div>
                      </div>

                      <div className="tku-discussion__card-content">
                        <p>{fb.comment}</p>
                      </div>

                      {canDelete && (
                        <div className="tku-discussion__card-actions">
                          <button
                            type="button"
                            className="tku-discussion__action-btn tku-discussion__action-btn--delete"
                            onClick={() => void handleDeleteFeedback(fb.id)}
                            disabled={deletingFeedbackId === fb.id}
                            title="Xóa góp ý bài học"
                          >
                            {deletingFeedbackId === fb.id ? (
                              <Loader2 size={13} className="tku-learning-spinner" />
                            ) : (
                              <Trash2 size={13} />
                            )}
                            <span>Xóa</span>
                          </button>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default LessonFeedbackCard;
