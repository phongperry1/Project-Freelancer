import React, { useEffect, useMemo, useRef, useState } from 'react';
import { SafeExternalLink } from '../../../components/common/SafeExternalLink';
import {
  AlertCircle,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Layers,
  Loader2,
  Presentation,
  X,
} from 'lucide-react';
import { MathText } from '../../../components/common/MathText';
import {
  courseService,
  type LearningLessonItem,
  type StudentFlashcardItem,
} from '../../../services/course.service';
import {
  formatAttachmentSize,
  getAttachmentExtension,
  type ParsedLessonAttachmentItem,
} from '../../../utils/lessonAttachments';
import './lessonResourcePreview.css';

interface LessonResourcePreviewModalProps {
  attachment: ParsedLessonAttachmentItem | null;
  courseId: string;
  courseTitle: string;
  chapterTitle?: string;
  lesson: LearningLessonItem | null;
  isDownloading: boolean;
  onDownload: (att: ParsedLessonAttachmentItem) => void;
  onClose: () => void;
}

interface ParsedSlideSection {
  title: string;
  lines: string[];
}

const IMAGE_EXT_RE = /\.(png|jpe?g|gif|webp|svg)($|\?)/i;
const OFFICE_EXT_RE = /\.(pptx?|docx?|xlsx?)$/i;

function parseSectionsFromLessonContent(rawContent?: string | null): ParsedSlideSection[] {
  if (!rawContent) return [];
  const lines = rawContent
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  const sections: ParsedSlideSection[] = [];
  let current: ParsedSlideSection = { title: 'Kiến thức trọng tâm bài học', lines: [] };

  const isHeading = (line: string): boolean => {
    if (line.startsWith('- ') || line.startsWith('(')) return false;
    if (/^\d+\.\s+[A-ZÀ-Ỹ]/.test(line) && line.length <= 95) return true;
    if (
      line.endsWith(':') &&
      line.length <= 85 &&
      !/^[a-z]/.test(line) &&
      !line.includes('=')
    ) {
      return true;
    }
    return false;
  };

  for (const line of lines) {
    if (isHeading(line)) {
      if (current.lines.length > 0) {
        sections.push(current);
      }
      current = { title: line.replace(/:$/, ''), lines: [] };
    } else {
      current.lines.push(line);
    }
  }

  if (current.lines.length > 0) {
    sections.push(current);
  }

  return sections;
}

