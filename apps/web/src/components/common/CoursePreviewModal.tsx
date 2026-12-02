import React, { useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { SafeExternalLink } from './SafeExternalLink';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  FileText,
  GraduationCap,
  KeyRound,
  Layers,
  Lock,
  LogIn,
  PlayCircle,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Video,
  X,
} from 'lucide-react';
import type {
  CoursePreviewLesson,
  PublicCourseDetailChapter,
} from '../../services/course.service';
import {
  formatChapterDisplayTitle,
  formatLessonDisplayTitle,
} from '../../utils/courseDisplay';
import { getYouTubeEmbedUrl, isDirectVideoUrl } from '../../utils/videoUrl';
import './coursePreviewModal.css';

interface CoursePreviewModalProps {
  courseTitle: string;
  teacherName: string;
  chapterCount: number;
  lessonCount: number;
  chapters: PublicCourseDetailChapter[];
  previewLesson: CoursePreviewLesson;
  isAuthenticated: boolean;
  isStaff: boolean;
  onClose: () => void;
  onActivateKey: () => void;
  onRequestLogin: () => void;
}

const COURSE_BENEFITS: ReadonlyArray<{
  icon: React.ReactNode;
  label: string;
}> = [
  { icon: <Video size={14} />, label: 'Video bài giảng HD đầy đủ' },
  { icon: <FileText size={14} />, label: 'Tài liệu PDF & Flashcards' },
  { icon: <Sparkles size={14} />, label: 'Gia sư AI hỏi đáp 24/7' },
  { icon: <CheckCircle2 size={14} />, label: 'Lưu tiến độ & Chứng nhận' },
];

/**
 * Modal xem video học thử miễn phí — đồng bộ giao diện Phòng học TKU (2 cột: Player + Lộ trình khóa học).
 */
