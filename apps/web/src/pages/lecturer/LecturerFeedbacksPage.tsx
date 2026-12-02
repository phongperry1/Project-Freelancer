import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  BookOpen,
  ExternalLink,
  Filter,
  Loader2,
  MessageSquare,
  MessageSquareHeart,
  Star,
  ThumbsUp,
} from 'lucide-react';
import { CustomSelect, type CustomSelectOption } from '../../components/common/CustomSelect';
import {
  lecturerService,
  type LecturerCourseItem,
  type LecturerFeedbackAnalyticsResponse,
} from '../../services/lecturer.service';
import { toast } from '../../context/toastService';
import { formatDateTime } from '../../utils/dateFormat';
import './lecturerFeedbacks.css';

interface FeedbackEmptyStateProps {
  icon: React.ReactNode;
  message: string;
}

const FeedbackEmptyState: React.FC<FeedbackEmptyStateProps> = ({ icon, message }) => (
  <div className="tku-fb-empty">
    <div className="tku-fb-empty__icon" aria-hidden="true">
      {icon}
    </div>
    <p className="tku-fb-empty__text">{message}</p>
  </div>
);

export const LecturerFeedbacksPage: React.FC = () => {
  const [courses, setCourses] = useState<LecturerCourseItem[]>([]);
  const [data, setData] = useState<LecturerFeedbackAnalyticsResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const analyticsReqIdRef = useRef(0);

  const [activeTab, setActiveTab] = useState<'LESSONS' | 'COMMENTS' | 'REVIEWS'>('LESSONS');
  const [courseFilter, setCourseFilter] = useState<string>('ALL');
  const [understandingFilter, setUnderstandingFilter] = useState<
    'ALL' | 'EASY' | 'NEED_EXPLANATION'
  >('ALL');

  // Load teacher's courses once on mount
  useEffect(() => {
    let mounted = true;
    lecturerService
      .getMyCourses()
      .then((res) => {
        if (mounted) setCourses(res.courses || []);
      })
      .catch(() => {
        // ignore secondary filter load error
      });
    return () => {
      mounted = false;
      analyticsReqIdRef.current += 1;
    };
  }, []);

  useEffect(() => {
    const requestId = ++analyticsReqIdRef.current;
    lecturerService
      .getFeedbackAnalytics({
        courseId: courseFilter,
        understanding: understandingFilter,
      })
      .then((analyticsRes) => {
        if (requestId !== analyticsReqIdRef.current) return;
        setData(analyticsRes);
      })
      .catch((err: unknown) => {
        if (requestId !== analyticsReqIdRef.current) return;
        toast.error(
          err instanceof Error ? err.message : 'Không thể tải dữ liệu phản hồi.',
        );
      })
      .finally(() => {
        if (requestId === analyticsReqIdRef.current) {
          setIsLoading(false);
        }
      });
  }, [courseFilter, understandingFilter]);

  const handleCourseFilterChange = useCallback((val: string) => {
    setCourseFilter(val);
  }, []);

  const handleUnderstandingChange = useCallback((val: string) => {
    setUnderstandingFilter(val as 'ALL' | 'EASY' | 'NEED_EXPLANATION');
  }, []);

  const stats = data?.stats;

  const courseOptions = useMemo<CustomSelectOption[]>(
    () => [
      { value: 'ALL', label: 'Tất cả khóa học' },
      ...courses.map((c) => ({ value: c.id, label: c.title })),
    ],
    [courses],
  );

  const understandingOptions = useMemo<CustomSelectOption[]>(
    () => [
      { value: 'ALL', label: 'Tất cả mức độ hiểu bài' },
      { value: 'NEED_EXPLANATION', label: 'Cần giải thích thêm' },
      { value: 'EASY', label: 'Dễ hiểu' },
    ],
    [],
  );

  return (
    <div className="tku-fb-page">
      <section className="tku-fb-banner">
        <div className="tku-fb-banner__content">
          <div className="tku-fb-banner__pill">
            <MessageSquareHeart size={13} />
            <span>Chất lượng giảng dạy &amp; Phản hồi</span>
          </div>
          <h1 className="tku-fb-banner__title">
            Phản hồi &amp; Đánh giá chất lượng bài giảng
          </h1>
          <p className="tku-fb-banner__desc">
            Theo dõi bài giảng nào học sinh dễ hiểu hoặc đang vướng mắc để kịp thời giải đáp và cải thiện giáo trình.
          </p>
        </div>
      </section>

      <section className="tku-fb-stats">
        <div className="tku-fb-stat-card">
          <div className="tku-fb-stat-card__icon tku-fb-stat-card__icon--blue">
            <MessageSquare size={22} />
          </div>
          <div className="tku-fb-stat-card__info">
            <span className="tku-fb-stat-card__label">Tổng phản hồi bài học</span>
            <span className="tku-fb-stat-card__value">{stats?.totalFeedbacks ?? 0}</span>
          </div>
        </div>
        <div className="tku-fb-stat-card">
          <div className="tku-fb-stat-card__icon tku-fb-stat-card__icon--emerald">
            <ThumbsUp size={22} />
          </div>
          <div className="tku-fb-stat-card__info">
            <span className="tku-fb-stat-card__label">Tỷ lệ Dễ hiểu</span>
            <span className="tku-fb-stat-card__value tku-fb-stat-card__value--emerald">
              {stats?.easyPercent ?? 0}%
            </span>
          </div>
        </div>
        <div className="tku-fb-stat-card">
          <div className="tku-fb-stat-card__icon tku-fb-stat-card__icon--amber">
            <AlertCircle size={22} />
          </div>
          <div className="tku-fb-stat-card__info">
            <span className="tku-fb-stat-card__label">Lượt cần giải thích thêm</span>
            <span className="tku-fb-stat-card__value tku-fb-stat-card__value--amber">
              {stats?.needExplanationCount ?? 0}
            </span>
          </div>
        </div>
        <div className="tku-fb-stat-card">
          <div className="tku-fb-stat-card__icon tku-fb-stat-card__icon--indigo">
            <Star size={22} />
          </div>
          <div className="tku-fb-stat-card__info">
            <span className="tku-fb-stat-card__label">Điểm đánh giá khóa học</span>
            <span className="tku-fb-stat-card__value tku-fb-stat-card__value--primary">
              {stats?.averageCourseRating !== null && stats?.averageCourseRating !== undefined
                ? `${stats.averageCourseRating} / 5 (${stats.totalCourseReviews})`
                : 'Chưa có'}
            </span>
          </div>
        </div>
      </section>

      <section className="tku-fb-controls">
        <div className="tku-fb-tabs">
          <button
            type="button"
            className={`tku-fb-tab ${activeTab === 'LESSONS' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('LESSONS')}
          >
            Thống kê theo bài giảng ({data?.lessonBreakdown.length ?? 0})
          </button>
          <button
            type="button"
            className={`tku-fb-tab ${activeTab === 'COMMENTS' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('COMMENTS')}
          >
            Góp ý bài giảng ({data?.recentFeedbacks.length ?? 0})
          </button>
          <button
            type="button"
            className={`tku-fb-tab ${activeTab === 'REVIEWS' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('REVIEWS')}
          >
            Đánh giá khóa học ({data?.courseReviews.length ?? 0})
          </button>
        </div>

        <div className="tku-fb-filter-selects">
          <CustomSelect
            value={courseFilter}
            onChange={handleCourseFilterChange}
            options={courseOptions}
            icon={<BookOpen size={14} />}
            ariaLabel="Lọc theo khóa học"
            defaultValue="ALL"
            className="tku-fb-custom-select"
          />

          {activeTab !== 'REVIEWS' && (
            <CustomSelect
              value={understandingFilter}
              onChange={handleUnderstandingChange}
              options={understandingOptions}
              icon={<Filter size={14} />}
              ariaLabel="Lọc mức độ hiểu bài"
              defaultValue="ALL"
              className="tku-fb-custom-select"
            />
          )}
        </div>
      </section>

      {isLoading && !data ? (
        <div className="tku-lecturer-loading-wrapper tku-fb-loading">
          <Loader2 size={32} className="tku-lecturer-spin-icon" />
          <span>Đang tải dữ liệu phản hồi học sinh...</span>
        </div>
      ) : activeTab === 'LESSONS' ? (
        <section className="tku-fb-card">
          {!data?.lessonBreakdown.length ? (
            <FeedbackEmptyState
              icon={<MessageSquareHeart size={26} />}
              message="Chưa có phản hồi bài giảng nào khớp bộ lọc hiện tại."
            />
          ) : (
            <div className="tku-fb-table-wrap">
              <table className="tku-fb-table">
                <thead>
                  <tr>
                    <th className="tku-fb-col-lesson">Bài giảng &amp; Chương</th>
                    <th className="tku-fb-col-course">Khóa học</th>
                    <th className="tku-fb-col-metric">Dễ hiểu</th>
                    <th className="tku-fb-col-metric">Cần giải thích thêm</th>
                    <th className="tku-fb-col-rate">Tỷ lệ cần hỗ trợ</th>
                    <th className="tku-fb-col-action">Điều hướng</th>
                  </tr>
                </thead>
                <tbody>
                  {data.lessonBreakdown.map((item) => (
                    <tr key={item.lessonId}>
                      <td className="tku-fb-col-lesson">
                        <div className="tku-fb-lesson-title">{item.lessonTitle}</div>
                        <div className="tku-fb-lesson-chapter">{item.chapterTitle}</div>
                      </td>
                      <td className="tku-fb-col-course">
                        <span className="tku-fb-course-tag" title={item.courseTitle}>
                          <BookOpen size={12} className="tku-fb-course-tag__icon" />
                          <span>{item.courseTitle}</span>
                        </span>
                      </td>
                      <td className="tku-fb-col-metric">
                        <span className="tku-fb-pill tku-fb-pill--easy">
                          <ThumbsUp size={12} />
                          <span>{item.easyCount}</span>
                        </span>
                      </td>
                      <td className="tku-fb-col-metric">
                        <span className="tku-fb-pill tku-fb-pill--need">
                          <AlertCircle size={12} />
                          <span>{item.needExplanationCount}</span>
                        </span>
                      </td>
                      <td className="tku-fb-col-rate">
                        <span
                          className={`tku-fb-rate ${
                            item.needRate > 0 ? 'tku-fb-rate--alert' : ''
                          }`}
                        >
                          <strong>{item.needRate}%</strong>{' '}
                          <span className="tku-fb-rate-count">({item.totalCount} lượt)</span>
                        </span>
                      </td>
                      <td className="tku-fb-col-action">
                        <Link
                          to={`/lecturer/courses/${item.courseId}/curriculum`}
                          className="tku-fb-curriculum-link"
                        >
                          <span>Mở giáo trình</span>
                          <ExternalLink size={13} />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : activeTab === 'COMMENTS' ? (
        <section className="tku-fb-card">
          {!data?.recentFeedbacks.length ? (
            <FeedbackEmptyState
              icon={<MessageSquare size={26} />}
              message="Chưa có góp ý chi tiết nào từ học sinh cho bộ lọc này."
            />
          ) : (
            <div className="tku-fb-list">
              {data.recentFeedbacks.map((fb) => (
                <div key={fb.id} className="tku-fb-item">
                  <div className="tku-fb-item__head">
                    <div className="tku-fb-item-author">
                      <strong>{fb.studentName}</strong>
                      <span className="tku-fb-item-context">
                        • {fb.courseTitle} → {fb.lessonTitle}
                      </span>
                    </div>
                    <div className="tku-fb-item-meta">
                      <span
                        className={`tku-fb-pill ${
                          fb.understanding === 'EASY'
                            ? 'tku-fb-pill--easy'
                            : 'tku-fb-pill--need'
                        }`}
                      >
                        {fb.understanding === 'EASY' ? (
                          <>
                            <ThumbsUp size={11} />
                            <span>Dễ hiểu</span>
                          </>
                        ) : (
                          <>
                            <AlertCircle size={11} />
                            <span>Cần giải thích thêm</span>
                          </>
                        )}
                      </span>
                      <span className="tku-fb-item-date">
                        {formatDateTime(fb.updatedAt)}
                      </span>
                    </div>
                  </div>
                  {fb.comment ? (
                    <p className="tku-fb-comment">
                      <MessageSquare size={13} className="tku-fb-comment__icon" />
                      <span>{fb.comment}</span>
                    </p>
                  ) : (
                    <span className="tku-fb-no-comment">
                      Học sinh chỉ gửi đánh giá nhanh, không kèm lời nhắn.
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      ) : (
        <section className="tku-fb-card">
          {!data?.courseReviews.length ? (
            <FeedbackEmptyState
              icon={<Star size={26} />}
              message="Chưa có học sinh nào đánh giá khóa học."
            />
          ) : (
            <div className="tku-fb-list">
              {data.courseReviews.map((rev) => (
                <div key={rev.id} className="tku-fb-item">
                  <div className="tku-fb-item__head">
                    <div className="tku-fb-item-author">
                      <strong>{rev.studentName}</strong>
                      <span className="tku-fb-item-context">• {rev.courseTitle}</span>
                    </div>
                    <div className="tku-fb-item-meta">
                      <div className="tku-fb-stars" aria-label={`${rev.rating} sao`}>
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            size={14}
                            fill={s <= rev.rating ? '#f59e0b' : 'none'}
                          />
                        ))}
                      </div>
                      <span className="tku-fb-item-date">
                        {formatDateTime(rev.updatedAt)}
                      </span>
                    </div>
                  </div>
                  {rev.comment && <p className="tku-fb-comment">{rev.comment}</p>}
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};

export default LecturerFeedbacksPage;