function buildEmbedUrl(url: string, ext: string | null, type: string): string | null {
  if (!url.startsWith('http://') && !url.startsWith('https://')) {
    return null;
  }

  // Google Drive / Docs / Slides embed normalization
  const driveMatch = url.match(/drive\.google\.com\/file\/d\/([^/]+)/i);
  if (driveMatch?.[1]) {
    return `https://drive.google.com/file/d/${driveMatch[1]}/preview`;
  }
  if (/docs\.google\.com\/(?:presentation|document|spreadsheets)\//i.test(url)) {
    return url
      .replace(/\/edit(?:[?#].*)?$/i, '/embed')
      .replace(/\/view(?:[?#].*)?$/i, '/embed');
  }
  if (/canva\.com\/design\//i.test(url)) {
    return url.includes('?embed') ? url : `${url.split('?')[0]}?embed`;
  }

  const normalizedExt = ext ? `.${ext.toLowerCase()}` : '';
  if (type === 'slide' || OFFICE_EXT_RE.test(normalizedExt) || /\.(pptx?|docx?|xlsx?)($|\?)/i.test(url)) {
    return `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(url)}`;
  }

  return null;
}

export const LessonResourcePreviewModal: React.FC<LessonResourcePreviewModalProps> = ({
  attachment,
  courseId,
  courseTitle,
  chapterTitle,
  lesson,
  isDownloading,
  onDownload,
  onClose,
}) => {
  const [viewMode, setViewMode] = useState<'embed' | 'reader'>('embed');
  const [pdfBlobState, setPdfBlobState] = useState<{
    url: string | null;
    error: string | null;
    loading: boolean;
  }>({ url: null, error: null, loading: false });
  const [slideIdx, setSlideIdx] = useState(0);
  const [flashcards, setFlashcards] = useState<StudentFlashcardItem[]>([]);

  const ext = useMemo(
    () => (attachment ? getAttachmentExtension(attachment.url, attachment.title) : null),
    [attachment],
  );

  const isPdf = useMemo(
    () => Boolean(attachment && (attachment.type === 'pdf' || ext === 'pdf')),
    [attachment, ext],
  );
  const isImage = useMemo(
    () => Boolean(attachment && IMAGE_EXT_RE.test(attachment.url)),
    [attachment],
  );
  const isSlide = useMemo(
    () => Boolean(attachment && (attachment.type === 'slide' || ext === 'ppt' || ext === 'pptx')),
    [attachment, ext],
  );
  const embedIframeUrl = useMemo(
    () => (attachment && !isPdf && !isImage ? buildEmbedUrl(attachment.url, ext, attachment.type) : null),
    [attachment, isPdf, isImage, ext],
  );

  const canUseEmbed = Boolean(isPdf || isImage || embedIframeUrl);
  const canUseReader = Boolean(lesson?.content || flashcards.length > 0);
  const canUseReaderRef = useRef(canUseReader);
  useEffect(() => {
    canUseReaderRef.current = canUseReader;
  }, [canUseReader]);

  // Chỉ tải Flashcards khi cần cho chế độ Slide/Đọc nhanh hoặc khi cần fallback Reader
  const shouldFetchFlashcards = Boolean(
    attachment &&
      lesson?.id &&
      courseId &&
      (isSlide || viewMode === 'reader' || Boolean(pdfBlobState.error)),
  );

  useEffect(() => {
    if (!shouldFetchFlashcards || !lesson?.id || !courseId) return;
    let mounted = true;

    courseService
      .getStudentLessonFlashcards(courseId, lesson.id)
      .then((res) => {
        if (mounted) {
          setFlashcards(res.flashcards || []);
        }
      })
      .catch(() => {
        if (mounted) setFlashcards([]);
      });

    return () => {
      mounted = false;
    };
  }, [shouldFetchFlashcards, courseId, lesson?.id]);

  // Nếu là PDF, nạp Blob qua API proxy đã xác thực (hoặc URL gốc nếu legacy) để trình duyệt render inline đúng định dạng PDF
  useEffect(() => {
    if (!attachment || !isPdf) return;
    const controller = new AbortController();
    let createdObjectUrl: string | null = null;

    Promise.resolve().then(() => {
      if (!controller.signal.aborted) {
        setPdfBlobState({ url: null, error: null, loading: true });
      }
    });

    courseService
      .resolveLessonAttachmentPayload({
        courseId,
        attachment,
        disposition: 'inline',
        forceContentType: 'application/pdf',
        signal: controller.signal,
      })
      .then((payload) => {
        if (!payload.blob || payload.isHtmlPage) {
          throw new Error('Liên kết trả về trang HTML thay vì tệp PDF hợp lệ.');
        }
        createdObjectUrl = URL.createObjectURL(payload.blob);
        if (!controller.signal.aborted) {
          setPdfBlobState({ url: createdObjectUrl, error: null, loading: false });
        }
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        const reason = err instanceof Error ? err.message : 'Không thể nạp PDF trực tiếp.';
        setPdfBlobState({
          url: null,
          error: reason,
          loading: false,
        });
        if (canUseReaderRef.current) {
          setViewMode('reader');
        }
      });

    return () => {
      controller.abort();
      if (createdObjectUrl) {
        URL.revokeObjectURL(createdObjectUrl);
      }
    };
  }, [attachment, isPdf, courseId]);

  // Đóng bằng phím Escape + khóa cuộn nền
  useEffect(() => {
    if (!attachment) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [attachment, onClose]);

  const sections = useMemo(
    () => parseSectionsFromLessonContent(lesson?.content),
    [lesson?.content],
  );

  // Dựng bộ slide TKU (cho nút "Trình chiếu TKU")
  const readerSlides = useMemo(() => {
    if (!lesson) return [];
    const slides: Array<
      | { kind: 'cover'; title: string; subtitle: string; meta: string }
      | { kind: 'content'; title: string; lines: string[] }
      | { kind: 'flashcards'; title: string; cards: StudentFlashcardItem[] }
    > = [
      {
        kind: 'cover',
        title: lesson.title,
        subtitle: `${courseTitle}${chapterTitle ? ` • ${chapterTitle}` : ''}`,
        meta: `${sections.length} phần kiến thức • ${flashcards.length} thẻ ghi nhớ`,
      },
    ];

    for (const sec of sections) {
      for (let i = 0; i < sec.lines.length; i += 7) {
        slides.push({
          kind: 'content',
          title: i > 0 ? `${sec.title} (tiếp theo)` : sec.title,
          lines: sec.lines.slice(i, i + 7),
        });
      }
    }

    if (flashcards.length > 0) {
      slides.push({
        kind: 'flashcards',
        title: `Ghi nhớ nhanh (${flashcards.length} thẻ Flashcards)`,
        cards: flashcards,
      });
    }

    return slides;
  }, [lesson, courseTitle, chapterTitle, sections, flashcards]);

  if (!attachment) return null;

  const activeSlideIndex =
    readerSlides.length > 0 ? Math.min(slideIdx, readerSlides.length - 1) : 0;
  const activeSlide = readerSlides[activeSlideIndex] || null;

  const effectiveMode: 'embed' | 'reader' =
    viewMode === 'embed' && canUseEmbed ? 'embed' : canUseReader ? 'reader' : 'embed';

  const fileSizeLabel = formatAttachmentSize(attachment.fileSize);
  const badgeText = [ext?.toUpperCase() || attachment.type.toUpperCase(), fileSizeLabel]
    .filter(Boolean)
    .join(' • ');

  return (
    <div
      className="tku-rp-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={`Xem trước tài liệu ${attachment.title}`}
      onClick={onClose}
    >
      <div className="tku-rp-modal" onClick={(e) => e.stopPropagation()}>
        {/* Header Bar */}
        <header className="tku-rp-header">
          <div className="tku-rp-header__left">
            <div className={`tku-rp-header__icon tku-rp-header__icon--${attachment.type}`}>
              {isSlide ? <Presentation size={19} /> : <FileText size={19} />}
            </div>
            <div className="tku-rp-header__titles">
              <div className="tku-rp-header__title-row">
                <h3 className="tku-rp-header__title" title={attachment.title}>
                  {attachment.title}
                </h3>
                {badgeText && <span className="tku-rp-header__badge">{badgeText}</span>}
              </div>
              <p className="tku-rp-header__sub">
                Xem trực tiếp trên nền tảng TKU • Không làm gián đoạn tiến độ bài học
              </p>
            </div>
          </div>

          <div className="tku-rp-header__actions">
            {canUseEmbed && canUseReader && (
              <div className="tku-rp-mode-switch" role="tablist" aria-label="Chế độ xem tài liệu">
                <button
                  type="button"
                  role="tab"
                  aria-selected={effectiveMode === 'embed'}
                  className={`tku-rp-mode-btn ${effectiveMode === 'embed' ? 'is-active' : ''}`}
                  onClick={() => setViewMode('embed')}
                >
                  <Eye size={13} />
                  <span>{isSlide ? 'Bản gốc Online' : 'Xem tệp gốc'}</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={effectiveMode === 'reader'}
                  className={`tku-rp-mode-btn ${effectiveMode === 'reader' ? 'is-active' : ''}`}
                  onClick={() => {
                    setSlideIdx(0);
                    setViewMode('reader');
                  }}
                >
                  <BookOpen size={13} />
                  <span>{isSlide ? 'Trình chiếu TKU' : 'Bản đọc TKU'}</span>
                </button>
              </div>
            )}

            <button
              type="button"
              className="tku-rp-action-btn"
              disabled={isDownloading}
              onClick={() => onDownload(attachment)}
              title="Tải tệp này về máy"
            >
              {isDownloading ? (
                <Loader2 size={14} className="tku-learning-spinner" />
              ) : (
                <Download size={14} />
              )}
              <span>{isDownloading ? 'Đang tải...' : 'Tải về'}</span>
            </button>

            <button
              type="button"
              className="tku-rp-close-btn"
              aria-label="Đóng cửa sổ xem trước"
              onClick={onClose}
            >
              <X size={18} />
            </button>
          </div>
        </header>

        {/* Body */}
        <div className="tku-rp-body">
          {effectiveMode === 'embed' ? (
            isPdf ? (
              pdfBlobState.loading ? (
                <div className="tku-rp-state">
                  <Loader2 size={28} className="tku-learning-spinner" />
                  <p>Đang tải khung xem trước tài liệu PDF...</p>
                </div>
              ) : pdfBlobState.url ? (
                <iframe
                  className="tku-rp-iframe"
                  src={`${pdfBlobState.url}#view=FitH`}
                  title={attachment.title}
                />
              ) : (
                <div className="tku-rp-state">
                  <AlertCircle size={28} style={{ color: '#d97706' }} />
                  <h4>Không thể nhúng trực tiếp tệp PDF gốc ({pdfBlobState.error || '401'})</h4>
                  <p>
                    Máy chủ lưu trữ đang hạn chế nhúng PDF trực tiếp. Bạn có thể chuyển sang{' '}
                    <strong>Bản đọc TKU</strong> hoặc tải tệp về máy.
                  </p>
                  <div className="tku-rp-state__actions">
                    {canUseReader && (
                      <button
                        type="button"
                        className="tku-rp-primary-btn"
                        onClick={() => setViewMode('reader')}
                      >
                        <BookOpen size={14} />
                        <span>Mở Bản đọc TKU</span>
                      </button>
                    )}
                    <button
                      type="button"
                      className="tku-rp-action-btn"
                      onClick={() => onDownload(attachment)}
                    >
                      <Download size={14} />
                      <span>Tải về máy</span>
                    </button>
                  </div>
                </div>
              )
            ) : isImage ? (
              <div className="tku-rp-image-wrap">
                <img src={attachment.url} alt={attachment.title} className="tku-rp-image" />
              </div>
            ) : embedIframeUrl ? (
              <iframe
                className="tku-rp-iframe"
                src={embedIframeUrl}
                title={attachment.title}
                allowFullScreen
              />
            ) : (
              <div className="tku-rp-state">
                <FileText size={28} style={{ color: '#64748b' }} />
                <h4>Định dạng tệp này cần mở bằng ứng dụng chuyên dụng</h4>
                <p>Hãy tải tệp về máy hoặc mở liên kết gốc để xem đầy đủ nội dung.</p>
                <div className="tku-rp-state__actions">
                  <button
                    type="button"
                    className="tku-rp-primary-btn"
                    onClick={() => onDownload(attachment)}
                  >
                    <Download size={14} />
                    <span>Tải về máy</span>
                  </button>
                  <SafeExternalLink
                    url={attachment.url}
                    allowRelative
                    className="tku-rp-action-btn"
                  >
                    <ExternalLink size={14} />
                    <span>Mở liên kết gốc</span>
                  </SafeExternalLink>
                </div>
              </div>
            )
          ) : isSlide && activeSlide ? (
            <div className="tku-rp-slide-viewer">
              <div className="tku-rp-slide-canvas">
                {activeSlide.kind === 'cover' ? (
                  <div className="tku-rp-slide-cover">
                    <span className="tku-rp-slide-pill">TKU E-LEARNING • SLIDE BÀI GIẢNG</span>
                    <h2 className="tku-rp-slide-cover__title">{activeSlide.title}</h2>
                    <p className="tku-rp-slide-cover__sub">{activeSlide.subtitle}</p>
                    <div className="tku-rp-slide-cover__meta">{activeSlide.meta}</div>
                  </div>
                ) : activeSlide.kind === 'content' ? (
                  <div className="tku-rp-slide-content">
                    <div className="tku-rp-slide-content__topbar">
                      <span>{lesson?.title}</span>
                      <span>
                        Slide {activeSlideIndex + 1}/{readerSlides.length}
                      </span>
                    </div>
                    <h3 className="tku-rp-slide-content__heading">{activeSlide.title}</h3>
                    <ul className="tku-rp-slide-content__list">
                      {activeSlide.lines.map((line, lIdx) => (
                        <li key={`${activeSlideIndex}-${lIdx}`}>
                          <MathText content={line.startsWith('- ') ? line.slice(2) : line} />
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <div className="tku-rp-slide-content">
                    <div className="tku-rp-slide-content__topbar is-teal">
                      <span>{lesson?.title}</span>
                      <span>
                        Slide {activeSlideIndex + 1}/{readerSlides.length}
                      </span>
                    </div>
                    <h3 className="tku-rp-slide-content__heading">{activeSlide.title}</h3>
                    <div className="tku-rp-slide-fc-grid">
                      {activeSlide.cards.map((card, cIdx) => (
                        <div key={card.id} className="tku-rp-slide-fc-card">
                          <div className="tku-rp-slide-fc-q">
                            Thẻ {cIdx + 1}: <MathText content={card.frontText} />
                          </div>
                          <div className="tku-rp-slide-fc-a">
                            <MathText content={card.backText} />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="tku-rp-slide-controls">
                <button
                  type="button"
                  className="tku-rp-action-btn"
                  disabled={readerSlides.length <= 1}
                  onClick={() =>
                    setSlideIdx((prev) => (prev - 1 + readerSlides.length) % readerSlides.length)
                  }
                >
                  <ChevronLeft size={15} />
                  <span>Slide trước</span>
                </button>
                <span className="tku-rp-slide-counter">
                  Slide {activeSlideIndex + 1} / {readerSlides.length}
                </span>
                <button
                  type="button"
                  className="tku-rp-action-btn"
                  disabled={readerSlides.length <= 1}
                  onClick={() => setSlideIdx((prev) => (prev + 1) % readerSlides.length)}
                >
                  <span>Slide sau</span>
                  <ChevronRight size={15} />
                </button>
              </div>
            </div>
          ) : (
            <div className="tku-rp-doc-reader">
              <div className="tku-rp-doc-sheet">
                {pdfBlobState.error && isPdf && (
                  <div className="tku-rp-doc-notice">
                    <AlertCircle size={15} />
                    <span>
                      Hiển thị bản đọc nội dung TKU (máy chủ PDF gốc đang hạn chế truy cập trực tiếp: {pdfBlobState.error}).
                    </span>
                  </div>
                )}
                <div className="tku-rp-doc-hero">
                  <span className="tku-rp-doc-kicker">
                    TKU E-LEARNING • TÀI LIỆU TÓM TẮT BÀI GIẢNG
                  </span>
                  <h2 className="tku-rp-doc-title">{lesson?.title || attachment.title}</h2>
                  <p className="tku-rp-doc-course">
                    {courseTitle}
                    {chapterTitle ? ` • ${chapterTitle}` : ''}
                  </p>
                </div>

                {sections.length > 0 && (
                  <div className="tku-rp-doc-section">
                    <h3 className="tku-rp-doc-section-title">I. Tóm tắt kiến thức trọng tâm</h3>
                    {sections.map((sec, sIdx) => (
                      <div key={sIdx} className="tku-rp-doc-block">
                        <h4>{sec.title}</h4>
                        <ul>
                          {sec.lines.map((line, lIdx) => (
                            <li key={lIdx}>
                              <MathText content={line.startsWith('- ') ? line.slice(2) : line} />
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                )}

                {flashcards.length > 0 && (
                  <div className="tku-rp-doc-section">
                    <h3 className="tku-rp-doc-section-title">
                      <Layers size={15} />
                      <span>II. Thẻ ghi nhớ nhanh ({flashcards.length} thẻ)</span>
                    </h3>
                    <div className="tku-rp-doc-fc-list">
                      {flashcards.map((card, cIdx) => (
                        <div key={card.id} className="tku-rp-doc-fc-item">
                          <div className="tku-rp-doc-fc-q">
                            Thẻ #{cIdx + 1}: <MathText content={card.frontText} />
                          </div>
                          <div className="tku-rp-doc-fc-a">
                            Đáp án: <MathText content={card.backText} />
                          </div>
                          {card.hint && (
                            <div className="tku-rp-doc-fc-h">Gợi ý: {card.hint}</div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default LessonResourcePreviewModal;
