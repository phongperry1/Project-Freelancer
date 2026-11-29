import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ExternalLink,
  Loader2,
  MessageSquare,
  Star,
  ThumbsUp,
} from 'lucide-react';
import {
  lecturerService,
  type LecturerCourseItem,
  type LecturerFeedbackAnalyticsResponse,
} from '../../services/lecturer.service';
import { toast } from '../../context/toastService';
import './lecturerFeedbacks.css';

export const LecturerFeedbacksPage: React.FC = () => {
  const [courses, setCourses] = useState<LecturerCourseItem[]>([]);
  const [data, setData] = useState<LecturerFeedbackAnalyticsResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);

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
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    lecturerService
      .getFeedbackAnalytics({
        courseId: courseFilter,
        understanding: understandingFilter,
      })
      .then((analyticsRes) => {
        if (!mounted) return;
        setData(analyticsRes);
      })
      .catch((err: unknown) => {
        if (!mounted) return;
        toast.error(
          err instanceof Error ? err.message : 'Không thể tải dữ liệu phản hồi.',
        );
      })
      .finally(() => {
        if (mounted) setIsLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [courseFilter, understandingFilter]);

  const stats = data?.stats;

  return (
    <div className="tku-fb-page">
      <header className="tku-fb-header">
        <div>
          <h1 className="tku-fb-title">Phản hồi & Đánh giá chất lượng bài giảng</h1>
          <p className="tku-fb-subtitle">
            Theo dõi bài giảng nào học sinh dễ hiểu hoặc đang vướng mắc để kịp thời ghim hướng dẫn.
          </p>
        </div>
      </header>

      <section className="tku-fb-stats">
        <div className="tku-fb-stat-card">
          <span className="tku-fb-stat-card__label">Tổng phản hồi bài học</span>
          <span className="tku-fb-stat-card__value">{stats?.totalFeedbacks ?? 0}</span>
        </div>
        <div className="tku-fb-stat-card">
          <span className="tku-fb-stat-card__label">Tỷ lệ Dễ hiểu</span>
          <span className="tku-fb-stat-card__value" style={{ color: '#059669' }}>
            {stats?.easyPercent ?? 0}%
          </span>
        </div>
        <div className="tku-fb-stat-card">
          <span className="tku-fb-stat-card__label">Lượt cần giải thích thêm</span>
          <span className="tku-fb-stat-card__value" style={{ color: '#d97706' }}>
            {stats?.needExplanationCount ?? 0}
          </span>
        </div>
        <div className="tku-fb-stat-card">
          <span className="tku-fb-stat-card__label">Điểm đánh giá khóa học</span>
          <span className="tku-fb-stat-card__value" style={{ color: '#1d68f2' }}>
            {stats?.averageCourseRating !== null && stats?.averageCourseRating !== undefined
              ? `${stats.averageCourseRating} / 5 (${stats.totalCourseReviews})`
              : 'Chưa có'}
          </span>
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
          <select
            className="tku-fb-select"
            value={courseFilter}
            onChange={(e) => {
              setIsLoading(true);
              setCourseFilter(e.target.value);
            }}
            aria-label="Lọc theo khóa học"
          >
            <option value="ALL">Tất cả khóa học</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>

          {activeTab !== 'REVIEWS' && (
            <select
              className="tku-fb-select"
              value={understandingFilter}
              onChange={(e) => {
                setIsLoading(true);
                setUnderstandingFilter(
                  e.target.value as 'ALL' | 'EASY' | 'NEED_EXPLANATION',
                );
              }}
              aria-label="Lọc mức độ hiểu bài"
            >
              <option value="ALL">Tất cả mức độ hiểu bài</option>
              <option value="NEED_EXPLANATION">Cần giải thích thêm</option>
              <option value="EASY">Dễ hiểu</option>
            </select>
          )}
        </div>
      </section>

      {isLoading ? (
        <div className="tku-lecturer-loading-wrapper" style={{ minHeight: '260px' }}>
          <Loader2 size={32} className="tku-lecturer-spin-icon" />
          <span>Đang tải dữ liệu phản hồi học sinh...</span>
        </div>
      ) : activeTab === 'LESSONS' ? (
        <section className="tku-fb-card">
          {!data?.lessonBreakdown.length ? (
            <div className="tku-fb-empty">
              Chưa có phản hồi bài giảng nào khớp bộ lọc hiện tại.
            </div>
          ) : (
            <div className="tku-fb-table-wrap">
              <table className="tku-fb-table">
                <thead>
                  <tr>
                    <th>Bài giảng & Chương</th>
                    <th>Khóa học</th>
                    <th>Dễ hiểu</th>
                    <th>Cần giải thích thêm</th>
                    <th>Tỷ lệ cần hỗ trợ</th>
                    <th style={{ textAlign: 'right' }}>Điều hướng</th>
                  </tr>
                </thead>
                <tbody>
                  {data.lessonBreakdown.map((item) => (
                    <tr key={item.lessonId}>
                      <td>
                        <strong>{item.lessonTitle}</strong>
                        <div style={{ fontSize: '12px', color: '#64748b', marginTop: 2 }}>
                          {item.chapterTitle}
                        </div>
                      </td>
                      <td>{item.courseTitle}</td>
                      <td>
                        <span className="tku-fb-pill tku-fb-pill--easy">
                          <ThumbsUp size={12} />
                          <span>{item.easyCount}</span>
                        </span>
                      </td>
                      <td>
                        <span className="tku-fb-pill tku-fb-pill--need">
                          <AlertCircle size={12} />
                          <span>{item.needExplanationCount}</span>
                        </span>
                      </td>
                      <td>
                        <strong>{item.needRate}%</strong> ({item.totalCount} lượt)
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <Link
                          to={`/lecturer/courses/${item.courseId}/curriculum`}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 5,
                            fontSize: '12.5px',
                            fontWeight: 600,
                            color: '#1d68f2',
                            textDecoration: 'none',
                          }}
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
            <div className="tku-fb-empty">
              Chưa có góp ý chi tiết nào từ học sinh cho bộ lọc này.
            </div>
          ) : (
            <div className="tku-fb-list">
              {data.recentFeedbacks.map((fb) => (
                <div key={fb.id} className="tku-fb-item">
                  <div className="tku-fb-item__head">
                    <div>
                      <strong>{fb.studentName}</strong>{' '}
                      <span style={{ color: '#64748b', fontSize: '12.5px' }}>
                        • {fb.courseTitle} → {fb.lessonTitle}
                      </span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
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
                      <span style={{ fontSize: '12px', color: '#94a3b8' }}>
                        {new Date(fb.updatedAt).toLocaleString('vi-VN')}
                      </span>
                    </div>
                  </div>
                  {fb.comment ? (
                    <p className="tku-fb-comment">
                      <MessageSquare
                        size={13}
                        style={{ verticalAlign: 'middle', marginRight: 6, color: '#64748b' }}
                      />
                      {fb.comment}
                    </p>
                  ) : (
                    <span style={{ fontSize: '12.5px', color: '#94a3b8', fontStyle: 'italic' }}>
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
            <div className="tku-fb-empty">
              Chưa có học sinh nào đánh giá khóa học.
            </div>
          ) : (
            <div className="tku-fb-list">
              {data.courseReviews.map((rev) => (
                <div key={rev.id} className="tku-fb-item">
                  <div className="tku-fb-item__head">
                    <div>
                      <strong>{rev.studentName}</strong>{' '}
                      <span style={{ color: '#64748b', fontSize: '12.5px' }}>
                        • {rev.courseTitle}
                      </span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <div className="tku-fb-stars" aria-label={`${rev.rating} sao`}>
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            size={14}
                            fill={s <= rev.rating ? '#f59e0b' : 'none'}
                          />
                        ))}
                      </div>
                      <span style={{ fontSize: '12px', color: '#94a3b8' }}>
                        {new Date(rev.updatedAt).toLocaleString('vi-VN')}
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