export const CoursePreviewModal: React.FC<CoursePreviewModalProps> = ({
  courseTitle,
  teacherName,
  chapterCount,
  lessonCount,
  chapters,
  previewLesson,
  isAuthenticated,
  isStaff,
  onClose,
  onActivateKey,
  onRequestLogin,
}) => {
  const youtubeEmbedUrl = useMemo(
    () => getYouTubeEmbedUrl(previewLesson.videoUrl, { autoplay: true }),
    [previewLesson.videoUrl],
  );
  const directVideo = useMemo(
    () => isDirectVideoUrl(previewLesson.videoUrl),
    [previewLesson.videoUrl],
  );

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  const formattedLessonTitle = formatLessonDisplayTitle(
    previewLesson.title,
    previewLesson.sortOrder,
  );
  const formattedChapterTitle = formatChapterDisplayTitle(
    previewLesson.chapterTitle,
    previewLesson.chapterOrder,
  );
  const remainingLessons = Math.max(0, lessonCount - 1);

  return (
    <div
      className="tku-pv-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tku-pv-title"
      onClick={onClose}
    >
      <div className="tku-pv-modal" onClick={(e) => e.stopPropagation()}>
        {/* Header đồng bộ TKU Light Surface */}
        <header className="tku-pv-head">
          <div className="tku-pv-head-left">
            <div className="tku-pv-head-tags">
              <span className="tku-pv-badge">
                <PlayCircle size={13} />
                <span>Học thử miễn phí</span>
              </span>
              <span className="tku-pv-course-pill" title={courseTitle}>
                <BookOpen size={12} />
                <span>{courseTitle}</span>
              </span>
            </div>
            <h3 id="tku-pv-title" className="tku-pv-title">
              {formattedLessonTitle}
            </h3>
            <div className="tku-pv-meta">
              <span>{formattedChapterTitle}</span>
              <span className="tku-pv-meta-dot" aria-hidden="true">•</span>
              <span className="tku-pv-meta-teacher">
                <GraduationCap size={13} />
                <span>GV. {teacherName}</span>
              </span>
            </div>
          </div>

          <button
            type="button"
            className="tku-pv-close"
            onClick={onClose}
            aria-label="Đóng trình phát học thử"
          >
            <X size={18} />
          </button>
        </header>

        {/* Body 2 cột giống Phòng học TKU */}
        <div className="tku-pv-body">
          {/* Cột trái: Video Player Card + Thông tin quyền lợi */}
          <div className="tku-pv-main-col">
            <div className="tku-pv-player-card">
              <div className="tku-pv-player-wrap">
                {youtubeEmbedUrl ? (
                  <iframe
                    className="tku-pv-iframe"
                    src={youtubeEmbedUrl}
                    title={`Học thử: ${formattedLessonTitle}`}
                    referrerPolicy="strict-origin-when-cross-origin"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                ) : directVideo ? (
                  <video
                    key={previewLesson.videoUrl}
                    className="tku-pv-video"
                    src={previewLesson.videoUrl}
                    controls
                    autoPlay
                    playsInline
                    controlsList="nodownload"
                  />
                ) : (
                  <div className="tku-pv-fallback">
                    <PlayCircle size={40} />
                    <p>Video bài giảng được lưu trữ qua liên kết ngoài.</p>
                    <SafeExternalLink
                      url={previewLesson.videoUrl}
                      className="tku-pv-ext-link"
                    >
                      <span>Mở video học thử</span>
                      <ExternalLink size={15} />
                    </SafeExternalLink>
                  </div>
                )}
              </div>

              <div className="tku-pv-player-info-bar">
                <div className="tku-pv-player-status">
                  <span className="tku-pv-live-dot" aria-hidden="true" />
                  <span>
                    Đang học thử <strong>Bài mở đầu (1/{lessonCount})</strong> của khóa học
                  </span>
                </div>
                {remainingLessons > 0 && (
                  <span className="tku-pv-locked-count">
                    <Lock size={12} /> Còn {remainingLessons} bài cần mã Key
                  </span>
                )}
              </div>
            </div>

            <div className="tku-pv-benefits-card">
              <span className="tku-pv-benefits-title">
                Mở khóa toàn bộ hệ sinh thái học tập khi kích hoạt khóa học:
              </span>
              <div className="tku-pv-benefits-grid">
                {COURSE_BENEFITS.map((item) => (
                  <div key={item.label} className="tku-pv-benefit-chip">
                    <span className="tku-pv-benefit-icon">{item.icon}</span>
                    <span>{item.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Cột phải: Lộ trình chương mục + Thẻ kích hoạt */}
          <aside className="tku-pv-sidebar-col">
            <div className="tku-pv-syllabus-card">
              <div className="tku-pv-syllabus-head">
                <div className="tku-pv-syllabus-title">
                  <Layers size={15} />
                  <span>Nội dung khóa học</span>
                </div>
                <span className="tku-pv-syllabus-stats">
                  {chapterCount} chương · {lessonCount} bài
                </span>
              </div>

              <div className="tku-pv-syllabus-list">
                {chapters.map((chapter, chIdx) => (
                  <div key={chapter.id} className="tku-pv-syllabus-chapter">
                    <div className="tku-pv-syllabus-chapter-title">
                      {formatChapterDisplayTitle(chapter.title, chapter.sortOrder || chIdx + 1)}
                    </div>
                    <ul className="tku-pv-syllabus-lessons">
                      {chapter.lessons.map((lesson, lsIdx) => {
                        const isPreviewItem = lesson.id === previewLesson.id || lesson.isPreview;
                        const lessonLabel = formatLessonDisplayTitle(
                          lesson.title,
                          lesson.sortOrder || lsIdx + 1,
                        );
                        return (
                          <li
                            key={lesson.id}
                            className={`tku-pv-syllabus-lesson ${
                              isPreviewItem ? 'is-preview' : 'is-locked'
                            }`}
                          >
                            <span className="tku-pv-syllabus-lesson-icon">
                              {isPreviewItem ? <PlayCircle size={14} /> : <Lock size={12} />}
                            </span>
                            <span className="tku-pv-syllabus-lesson-name" title={lessonLabel}>
                              {lessonLabel}
                            </span>
                            {isPreviewItem && (
                              <span className="tku-pv-syllabus-free-tag">Học thử</span>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
              </div>
            </div>

            <div className="tku-pv-cta-card">
              {isStaff ? (
                <div className="tku-pv-cta-staff">
                  <div className="tku-pv-cta-head">
                    <ShieldCheck size={17} />
                    <strong>Chế độ Giảng viên / Quản trị viên</strong>
                  </div>
                  <p>
                    Bạn đang xem trước bài giảng mở đầu của khóa học này. Tính năng nhập mã Key
                    chỉ áp dụng cho học sinh.
                  </p>
                </div>
              ) : isAuthenticated ? (
                <>
                  <div className="tku-pv-cta-head">
                    <KeyRound size={17} />
                    <strong>Mở khóa toàn bộ khóa học</strong>
                  </div>
                  <p className="tku-pv-cta-desc">
                    Nhập mã Key kích hoạt để học ngay tất cả {lessonCount} bài giảng, bài tập trắc
                    nghiệm và hỏi đáp Gia sư AI 24/7.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onActivateKey();
                    }}
                    className="tku-pv-cta-btn is-primary is-full"
                  >
                    <KeyRound size={15} />
                    <span>Kích hoạt bằng mã Key</span>
                    <ArrowRight size={15} />
                  </button>
                </>
              ) : (
                <>
                  <div className="tku-pv-cta-head">
                    <Sparkles size={17} />
                    <strong>Sẵn sàng bắt đầu lộ trình?</strong>
                  </div>
                  <p className="tku-pv-cta-desc">
                    Đăng nhập tài khoản học sinh để kích hoạt mã Key, lưu tiến độ và mở khóa đủ{' '}
                    <strong>{lessonCount}</strong> bài giảng.
                  </p>
                  <div className="tku-pv-cta-stack">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onRequestLogin();
                      }}
                      className="tku-pv-cta-btn is-primary is-full"
                    >
                      <LogIn size={15} />
                      <span>Đăng nhập &amp; Kích hoạt Key</span>
                    </button>
                    <Link
                      to="/register"
                      className="tku-pv-cta-btn is-outline is-full"
                      onClick={onClose}
                    >
                      <UserPlus size={15} />
                      <span>Tạo tài khoản học sinh</span>
                    </Link>
                  </div>
                </>
              )}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};
