import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  HelpCircle,
  Loader2,
  Send,
  Star,
  ThumbsUp,
} from 'lucide-react';
import {
  courseService,
  type CourseReviewsResponse,
  type LessonFeedbackResponse,
} from '../../../services/course.service';
import { toast } from '../../../context/useToast';

interface LessonFeedbackCardProps {
  courseId: string;
  lessonId: string;
  lessonTitle: string;
}

export const LessonFeedbackCard: React.FC<LessonFeedbackCardProps> = ({
  courseId,
  lessonId,
  lessonTitle,
}) => {
  const [feedbackData, setFeedbackData] = useState<LessonFeedbackResponse | null>(null);
  const [selectedUnderstanding, setSelectedUnderstanding] = useState<
    'EASY' | 'NEED_EXPLANATION' | null
  >(null);
  const [comment, setComment] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [showCourseReview, setShowCourseReview] = useState(false);
  const [courseReviewsData, setCourseReviewsData] =
    useState<CourseReviewsResponse | null>(null);
  const [courseRating, setCourseRating] = useState<number>(5);
  const [courseReviewComment, setCourseReviewComment] = useState('');
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);

  useEffect(() => {
    let mounted = true;
    courseService
      .getLessonFeedback(courseId, lessonId)
      .then((res) => {
        if (!mounted) return;
        setFeedbackData(res);
        setSelectedUnderstanding(res.myFeedback?.understanding ?? null);
        setComment(res.myFeedback?.comment ?? '');
      })
      .catch(() => {
        // Bỏ qua nếu chưa thể tải ngay
      })
      .finally(() => {
        if (mounted) setIsLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [courseId, lessonId]);

  const handleQuickUnderstanding = useCallback(
    async (understanding: 'EASY' | 'NEED_EXPLANATION') => {
      setSelectedUnderstanding(understanding);
      setIsSubmitting(true);
      try {
        const res = await courseService.submitLessonFeedback(courseId, lessonId, {
          understanding,
          comment: comment.trim() || undefined,
        });
        setFeedbackData(res);
        toast.success(
          understanding === 'EASY'
            ? 'Cảm ơn phản hồi của bạn! Đã ghi nhận bài giảng dễ hiểu.'
            : 'Đã gửi phản hồi để giảng viên bổ sung giải thích chi tiết hơn.',
        );
      } catch (err: unknown) {
        toast.error(
          err instanceof Error ? err.message : 'Không thể gửi phản hồi bài giảng.',
        );
      } finally {
        setIsSubmitting(false);
      }
    },
    [courseId, lessonId, comment],
  );

  const handleSubmitCommentOnly = useCallback(async () => {
    const targetUnderstanding = selectedUnderstanding || 'NEED_EXPLANATION';
    setSelectedUnderstanding(targetUnderstanding);
    setIsSubmitting(true);
    try {
      const res = await courseService.submitLessonFeedback(courseId, lessonId, {
        understanding: targetUnderstanding,
        comment: comment.trim() || undefined,
      });
      setFeedbackData(res);
      toast.success('Đã lưu góp ý chất lượng bài giảng cho giảng viên.');
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Không thể lưu góp ý.');
    } finally {
      setIsSubmitting(false);
    }
  }, [courseId, lessonId, selectedUnderstanding, comment]);

  const handleToggleCourseReview = useCallback(async () => {
    const nextOpen = !showCourseReview;
    setShowCourseReview(nextOpen);
    if (nextOpen && !courseReviewsData) {
      try {
        const res = await courseService.getCourseReviews(courseId);
        setCourseReviewsData(res);
        if (res.myReview) {
          setCourseRating(res.myReview.rating);
          setCourseReviewComment(res.myReview.comment ?? '');
        }
      } catch {
        // ignore
      }
    }
  }, [showCourseReview, courseReviewsData, courseId]);

  const handleSubmitCourseReview = useCallback(async () => {
    setIsSubmittingReview(true);
    try {
      const res = await courseService.submitCourseReview(courseId, {
        rating: courseRating,
        comment: courseReviewComment.trim() || undefined,
      });
      setCourseReviewsData(res);
      toast.success('Cảm ơn bạn đã gửi đánh giá chất lượng khóa học!');
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : 'Không thể gửi đánh giá khóa học.',
      );
    } finally {
      setIsSubmittingReview(false);
    }
  }, [courseId, courseRating, courseReviewComment]);

  const summary = feedbackData?.summary;

  return (
    <div className="tku-lesson-feedback-card">
      <div className="tku-lesson-feedback-card__header">
        <div>
          <h4 className="tku-lesson-feedback-card__title">
            Cảm nhận của bạn về bài học "{lessonTitle}"
          </h4>
          <p className="tku-lesson-feedback-card__subtitle">
            Phản hồi giúp giảng viên biết nội dung nào dễ hiểu hoặc cần giải thích kỹ hơn.
            {summary && summary.totalCount > 0 && (
              <span style={{ marginLeft: 6, color: '#059669', fontWeight: 600 }}>
                ({summary.easyCount} dễ hiểu • {summary.needExplanationCount} cần giải thích thêm)
              </span>
            )}
          </p>
        </div>

        <button
          type="button"
          className="tku-lesson-feedback-course-btn"
          onClick={() => void handleToggleCourseReview()}
        >
          <Star size={14} fill="#f59e0b" color="#f59e0b" />
          <span>{showCourseReview ? 'Ẩn đánh giá khóa học' : 'Đánh giá khóa học'}</span>
        </button>
      </div>

      {isLoading ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#64748b', fontSize: 13 }}>
          <Loader2 size={15} className="tku-learning-spin" />
          <span>Đang tải trạng thái phản hồi...</span>
        </div>
      ) : (
        <>
          <div className="tku-lesson-feedback-actions">
            <button
              type="button"
              disabled={isSubmitting}
              className={`tku-lesson-fb-choice tku-lesson-fb-choice--easy ${
                selectedUnderstanding === 'EASY' ? 'is-selected' : ''
              }`}
              onClick={() => void handleQuickUnderstanding('EASY')}
            >
              <ThumbsUp size={15} />
              <span>Dễ hiểu</span>
              {selectedUnderstanding === 'EASY' && <CheckCircle2 size={14} />}
            </button>

            <button
              type="button"
              disabled={isSubmitting}
              className={`tku-lesson-fb-choice tku-lesson-fb-choice--need ${
                selectedUnderstanding === 'NEED_EXPLANATION' ? 'is-selected' : ''
              }`}
              onClick={() => void handleQuickUnderstanding('NEED_EXPLANATION')}
            >
              <HelpCircle size={15} />
              <span>Cần giải thích thêm</span>
              {selectedUnderstanding === 'NEED_EXPLANATION' && <CheckCircle2 size={14} />}
            </button>
          </div>

          <div className="tku-lesson-feedback-comment-row">
            <input
              type="text"
              className="tku-lesson-feedback-input"
              placeholder="Góp ý ngắn cho giảng viên (ví dụ: đoạn cân bằng phương trình hơi nhanh)..."
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
            <button
              type="button"
              className="tku-lesson-feedback-submit"
              disabled={isSubmitting}
              onClick={() => void handleSubmitCommentOnly()}
            >
              <Send size={14} />
              <span>Gửi góp ý</span>
            </button>
          </div>
        </>
      )}

      {showCourseReview && (
        <div className="tku-course-inline-review">
          <div className="tku-course-inline-review__top">
            <span style={{ fontSize: 13, fontWeight: 700, color: '#0f172a' }}>
              Đánh giá tổng thể khóa học
              {courseReviewsData?.averageRating !== null &&
              courseReviewsData?.averageRating !== undefined
                ? ` (TB ${courseReviewsData.averageRating}/5 từ ${courseReviewsData.totalReviews} lượt)`
                : ''}
            </span>
            <div style={{ display: 'inline-flex', gap: 4 }}>
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setCourseRating(star)}
                  style={{
                    background: 'none',
                    border: 'none',
                    padding: 2,
                    cursor: 'pointer',
                  }}
                  title={`${star} sao`}
                >
                  <Star
                    size={18}
                    color="#f59e0b"
                    fill={star <= courseRating ? '#f59e0b' : 'none'}
                  />
                </button>
              ))}
            </div>
          </div>

          <div className="tku-lesson-feedback-comment-row">
            <input
              type="text"
              className="tku-lesson-feedback-input"
              placeholder="Chia sẻ cảm nhận chung của bạn về khóa học..."
              value={courseReviewComment}
              onChange={(e) => setCourseReviewComment(e.target.value)}
            />
            <button
              type="button"
              className="tku-lesson-feedback-submit"
              disabled={isSubmittingReview}
              onClick={() => void handleSubmitCourseReview()}
            >
              {isSubmittingReview ? (
                <Loader2 size={14} className="tku-learning-spin" />
              ) : (
                <Send size={14} />
              )}
              <span>Lưu đánh giá</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default LessonFeedbackCard;
