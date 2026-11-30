import {
  CheckCircle2,
  GraduationCap,
  Loader2,
  MessageSquare,
  Pencil,
  Trash2,
} from 'lucide-react';
import React from 'react';
import type { TeacherEvaluationItem } from '../../services/course.service';
import './teacherEvaluationFeed.css';

interface TeacherEvaluationFeedProps {
  evaluations: TeacherEvaluationItem[];
  courseTitle?: string;
  studentName?: string;
  statusLabel?: string;
  emptyTitle?: string;
  emptyDescription?: string;
  editingNoteId?: string | null;
  deletingNoteId?: string | null;
  onEdit?: (item: TeacherEvaluationItem) => void;
  onDelete?: (noteId: string) => void;
}

const formatRelativeDateTime = (dateStr: string): string => {
  try {
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffSec = Math.floor(diffMs / 1000);
    const diffMin = Math.floor(diffSec / 60);
    const diffHour = Math.floor(diffMin / 60);
    const diffDay = Math.floor(diffHour / 24);

    if (diffSec < 45) return 'Vừa xong';
    if (diffMin < 60) return `${diffMin} phút trước`;
    if (diffHour < 24) return `${diffHour} giờ trước`;
    if (diffDay < 7) return `${diffDay} ngày trước`;
    return date.toLocaleDateString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  } catch {
    return 'Gần đây';
  }
};

const getAuthorInitials = (name?: string): string => {
  if (!name) return 'GV';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
};

export const TeacherEvaluationFeed: React.FC<TeacherEvaluationFeedProps> = React.memo(({
  evaluations,
  courseTitle,
  studentName,
  statusLabel = 'Đã gửi học sinh',
  emptyTitle = 'Chưa có nhận xét nào được lưu',
  emptyDescription = 'Các nhận xét sau khi lưu sẽ hiển thị thành danh sách bình luận tại đây.',
  editingNoteId,
  deletingNoteId,
  onEdit,
  onDelete,
}) => {
  if (evaluations.length === 0) {
    return (
      <div className="tku-eval-empty">
        <div className="tku-eval-empty__icon">
          <MessageSquare size={26} />
        </div>
        <h4 className="tku-eval-empty__title">{emptyTitle}</h4>
        <p className="tku-eval-empty__desc">{emptyDescription}</p>
      </div>
    );
  }

  return (
    <div className="tku-eval-feed-list">
      {evaluations.map((item) => {
        const isEditing = editingNoteId === item.id;
        const isDeleting = deletingNoteId === item.id;
        const hasActions = Boolean(onEdit || onDelete);

        return (
          <article
            key={item.id}
            className={`tku-eval-card ${isEditing ? 'is-editing' : ''}`}
          >
            {/* Header matching LessonDiscussionPane card */}
            <div className="tku-eval-card__header">
              <div className="tku-eval-card__author">
                {item.teacher.avatarUrl ? (
                  <img
                    src={item.teacher.avatarUrl}
                    alt={item.teacher.fullName}
                    className="tku-eval-card__avatar"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="tku-eval-card__avatar-fallback">
                    {getAuthorInitials(item.teacher.fullName)}
                  </div>
                )}

                <div className="tku-eval-card__meta">
                  <div className="tku-eval-card__author-top">
                    <span className="tku-eval-card__name">
                      {item.teacher.fullName}
                    </span>
                    <span className="tku-eval-role-badge">
                      <GraduationCap size={11} />
                      <span>Giảng viên</span>
                    </span>
                    <span className="tku-eval-sent-badge">
                      <CheckCircle2 size={11} />
                      <span>{statusLabel}</span>
                    </span>
                  </div>

                  <div className="tku-eval-card__post-time">
                    <span>
                      {formatRelativeDateTime(item.updatedAt || item.createdAt)}
                      {item.updatedAt ? ' (đã chỉnh sửa)' : ''}
                    </span>
                    {courseTitle && (
                      <>
                        <span className="tku-eval-card__sep">•</span>
                        <span title={courseTitle}>{courseTitle}</span>
                      </>
                    )}
                    {studentName && (
                      <>
                        <span className="tku-eval-card__sep">•</span>
                        <span>Gửi tới {studentName}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Body content */}
            <div className="tku-eval-card__body">
              <p>{item.content}</p>
            </div>

            {/* Bottom action bar matching LessonDiscussionPane card */}
            {hasActions && (
              <div className="tku-eval-card__actions">
                {onEdit && (
                  <button
                    type="button"
                    className="tku-eval-action-btn tku-eval-action-btn--edit"
                    onClick={() => onEdit(item)}
                    disabled={isDeleting}
                  >
                    <Pencil size={13} />
                    <span>Chỉnh sửa</span>
                  </button>
                )}

                {onDelete && (
                  <button
                    type="button"
                    className="tku-eval-action-btn tku-eval-action-btn--delete"
                    onClick={() => onDelete(item.id)}
                    disabled={isDeleting}
                  >
                    {isDeleting ? (
                      <>
                        <Loader2 size={13} className="tku-eval-spin" />
                        <span>Đang xóa...</span>
                      </>
                    ) : (
                      <>
                        <Trash2 size={13} />
                        <span>Xóa</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
});
TeacherEvaluationFeed.displayName = 'TeacherEvaluationFeed';
