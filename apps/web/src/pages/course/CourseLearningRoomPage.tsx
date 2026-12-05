import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  Bookmark,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  Circle,
  Clock,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  FileCheck,
  FileDown,
  FileText,
  FlaskConical,
  GraduationCap,
  Layers,
  Loader2,
  Lock,
  Menu,
  MessageSquare,
  Play,
  PlayCircle,
  Plus,
  Presentation,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Footer } from '../../components/common/Footer';
import { Navbar } from '../../components/common/Navbar';
import { useAuth } from '../../context/useAuth';
import { toast } from '../../context/useToast';
import {
  courseService,
  type CourseCertificateStatusResponse,
  type CourseLearningRoomResponse,
  type LearningChapterItem,
  type LearningLessonItem,
  type LessonNoteItem,
  type StudentAssessmentItem,
} from '../../services/course.service';
import {
  formatAttachmentSize,
  getAttachmentExtension,
  isDatabaseAttachmentId,
  isWebPageAttachmentUrl,
  mergeLessonAttachments,
  parseAttachmentsFromContent,
  resolveAttachmentDownloadName,
  type ParsedLessonAttachmentItem,
} from '../../utils/lessonAttachments';
import { LessonDiscussionPane } from './components/LessonDiscussionPane';
import { LessonAiAssistantPane } from './components/LessonAiAssistantPane';
import { LessonFeedbackCard } from './components/LessonFeedbackCard';
import { LessonFlashcardsPane } from './components/LessonFlashcardsPane';
import { LessonResourcePreviewModal } from './components/LessonResourcePreviewModal';
import { ChemistryReferenceModal } from '../../components/common/ChemistryReferenceModal';
import { downloadCourseCertificatePdf } from '../../utils/certificatePdf';
import { formatDateParts, formatDateTime, formatVideoTime } from '../../utils/dateFormat';
import DOMPurify from 'dompurify';
import { getInitials } from '../../utils/userDisplay';
import { getSafeExternalUrl } from '../../utils/urlSafety';
import { getYouTubeEmbedUrl, getYouTubeVideoId, isDirectVideoUrl } from '../../utils/videoUrl';
import './courseLearningRoom.css';

// ============================================================================
// LOCAL TYPES & YOUTUBE HELPERS (HOÀN TOÀN ĐÓNG GÓI, KHÔNG SỬA CORE)
// ============================================================================
interface YouTubePlayerInstance {
  getCurrentTime: () => number;
  getDuration?: () => number;
  getPlayerState: () => number;
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void;
  pauseVideo: () => void;
  playVideo: () => void;
  destroy: () => void;
}

interface YouTubeNamespace {
  Player: new (
    element: HTMLElement | string | null,
    options: {
      videoId?: string;
      width?: string | number;
      height?: string | number;
      playerVars?: Record<string, unknown>;
      events?: {
        onReady?: (event: unknown) => void;
        onStateChange?: (event: { data: number }) => void;
        onError?: (event: unknown) => void;
      };
    },
  ) => YouTubePlayerInstance;
}

const YOUTUBE_FALLBACK_LINK_STYLE: React.CSSProperties = {
  position: 'absolute',
  top: '12px',
  right: '12px',
  zIndex: 4,
  display: 'inline-flex',
  alignItems: 'center',
  gap: '6px',
  padding: '6px 11px',
  borderRadius: '999px',
  background: 'rgba(15, 23, 42, 0.78)',
  color: '#f8fafc',
  border: '1px solid rgba(255, 255, 255, 0.2)',
  fontSize: '12px',
  fontWeight: 600,
  textDecoration: 'none',
  backdropFilter: 'blur(6px)',
};

const getYT = (): YouTubeNamespace | undefined => {
  if (typeof window === 'undefined') return undefined;
  return (window as unknown as { YT?: YouTubeNamespace }).YT;
};

export type LessonAttachment = ParsedLessonAttachmentItem;

// Tự động tải YouTube script động chỉ khi người dùng vào phòng học (Lazy Load & Singleton Promise)
let youtubeApiPromise: Promise<void> | null = null;
const loadYouTubeIframeApi = (): Promise<void> => {
  if (getYT()?.Player) {
    return Promise.resolve();
  }
  if (youtubeApiPromise) return youtubeApiPromise;

  youtubeApiPromise = new Promise((resolve) => {
    if (typeof document !== 'undefined') {
      let script = document.getElementById('youtube-iframe-api') as HTMLScriptElement | null;
      if (!script) {
        script = document.createElement('script');
        script.id = 'youtube-iframe-api';
        script.src = 'https://www.youtube.com/iframe_api';
        document.head.appendChild(script);
      }
    }

    let attempts = 0;
    let interval: ReturnType<typeof setInterval> | null = null;
    interval = setInterval(() => {
      attempts++;
      if (getYT()?.Player) {
        if (interval) clearInterval(interval);
        resolve();
      } else if (attempts > 40) {
        if (interval) clearInterval(interval);
        youtubeApiPromise = null;
        resolve();
      }
    }, 100);
  });

  return youtubeApiPromise;
};

const MAX_ALLOWED_SEEK_FORWARD_MINUTES = 20;
const MAX_ALLOWED_SEEK_FORWARD_SECONDS = MAX_ALLOWED_SEEK_FORWARD_MINUTES * 60;
const PROGRESS_SAVE_INTERVAL_MS = 12_000;

const sanitizeLessonHtml = (rawHtml: string): string => {
  return DOMPurify.sanitize(rawHtml, {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'form', 'input', 'button', 'textarea', 'select'],
    FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover', 'onfocus', 'onblur', 'srcdoc'],
  });
};

const formatLessonTitle = (title: string, index: number): string => {
  const trimmed = title.trim();
  if (/^(bài\s*\d+[:.]?|\d+[:.])/i.test(trimmed)) {
    return trimmed;
  }
  return `${index + 1}. ${trimmed}`;
};

// ============================================================================
// YOUTUBE PLAYER WITH ANTI-SEEK & AUTO-COMPLETION
// ============================================================================
interface YouTubeVideoPlayerProps {
  videoId: string;
  title: string;
  initialPosition?: number;
  onEnded: () => void;
  onSeekWarning: (maxWatchedSec: number) => void;
  resumeTrigger: number;
  onTimeUpdate?: (seconds: number, duration?: number) => void;
  seekTarget?: { time: number; trigger: number } | null;
}

const YouTubeVideoPlayer: React.FC<YouTubeVideoPlayerProps> = ({
  videoId,
  title,
  initialPosition = 0,
  onEnded,
  onSeekWarning,
  resumeTrigger,
  onTimeUpdate,
  seekTarget,
}) => {
  const safeInitialPosition = Math.max(0, Math.floor(initialPosition));
  const containerRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YouTubePlayerInstance | null>(null);
  const maxWatchedTimeRef = useRef<number>(safeInitialPosition);
  const initialPositionRef = useRef<number>(safeInitialPosition);
  const hasEndedRef = useRef<boolean>(false);
  const [apiFailed, setApiFailed] = useState<boolean>(false);

  // Lưu callback vào ref để tránh re-trigger effect hủy và tạo lại iframe YouTube khi state ở component cha thay đổi
  const onEndedRef = useRef(onEnded);
  const onSeekWarningRef = useRef(onSeekWarning);
  const onTimeUpdateRef = useRef(onTimeUpdate);

  useEffect(() => {
    onEndedRef.current = onEnded;
  }, [onEnded]);

  useEffect(() => {
    onSeekWarningRef.current = onSeekWarning;
  }, [onSeekWarning]);

  useEffect(() => {
    onTimeUpdateRef.current = onTimeUpdate;
  }, [onTimeUpdate]);

  // Hỗ trợ nhảy mốc thời gian khi học viên/giáo viên bấm vào tag [MM:SS]
  useEffect(() => {
    if (seekTarget && playerRef.current && typeof playerRef.current.seekTo === 'function') {
      const targetSec = seekTarget.time;
      maxWatchedTimeRef.current = Math.max(maxWatchedTimeRef.current, targetSec);
      try {
        playerRef.current.seekTo(targetSec, true);
        playerRef.current.playVideo();
      } catch {
        // Bỏ qua lỗi phát video nếu có
      }
    }
  }, [seekTarget]);

  useEffect(() => {
    let isMounted = true;
    const hostElement = containerRef.current;
    maxWatchedTimeRef.current = initialPositionRef.current;
    hasEndedRef.current = false;

    loadYouTubeIframeApi().then(() => {
      if (!isMounted) return;

      const YT = getYT();
      if (!YT || !YT.Player || !hostElement) {
        setApiFailed(true);
        return;
      }

      try {
        // YT.Player replaces the target element with an <iframe>; mount inside an
        // imperatively created child so React's hostRef node is never detached from its parent.
        const playerTarget = document.createElement('div');
        playerTarget.className = 'tku-learning-video-iframe';
        hostElement.replaceChildren(playerTarget);

        playerRef.current = new YT.Player(playerTarget, {
          videoId,
          width: '100%',
          height: '100%',
          playerVars: {
            rel: 0,
            modestbranding: 1,
            playsinline: 1,
            enablejsapi: 1,
            origin: window.location.origin,
            ...(initialPositionRef.current >= 3 ? { start: initialPositionRef.current } : {}),
          },
          events: {
            onStateChange: (event: { data: number }) => {
              // 0: ENDED, 1: PLAYING, 2: PAUSED, 3: BUFFERING, 5: CUED
              if (event.data === 0) {
                if (!hasEndedRef.current) {
                  hasEndedRef.current = true;
                  onEndedRef.current();
                }
              }
            },
            onError: () => {
              setApiFailed(true);
            },
          },
        });
      } catch {
        setApiFailed(true);
      }
    });

    const interval = setInterval(() => {
      const player = playerRef.current;
      if (!player || typeof player.getCurrentTime !== 'function') return;

      try {
        const state = player.getPlayerState();
        // 1: PLAYING, 3: BUFFERING
        if (state === 1 || state === 3) {
          const currentTime = player.getCurrentTime();
          const duration =
            typeof player.getDuration === 'function' ? player.getDuration() : undefined;
          if (typeof currentTime === 'number' && !isNaN(currentTime)) {
            onTimeUpdateRef.current?.(
              currentTime,
              typeof duration === 'number' && !isNaN(duration) && duration > 0
                ? duration
                : undefined,
            );
            // Chỉ hiển thị cảnh báo và kéo lùi nếu tua video nhanh quá ngưỡng cho phép
            if (currentTime > maxWatchedTimeRef.current + MAX_ALLOWED_SEEK_FORWARD_SECONDS) {
              player.seekTo(maxWatchedTimeRef.current, true);
              player.pauseVideo();
              onSeekWarningRef.current(maxWatchedTimeRef.current);
            } else if (currentTime > maxWatchedTimeRef.current) {
              maxWatchedTimeRef.current = currentTime;
            }
          }
        } else if (state === 0) {
          if (!hasEndedRef.current) {
            hasEndedRef.current = true;
            onEndedRef.current();
          }
        }
      } catch {
        // Bỏ qua lỗi giao tiếp iframe cross-origin tạm thời
      }
    }, 300);

    return () => {
      isMounted = false;
      clearInterval(interval);
      const player = playerRef.current;
      playerRef.current = null;
      if (player && typeof player.destroy === 'function') {
        try {
          player.destroy();
        } catch {
          // Bỏ qua
        }
      }
      hostElement?.replaceChildren();
    };
  }, [videoId]);

  // Tiếp tục phát lại sau khi đóng modal cảnh báo
  useEffect(() => {
    if (resumeTrigger > 0 && playerRef.current && typeof playerRef.current.playVideo === 'function') {
      try {
        playerRef.current.playVideo();
      } catch {
        // Bỏ qua
      }
    }
  }, [resumeTrigger]);

  if (apiFailed) {
    const fallbackEmbedSrc =
      getYouTubeEmbedUrl(videoId, { startSeconds: safeInitialPosition }) ??
      `https://www.youtube.com/embed/${videoId}`;
    return (
      <>
        <iframe
          key={`yt-fallback-${videoId}`}
          className="tku-learning-video-iframe"
          src={fallbackEmbedSrc}
          title={title}
          referrerPolicy="strict-origin-when-cross-origin"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
        />
        <a
          href={`https://youtu.be/${videoId}`}
          target="_blank"
          rel="noopener noreferrer"
          title="Nếu trình duyệt chặn cookie khiến không phát được trong khung nhúng, bấm để mở trực tiếp trên YouTube"
          style={YOUTUBE_FALLBACK_LINK_STYLE}
        >
          <ExternalLink size={13} />
          <span>Mở trên YouTube</span>
        </a>
      </>
    );
  }

  return <div key={`yt-host-${videoId}`} ref={containerRef} className="tku-learning-video-iframe" />;
};

// ============================================================================
// NATIVE HTML5 VIDEO PLAYER WITH ANTI-SEEK & AUTO-COMPLETION
// ============================================================================
interface NativeVideoPlayerProps {
  videoUrl: string;
  poster?: string;
  initialPosition?: number;
  onEnded: () => void;
  onSeekWarning: (maxWatchedSec: number) => void;
  resumeTrigger: number;
  onTimeUpdate?: (seconds: number, duration?: number) => void;
  seekTarget?: { time: number; trigger: number } | null;
}

const NativeVideoPlayer: React.FC<NativeVideoPlayerProps> = ({
  videoUrl,
  poster,
  initialPosition = 0,
  onEnded,
  onSeekWarning,
  resumeTrigger,
  onTimeUpdate,
  seekTarget,
}) => {
  const safeInitialPosition = Math.max(0, Math.floor(initialPosition));
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const maxWatchedTimeRef = useRef<number>(safeInitialPosition);
  const hasRestoredInitialPosRef = useRef<boolean>(false);
  const hasEndedRef = useRef<boolean>(false);

  const onEndedRef = useRef(onEnded);
  const onSeekWarningRef = useRef(onSeekWarning);
  const onTimeUpdateRef = useRef(onTimeUpdate);

  useEffect(() => {
    onEndedRef.current = onEnded;
  }, [onEnded]);

  useEffect(() => {
    onSeekWarningRef.current = onSeekWarning;
  }, [onSeekWarning]);

  useEffect(() => {
    onTimeUpdateRef.current = onTimeUpdate;
  }, [onTimeUpdate]);

  // Hỗ trợ nhảy mốc thời gian khi học viên/giáo viên bấm vào tag [MM:SS]
  useEffect(() => {
    if (seekTarget && videoRef.current) {
      const targetSec = seekTarget.time;
      maxWatchedTimeRef.current = Math.max(maxWatchedTimeRef.current, targetSec);
      videoRef.current.currentTime = targetSec;
      videoRef.current.play().catch(() => {});
    }
  }, [seekTarget]);

  const checkSeeking = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;

    const current = video.currentTime;
    if (current > maxWatchedTimeRef.current + MAX_ALLOWED_SEEK_FORWARD_SECONDS) {
      video.currentTime = maxWatchedTimeRef.current;
      video.pause();
      onSeekWarningRef.current(maxWatchedTimeRef.current);
    } else if (current > maxWatchedTimeRef.current) {
      maxWatchedTimeRef.current = current;
    }
  }, []);

  const handleEnded = useCallback(() => {
    if (!hasEndedRef.current) {
      hasEndedRef.current = true;
      onEndedRef.current();
    }
  }, []);

  useEffect(() => {
    if (resumeTrigger > 0 && videoRef.current) {
      videoRef.current.play().catch(() => {});
    }
  }, [resumeTrigger]);

  return (
    <video
      ref={videoRef}
      className="tku-learning-video-native"
      src={videoUrl}
      controls
      controlsList="nodownload"
      poster={poster}
      onLoadedMetadata={(e) => {
        if (
          !hasRestoredInitialPosRef.current &&
          safeInitialPosition >= 3 &&
          e.currentTarget.duration > safeInitialPosition + 2
        ) {
          hasRestoredInitialPosRef.current = true;
          e.currentTarget.currentTime = safeInitialPosition;
        }
      }}
      onSeeking={checkSeeking}
      onTimeUpdate={(e) => {
        checkSeeking();
        const duration = e.currentTarget.duration;
        onTimeUpdateRef.current?.(
          e.currentTarget.currentTime,
          Number.isFinite(duration) && duration > 0 ? duration : undefined,
        );
      }}
      onEnded={handleEnded}
    >
      <track kind="captions" />
      Trình duyệt của bạn không hỗ trợ phát video định dạng này.
    </video>
  );
};

// ============================================================================
// GHI CHÚ BÀI HỌC & ĐÁNH DẤU MỐC THỜI GIAN (DATABASE-SYNCED COMPONENT)
// ============================================================================
const sortLessonNotes = (list: LessonNoteItem[]): LessonNoteItem[] =>
  [...list].sort((a, b) => {
    const ta = a.videoTimestamp ?? Infinity;
    const tb = b.videoTimestamp ?? Infinity;
    if (ta !== tb) return ta - tb;
    return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
  });

interface LessonNotesPaneProps {
  courseId: string;
  lessonId: string;
  onSeekToTimestamp: (seconds: number) => void;
  getCurrentVideoTime: () => number;
}

const LessonNotesPane: React.FC<LessonNotesPaneProps> = React.memo(
  ({ courseId, lessonId, onSeekToTimestamp, getCurrentVideoTime }) => {
    const [notes, setNotes] = useState<LessonNoteItem[]>([]);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [newContent, setNewContent] = useState<string>('');
    const [selectedTimestamp, setSelectedTimestamp] = useState<number | null>(null);
    const [isSaving, setIsSaving] = useState<boolean>(false);
    const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
    const [editContent, setEditContent] = useState<string>('');
    const [editTimestamp, setEditTimestamp] = useState<number | null>(null);
    const [isUpdating, setIsUpdating] = useState<boolean>(false);
    const [deletingId, setDeletingId] = useState<string | null>(null);

    // Tải danh sách ghi chú từ cơ sở dữ liệu
    useEffect(() => {
      let isMounted = true;
      courseService
        .getLessonNotes(courseId, lessonId)
        .then((data) => {
          if (isMounted) setNotes(sortLessonNotes(data || []));
        })
        .catch(() => {
          if (isMounted) setNotes([]);
        })
        .finally(() => {
          if (isMounted) setIsLoading(false);
        });

      return () => {
        isMounted = false;
      };
    }, [courseId, lessonId]);

    // Gắn mốc thời gian hiện tại của video
    const handleCaptureCurrentTime = useCallback(() => {
      const cur = Math.max(0, Math.floor(getCurrentVideoTime() || 0));
      setSelectedTimestamp(cur);
      toast.success(`Đã chọn mốc thời gian [${formatVideoTime(cur)}]`);
    }, [getCurrentVideoTime]);

    // Tạo mới ghi chú
    const handleCreateNote = useCallback(async (e: React.FormEvent) => {
      e.preventDefault();
      const trimmed = newContent.trim();
      if (!trimmed) {
        toast.error('Vui lòng nhập nội dung ghi chú.');
        return;
      }

      try {
        setIsSaving(true);
        const created = await courseService.createLessonNote(courseId, lessonId, {
          content: trimmed,
          videoTimestamp: selectedTimestamp,
        });
        setNotes((prev) => sortLessonNotes([...prev, created]));
        setNewContent('');
        setSelectedTimestamp(null);
        toast.success('Đã lưu ghi chú bài học vào cơ sở dữ liệu!');
      } catch (err: unknown) {
        toast.error(err instanceof Error ? err.message : 'Lưu ghi chú thất bại.');
      } finally {
        setIsSaving(false);
      }
    }, [courseId, lessonId, newContent, selectedTimestamp]);

    // Bắt đầu sửa ghi chú
    const handleStartEdit = useCallback((note: LessonNoteItem) => {
      setEditingNoteId(note.id);
      setEditContent(note.content);
      setEditTimestamp(note.videoTimestamp);
    }, []);

    // Hủy sửa ghi chú
    const handleCancelEdit = useCallback(() => {
      setEditingNoteId(null);
      setEditContent('');
      setEditTimestamp(null);
    }, []);

    // Lưu cập nhật ghi chú
    const handleSaveEdit = useCallback(async (noteId: string) => {
      const trimmed = editContent.trim();
      if (!trimmed) {
        toast.error('Nội dung ghi chú không được để trống.');
        return;
      }

      try {
        setIsUpdating(true);
        const updated = await courseService.updateLessonNote(courseId, lessonId, noteId, {
          content: trimmed,
          videoTimestamp: editTimestamp,
        });
        setNotes((prev) =>
          sortLessonNotes(prev.map((item) => (item.id === noteId ? updated : item)))
        );
        handleCancelEdit();
        toast.success('Đã cập nhật ghi chú thành công!');
      } catch (err: unknown) {
        toast.error(err instanceof Error ? err.message : 'Cập nhật ghi chú thất bại.');
      } finally {
        setIsUpdating(false);
      }
    }, [courseId, lessonId, editContent, editTimestamp, handleCancelEdit]);

    // Xóa ghi chú
    const handleDeleteNote = useCallback(async (noteId: string) => {
      if (!window.confirm('Bạn có chắc chắn muốn xóa ghi chú này không?')) return;
      try {
        setDeletingId(noteId);
        await courseService.deleteLessonNote(courseId, lessonId, noteId);
        setNotes((prev) => prev.filter((item) => item.id !== noteId));
        toast.success('Đã xóa ghi chú thành công.');
      } catch (err: unknown) {
        toast.error(err instanceof Error ? err.message : 'Xóa ghi chú thất bại.');
      } finally {
        setDeletingId(null);
      }
    }, [courseId, lessonId]);

    return (
      <div className="tku-learning-notes-pane">
        {/* Form thêm mới ghi chú */}
        <form onSubmit={handleCreateNote} className="tku-learning-notes-form-box">
          <div className="tku-notes-form-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="tku-notes-timestamp-btn"
                onClick={handleCaptureCurrentTime}
                title="Bấm để lưu kèm mốc thời gian hiện tại của video"
              >
                <Clock size={14} />
                <span>Gắn mốc video hiện tại</span>
              </button>

              {selectedTimestamp !== null ? (
                <span className="tku-notes-active-tag">
                  <Play size={11} fill="currentColor" />
                  <span>Mốc: {formatVideoTime(selectedTimestamp)}</span>
                  <button
                    type="button"
                    onClick={() => setSelectedTimestamp(null)}
                    title="Xóa mốc thời gian (lưu thành ghi chú chung)"
                    aria-label="Xóa mốc"
                  >
                    <X size={13} />
                  </button>
                </span>
              ) : (
                <span className="tku-learning-notes-hint">
                  (Ghi chú chung không gắn mốc thời gian)
                </span>
              )}
            </div>

            <button
              type="submit"
              disabled={isSaving || !newContent.trim()}
              className="tku-learning-save-note-btn"
            >
              {isSaving ? (
                <>
                  <Loader2 size={13} className="tku-spin" />
                  <span>Đang lưu...</span>
                </>
              ) : (
                <>
                  <Plus size={14} />
                  <span>Thêm ghi chú</span>
                </>
              )}
            </button>
          </div>

          <textarea
            className="tku-learning-note-textarea"
            value={newContent}
            onChange={(e) => setNewContent(e.target.value)}
            placeholder="Nhập kiến thức trọng tâm, công thức Hóa học cần nhớ hoặc lưu ý của bạn tại mốc này..."
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                e.preventDefault();
                handleCreateNote(e);
              }
            }}
            rows={3}
          />
        </form>

        {/* Danh sách các ghi chú của học sinh */}
        <div className="tku-notes-list-section">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
            <h4 style={{ fontSize: '14px', fontWeight: 700, color: '#1e293b', margin: 0, display: 'flex', alignItems: 'center', gap: '6px' }}>
              <FileText size={16} className="text-blue-600" />
              <span>Ghi chú đã lưu ({notes.length})</span>
            </h4>
            <span style={{ fontSize: '12px', color: '#64748b' }}>
              Đồng bộ trực tiếp trên đám mây
            </span>
          </div>

          {isLoading ? (
            <div style={{ textAlign: 'center', padding: '32px 0', color: '#64748b' }}>
              <Loader2 size={24} className="tku-spin" style={{ margin: '0 auto 8px' }} />
              <p style={{ fontSize: '13px' }}>Đang nạp ghi chú bài học từ máy chủ...</p>
            </div>
          ) : notes.length === 0 ? (
            <div
              style={{
                textAlign: 'center',
                padding: '36px 20px',
                background: '#f8fafc',
                border: '1px dashed #cbd5e1',
                borderRadius: '10px',
                color: '#64748b',
              }}
            >
              <Sparkles size={28} style={{ margin: '0 auto 10px', color: '#94a3b8' }} />
              <p style={{ fontSize: '13.5px', fontWeight: 600, color: '#334155', margin: '0 0 4px' }}>
                Chưa có ghi chú nào cho bài học này
              </p>
              <p style={{ fontSize: '12.5px', margin: 0, color: '#94a3b8' }}>
                Nhấn &quot;Gắn mốc video hiện tại&quot; phía trên để ghi lại các mẹo giải nhanh hoặc công thức Hóa học quan trọng!
              </p>
            </div>
          ) : (
            <div className="tku-notes-list">
              {notes.map((note) => {
                const isEditing = editingNoteId === note.id;
                const isDeleting = deletingId === note.id;

                return (
                  <div key={note.id} className="tku-note-item">
                    <div className="tku-note-item__head">
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        {note.videoTimestamp !== null && note.videoTimestamp !== undefined ? (
                          <button
                            type="button"
                            className="tku-note-item__time-badge"
                            onClick={() => onSeekToTimestamp(note.videoTimestamp as number)}
                            title={`Nhấp để tua video tới mốc [${formatVideoTime(note.videoTimestamp)}]`}
                          >
                            <Play size={10} fill="currentColor" />
                            <span>{formatVideoTime(note.videoTimestamp)}</span>
                          </button>
                        ) : (
                          <span className="tku-note-item__general-badge">
                            Ghi chú chung
                          </span>
                        )}
                        <span className="tku-note-item__date">{formatDateTime(note.createdAt, note.createdAt)}</span>
                      </div>

                      <div className="tku-note-item__actions">
                        {!isEditing && (
                          <>
                            <button
                              type="button"
                              className="tku-note-action-btn"
                              onClick={() => handleStartEdit(note)}
                              title="Chỉnh sửa ghi chú"
                              aria-label="Sửa ghi chú"
                            >
                              <Edit3 size={14} />
                            </button>
                            <button
                              type="button"
                              className="tku-note-action-btn tku-note-action-btn--delete"
                              onClick={() => handleDeleteNote(note.id)}
                              disabled={isDeleting}
                              title="Xóa ghi chú"
                              aria-label="Xóa ghi chú"
                            >
                              {isDeleting ? <Loader2 size={14} className="tku-spin" /> : <Trash2 size={14} />}
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {isEditing ? (
                      <div style={{ marginTop: '8px' }}>
                        <textarea
                          className="tku-learning-note-textarea"
                          value={editContent}
                          onChange={(e) => setEditContent(e.target.value)}
                          onKeyDown={(e) => {
                            if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                              e.preventDefault();
                              handleSaveEdit(note.id);
                            }
                          }}
                          rows={3}
                          style={{ marginBottom: '10px' }}
                        />
                        <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                          <button
                            type="button"
                            onClick={handleCancelEdit}
                            className="tku-learning-save-note-btn"
                            style={{ background: '#f1f5f9', color: '#475569', borderColor: '#cbd5e1' }}
                          >
                            Hủy
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveEdit(note.id)}
                            disabled={isUpdating || !editContent.trim()}
                            className="tku-learning-save-note-btn"
                          >
                            {isUpdating ? <Loader2 size={13} className="tku-spin" /> : <Check size={13} />}
                            <span>Lưu thay đổi</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="tku-note-item__content">{note.content}</div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  },
);
LessonNotesPane.displayName = 'LessonNotesPane';

const GRADE_LABELS: Record<string, string> = {
  '10': 'Lớp 10',
  '11': 'Lớp 11',
  '12': 'Lớp 12',
  exam: 'Luyện thi THPTQG',
  other: 'Chuyên đề học thuật',
};

export const CourseLearningRoomPage: React.FC = () => {
  const { courseId, lessonId } = useParams<{ courseId: string; lessonId?: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  // State
  const [data, setData] = useState<CourseLearningRoomResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isUpdatingProgress, setIsUpdatingProgress] = useState<boolean>(false);

  // UI state
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(true);
  const [openChapters, setOpenChapters] = useState<Record<string, boolean>>({});
  const [avatarFailed, setAvatarFailed] = useState<boolean>(false);
  const [showChemistryRef, setShowChemistryRef] = useState<boolean>(false);

  // Quản lý tab bài học: đồng bộ mượt mà với URL query param theo chuẩn React
  const queryTab = searchParams.get('tab');
  const [userTab, setUserTab] = useState<'content' | 'resources' | 'flashcards' | 'teacher' | 'notes' | 'discussion' | 'ai' | null>(null);
  const [prevQueryTab, setPrevQueryTab] = useState<string | null>(queryTab);

  if (queryTab !== prevQueryTab) {
    setPrevQueryTab(queryTab);
    setUserTab(null);
  }

  const activeTab: 'content' | 'resources' | 'flashcards' | 'teacher' | 'notes' | 'discussion' | 'ai' =
    userTab ??
    (queryTab === 'discussion' ||
    queryTab === 'ai' ||
    queryTab === 'notes' ||
    queryTab === 'teacher' ||
    queryTab === 'resources' ||
    queryTab === 'flashcards'
      ? queryTab
      : 'content');
  const setActiveTab = setUserTab;

  // Assessments / Quizzes / Exams state
  const [assessments, setAssessments] = useState<StudentAssessmentItem[]>([]);

  // Mở Cổng chuẩn bị làm bài (Pre-exam Lobby) cho cả bài tập gắn bài học và đề thi toàn khóa
  const handleOpenAssessmentLobby = useCallback(
    (assessmentId: string) => {
      if (courseId) {
        navigate(`/courses/${courseId}/exams/${assessmentId}`);
      }
    },
    [courseId, navigate],
  );

  // Anti-seeking Warning & Video Completion state
  const [showSeekWarning, setShowSeekWarning] = useState<boolean>(false);
  const [seekWarningWatchedSec, setSeekWarningWatchedSec] = useState<number>(0);
  const [resumeTrigger, setResumeTrigger] = useState<number>(0);

  // Bookmark & Course Certificate modal states
  const [sidebarFilter, setSidebarFilter] = useState<'all' | 'bookmarked'>('all');
  const [isTogglingBookmark, setIsTogglingBookmark] = useState<boolean>(false);
  const [showCertificateModal, setShowCertificateModal] = useState<boolean>(false);
  const [certificateState, setCertificateState] = useState<{
    courseId: string;
    data: CourseCertificateStatusResponse;
  } | null>(null);
  const certificateData =
    certificateState && certificateState.courseId === courseId ? certificateState.data : null;
  const [isLoadingCertificate, setIsLoadingCertificate] = useState<boolean>(false);
  const [isExportingCertificatePdf, setIsExportingCertificatePdf] = useState<boolean>(false);

  // Tự động kiểm tra chứng nhận khi hoàn thành 100% khóa học; nếu đạt điều kiện thì mở popup cấp chứng chỉ tự động 1 lần
  const roomProgressPercent = data?.progressPercent ?? 0;
  useEffect(() => {
    if (!courseId || roomProgressPercent < 100) return;
    let isMounted = true;
    const seenKey = `tku_cert_popup_seen_${user?.id || 'guest'}_${courseId}`;

    courseService
      .getCourseCertificate(courseId)
      .then((res) => {
        if (!isMounted) return;
        setCertificateState({ courseId, data: res });
        if (res.isEligible && res.certificate) {
          let alreadyAutoShown = false;
          try {
            alreadyAutoShown = localStorage.getItem(seenKey) === '1';
          } catch {
            // ignore storage errors
          }
          if (!alreadyAutoShown) {
            try {
              localStorage.setItem(seenKey, '1');
            } catch {
              // ignore storage errors
            }
            setShowCertificateModal(true);
            toast.success('🎉 Chúc mừng bạn đã hoàn thành khóa học và nhận chứng nhận chính thức!');
          }
        }
      })
      .catch(() => {
        // ignore silent background check error
      });

    return () => {
      isMounted = false;
    };
  }, [courseId, roomProgressPercent, user?.id]);

  // Tải danh sách bài tập & đề thi của khóa học
  useEffect(() => {
    if (!courseId) return;
    let isMounted = true;
    courseService
      .getStudentAssessments(courseId)
      .then((res) => {
        if (isMounted) setAssessments(res);
      })
      .catch((err) => {
        console.error('Không thể tải danh sách bài tập của khóa học:', err);
      });

    return () => {
      isMounted = false;
    };
  }, [courseId]);

  const [refreshTrigger, setRefreshTrigger] = useState<number>(0);

  // Map bài tập theo từng bài học + tách danh sách bài kiểm tra toàn khóa (lessonId === null)
  const { assessmentsByLessonId, courseWideAssessments } = useMemo(() => {
    const map = new Map<string, StudentAssessmentItem[]>();
    const courseLevel: StudentAssessmentItem[] = [];
    for (const a of assessments) {
      if (a.lessonId) {
        const list = map.get(a.lessonId) || [];
        list.push(a);
        map.set(a.lessonId, list);
      } else {
        courseLevel.push(a);
      }
    }
    return { assessmentsByLessonId: map, courseWideAssessments: courseLevel };
  }, [assessments]);

  // 1. Fetch Room Data from Backend (Không gọi setState đồng bộ trong effect body)
  useEffect(() => {
    if (!courseId) return;

    let isMounted = true;
    courseService
      .getCourseLearningRoom(courseId)
      .then((response) => {
        if (isMounted) {
          setData(response);
          setErrorMessage(null);
        }
      })
      .catch((err: unknown) => {
        if (isMounted) {
          const msg = err instanceof Error ? err.message : 'Không thể tải dữ liệu phòng học.';
          setErrorMessage(msg);
        }
      })
      .finally(() => {
        if (isMounted) {
          setIsLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [courseId, refreshTrigger]);

  const handleRetry = useCallback(() => {
    setIsLoading(true);
    setErrorMessage(null);
    setRefreshTrigger((prev) => prev + 1);
  }, []);

  // 2. Flatten all lessons for easy sequential navigation
  const allLessons = useMemo<LearningLessonItem[]>(() => {
    if (!data?.chapters) return [];
    return data.chapters.flatMap((ch) => ch.lessons);
  }, [data]);

  const { firstIncompleteLesson, firstIncompleteIndex, lessonIndexById } = useMemo<{
    firstIncompleteLesson: LearningLessonItem | null;
    firstIncompleteIndex: number;
    lessonIndexById: Map<string, number>;
  }>(() => {
    const indexMap = new Map<string, number>();
    let pendingLesson: LearningLessonItem | null = null;
    let pendingIndex = -1;

    for (const [idx, lessonItem] of allLessons.entries()) {
      indexMap.set(lessonItem.id, idx);
      if (pendingLesson === null && !lessonItem.isCompleted) {
        pendingLesson = lessonItem;
        pendingIndex = idx;
      }
    }

    return {
      firstIncompleteLesson: pendingLesson,
      firstIncompleteIndex: pendingIndex,
      lessonIndexById: indexMap,
    };
  }, [allLessons]);

  const renderSidebarAssessmentCard = useCallback(
    (quiz: StudentAssessmentItem) => {
      const isDone = quiz.bestScore !== null;
      const badgeLabel =
        quiz.type === 'EXAM'
          ? 'Đề thi'
          : quiz.type === 'TEST'
          ? 'Kiểm tra'
          : 'Trắc nghiệm';

      const targetLessonIdx = quiz.lessonId
        ? (lessonIndexById.get(quiz.lessonId) ?? Number.MAX_SAFE_INTEGER)
        : Number.MAX_SAFE_INTEGER;
      const blockerLesson =
        firstIncompleteLesson &&
        firstIncompleteIndex !== -1 &&
        targetLessonIdx >= firstIncompleteIndex
          ? firstIncompleteLesson
          : null;
      const isLocked = Boolean(blockerLesson);

      const handleLockedTrigger = () => {
        if (!blockerLesson) return;
        toast.warning(
          `Vui lòng hoàn thành "${blockerLesson.title}" trước khi làm bài kiểm tra này.`,
        );
        navigate(`/courses/${courseId}/learn/${blockerLesson.id}`);
      };

      return (
        <div
          key={quiz.id}
          className={`tku-learning-sub-exercise-card ${isDone ? 'is-done' : ''} ${
            isLocked ? 'is-locked' : ''
          }`}
        >
          <div
            className="tku-learning-sub-exercise-main"
            onClick={() =>
              isLocked ? handleLockedTrigger() : handleOpenAssessmentLobby(quiz.id)
            }
            title={
              blockerLesson
                ? `Cần hoàn thành "${blockerLesson.title}" trước khi mở khóa bài kiểm tra`
                : 'Xem thông tin & chuẩn bị làm bài'
            }
          >
            <div
              className={`tku-learning-sub-exercise-icon ${
                isLocked ? 'is-locked' : isDone ? 'is-done' : 'is-ready'
              }`}
            >
              {isLocked ? (
                <Lock size={14} />
              ) : isDone ? (
                <CheckCircle2 size={14} />
              ) : (
                <FileCheck size={14} />
              )}
            </div>
            <div className="tku-learning-sub-exercise-body">
              <div className="tku-learning-sub-exercise-title-row">
                <span className="tku-learning-sub-exercise-title" title={quiz.title}>
                  {quiz.title}
                </span>
                <span className="tku-learning-sub-exercise-badge">{badgeLabel}</span>
              </div>
              <div className="tku-learning-sub-exercise-specs">
                <span>{quiz.totalQuestions} câu hỏi</span>
                {quiz.durationMinutes ? (
                  <>
                    <span className="tku-learning-sub-exercise-sep">•</span>
                    <span>{quiz.durationMinutes} phút</span>
                  </>
                ) : null}
                {!isLocked && isDone && quiz.bestScore !== null && (
                  <>
                    <span className="tku-learning-sub-exercise-sep">•</span>
                    <span className="tku-learning-sub-exercise-score">
                      Điểm: {quiz.bestScore}/10
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="tku-learning-sub-exercise-footer">
            {isLocked && blockerLesson ? (
              <span className="tku-learning-sub-exercise-lock-pill">
                <Lock size={11} />
                <span>Học xong bài trên để mở</span>
              </span>
            ) : isDone ? (
              <span className="tku-learning-sub-exercise-done-pill">
                <CheckCircle2 size={11} />
                <span>Đã hoàn thành</span>
              </span>
            ) : (
              <span className="tku-learning-sub-exercise-ready-pill">
                Sẵn sàng làm bài
              </span>
            )}

            <button
              type="button"
              className="tku-learning-sub-exercise-start-btn"
              disabled={isLocked}
              onClick={() => handleOpenAssessmentLobby(quiz.id)}
              title={
                blockerLesson
                  ? `Cần hoàn thành "${blockerLesson.title}" trước`
                  : isDone
                  ? 'Chuẩn bị làm lại bài'
                  : 'Chuẩn bị làm bài'
              }
            >
              {isLocked ? <Lock size={12} /> : <PlayCircle size={13} />}
              <span>{isLocked ? 'Chưa mở' : isDone ? 'Làm lại' : 'Bắt đầu'}</span>
            </button>
          </div>
        </div>
      );
    },
    [
      courseId,
      firstIncompleteIndex,
      firstIncompleteLesson,
      handleOpenAssessmentLobby,
      lessonIndexById,
      navigate,
    ],
  );

  // 3. Determine active lesson
  const activeLesson = useMemo<LearningLessonItem | null>(() => {
    if (allLessons.length === 0) return null;
    if (lessonId) {
      const found = allLessons.find((l) => l.id === lessonId);
      if (found) return found;
    }
    if (data?.currentLessonId) {
      const found = allLessons.find((l) => l.id === data.currentLessonId);
      if (found) return found;
    }
    return allLessons[0];
  }, [allLessons, lessonId, data]);

  const activeLessonContent = activeLesson?.content;
  const sanitizedLessonHtml = useMemo<string>(() => {
    if (!activeLessonContent) return '';
    return sanitizeLessonHtml(activeLessonContent).replace(/\n/g, '<br/>');
  }, [activeLessonContent]);

  // 4. Identify the chapter of the active lesson
  const activeChapter = useMemo<LearningChapterItem | null>(() => {
    if (!data?.chapters || !activeLesson) return null;
    return data.chapters.find((ch) => ch.id === activeLesson.chapterId) || null;
  }, [data, activeLesson]);

  // 5. Next & Previous Lesson Navigation
  const activeLessonIndex = useMemo<number>(() => {
    if (!activeLesson) return -1;
    return allLessons.findIndex((l) => l.id === activeLesson.id);
  }, [allLessons, activeLesson]);

  const prevLesson = useMemo<LearningLessonItem | null>(() => {
    if (activeLessonIndex > 0) return allLessons[activeLessonIndex - 1];
    return null;
  }, [allLessons, activeLessonIndex]);

  const nextLesson = useMemo<LearningLessonItem | null>(() => {
    if (activeLessonIndex >= 0 && activeLessonIndex < allLessons.length - 1) {
      return allLessons[activeLessonIndex + 1];
    }
    return null;
  }, [allLessons, activeLessonIndex]);

  // 6. Tài liệu đính kèm & Slide bài học (PDF / Slide / Docs / Drive)
  const lessonAttachments = useMemo<LessonAttachment[]>(() => {
    const { attachments: legacy } = parseAttachmentsFromContent(activeLesson?.content, {
      includeDirectUrls: true,
    });
    return mergeLessonAttachments(activeLesson?.attachments, legacy);
  }, [activeLesson?.attachments, activeLesson?.content]);

  const [downloadingAttachmentId, setDownloadingAttachmentId] = useState<string | null>(null);
  const [previewAttachment, setPreviewAttachment] = useState<LessonAttachment | null>(null);

  const handleDownloadAttachment = useCallback(
    async (att: LessonAttachment) => {
      const safeUrl = getSafeExternalUrl(att.url, { allowRelative: true });

      if (isWebPageAttachmentUrl(att.url, att.type)) {
        if (!safeUrl) {
          toast.error('Liên kết tài liệu không hợp lệ hoặc không an toàn.');
          return;
        }
        window.open(safeUrl, '_blank', 'noopener,noreferrer');
        toast.success(`Đang mở liên kết tài liệu: ${att.title}`);
        return;
      }

      const triggerDownload = (href: string, filename: string, openBlankFallback = false) => {
        const a = document.createElement('a');
        a.href = href;
        a.download = filename;
        if (openBlankFallback) {
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
        }
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      };

      const initialFilename = resolveAttachmentDownloadName(att.title, att.url);
      const isUuidAttachment = isDatabaseAttachmentId(att.id);

      if (!att.url.startsWith('http') && !isUuidAttachment) {
        if (!safeUrl) {
          toast.error('Liên kết tài liệu không hợp lệ hoặc không an toàn.');
          return;
        }
        triggerDownload(safeUrl, initialFilename, true);
        toast.success(`Đang tải xuống: ${initialFilename}`);
        return;
      }

      setDownloadingAttachmentId(att.id);
      try {
        const resolved = await courseService.resolveLessonAttachmentPayload({
          courseId,
          attachment: att,
          disposition: 'attachment',
        });

        if (resolved.isHtmlPage || !resolved.blob) {
          if (!safeUrl) {
            toast.error('Liên kết tài liệu không hợp lệ hoặc không an toàn.');
            return;
          }
          window.open(safeUrl, '_blank', 'noopener,noreferrer');
          toast.success(`Đang mở tài liệu: ${att.title}`);
          return;
        }

        const objectUrl = URL.createObjectURL(resolved.blob);
        try {
          triggerDownload(objectUrl, resolved.filename);
        } finally {
          setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
        }
        toast.success(`Đã tải về đúng định dạng: ${resolved.filename}`);
      } catch (err: unknown) {
        if (isUuidAttachment || !safeUrl) {
          toast.error(
            err instanceof Error ? err.message : `Không thể tải xuống tệp ${initialFilename}.`,
          );
        } else {
          window.open(safeUrl, '_blank', 'noopener,noreferrer');
          toast.info(`Đang mở tệp để tải xuống: ${initialFilename}`);
        }
      } finally {
        setDownloadingAttachmentId((curr) => (curr === att.id ? null : curr));
      }
    },
    [courseId],
  );

  // 7. Navigation to lesson, bookmarks & certificate
  const bookmarkedLessonsCount = useMemo(() => {
    return allLessons.filter((l) => l.isBookmarked).length;
  }, [allLessons]);

  const handleToggleBookmark = useCallback(async () => {
    if (!courseId || !activeLesson || isTogglingBookmark) return;
    setIsTogglingBookmark(true);
    try {
      const res = await courseService.toggleLessonBookmark(courseId, activeLesson.id);
      setData((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          chapters: prev.chapters.map((ch) => ({
            ...ch,
            lessons: ch.lessons.map((l) =>
              l.id === activeLesson.id ? { ...l, isBookmarked: res.isBookmarked } : l,
            ),
          })),
        };
      });
      toast.success(
        res.isBookmarked
          ? 'Đã lưu bài học vào danh sách yêu thích!'
          : 'Đã bỏ lưu bài học khỏi danh sách yêu thích.',
      );
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : 'Không thể cập nhật đánh dấu bài học.',
      );
    } finally {
      setIsTogglingBookmark(false);
    }
  }, [courseId, activeLesson, isTogglingBookmark]);

  const handleOpenCertificateModal = useCallback(async () => {
    if (!courseId) return;
    setShowCertificateModal(true);
    if (certificateData?.isEligible && certificateData.certificate) {
      return;
    }
    setIsLoadingCertificate(true);
    try {
      const res = await courseService.getCourseCertificate(courseId);
      setCertificateState({ courseId, data: res });
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : 'Không thể kiểm tra chứng nhận khóa học.',
      );
      setShowCertificateModal(false);
    } finally {
      setIsLoadingCertificate(false);
    }
  }, [courseId, certificateData]);

  const handleSelectLesson = useCallback(
    (targetLessonId: string) => {
      if (!courseId) return;
      navigate(`/courses/${courseId}/learn/${targetLessonId}`);
    },
    [courseId, navigate],
  );

  const firstIncompletePrecedingLesson =
    firstIncompleteLesson &&
    firstIncompleteIndex !== -1 &&
    activeLessonIndex > firstIncompleteIndex
      ? firstIncompleteLesson
      : null;

  // 9. Helper dùng chung đánh dấu hoàn thành bài học (video hoặc lý thuyết)
  const markActiveLessonCompleted = useCallback(
    async (successMessage: string, fallbackErrorMessage: string) => {
      if (!courseId || !activeLesson || activeLesson.isCompleted || isUpdatingProgress) return;

      if (firstIncompletePrecedingLesson) {
        toast.warning(
          `Vui lòng hoàn thành bài học "${firstIncompletePrecedingLesson.title}" trước khi đánh dấu hoàn thành bài này.`,
        );
        return;
      }

      setIsUpdatingProgress(true);
      try {
        const res = await courseService.updateLessonProgress(courseId, activeLesson.id, {
          isCompleted: true,
          progressPercent: 100,
        });

        completedLessonIdsRef.current.add(activeLesson.id);

        setData((prev) => {
          if (!prev) return null;
          const updatedChapters = prev.chapters.map((ch) => ({
            ...ch,
            lessons: ch.lessons.map((les) =>
              les.id === activeLesson.id
                ? {
                    ...les,
                    isCompleted: true,
                    progressPercent: 100,
                  }
                : les,
            ),
          }));

          const totalCompleted = updatedChapters
            .flatMap((c) => c.lessons)
            .filter((l) => l.isCompleted).length;

          return {
            ...prev,
            chapters: updatedChapters,
            completedLessons: totalCompleted,
            progressPercent: res.courseProgressPercent,
          };
        });

        toast.success(successMessage);
      } catch (err: unknown) {
        toast.error(err instanceof Error ? err.message : fallbackErrorMessage);
      } finally {
        setIsUpdatingProgress(false);
      }
    },
    [courseId, activeLesson, isUpdatingProgress, firstIncompletePrecedingLesson],
  );

  // Tự động đánh dấu hoàn thành bài học khi xem xong video
  const handleAutoMarkComplete = useCallback(async () => {
    if (!activeLesson) return;
    await markActiveLessonCompleted(
      `🎉 Chúc mừng! Bạn đã hoàn thành bài giảng "${activeLesson.title}".`,
      'Không thể lưu tiến độ học tập.',
    );
  }, [activeLesson, markActiveLessonCompleted]);

  // Hoàn thành thủ công cho bài đọc lý thuyết (không có video)
  const handleCompleteTheoryLesson = useCallback(async () => {
    if (!activeLesson) return;
    await markActiveLessonCompleted(
      `🎉 Chúc mừng! Bạn đã hoàn thành bài học lý thuyết "${activeLesson.title}".`,
      'Không thể cập nhật tiến độ bài học.',
    );
  }, [activeLesson, markActiveLessonCompleted]);

  // Kích hoạt hiển thị UI cảnh báo không được tua video
  const handleSeekWarning = useCallback((maxWatchedSec: number) => {
    setSeekWarningWatchedSec(maxWatchedSec);
    setShowSeekWarning(true);
  }, []);

  // Đóng modal cảnh báo và cho video tiếp tục phát từ mốc an toàn
  const handleDismissSeekWarning = useCallback(() => {
    setShowSeekWarning(false);
    setResumeTrigger((prev) => prev + 1);
  }, []);

  const currentVideoTimeRef = useRef<number>(0);
  const currentVideoDurationRef = useRef<number>(0);
  const lastSavedPositionRef = useRef<number>(0);
  const activeLessonLastPosRef = useRef<number>(0);
  const activeLessonIdRef = useRef<string | undefined>(undefined);
  const completedLessonIdsRef = useRef<Set<string>>(new Set());
  const hasPrecedingBlocker = Boolean(firstIncompletePrecedingLesson);

  useEffect(() => {
    activeLessonLastPosRef.current = activeLesson?.lastPosition ?? 0;
    activeLessonIdRef.current = activeLesson?.id;
    if (activeLesson?.id && activeLesson.isCompleted) {
      completedLessonIdsRef.current.add(activeLesson.id);
    }
  }, [activeLesson?.id, activeLesson?.lastPosition, activeLesson?.isCompleted]);

  const [seekTarget, setSeekTarget] = useState<{
    lessonId: string;
    time: number;
    trigger: number;
  } | null>(null);

  const flushLessonPosition = useCallback(
    (
      targetCourseId: string | undefined,
      targetLessonId: string | undefined,
      targetCompleted: boolean | undefined,
      hasBlocker: boolean,
    ) => {
      if (
        !targetCourseId ||
        !targetLessonId ||
        targetCompleted ||
        hasBlocker ||
        completedLessonIdsRef.current.has(targetLessonId)
      ) {
        return;
      }
      const currentPos = Math.floor(currentVideoTimeRef.current);
      if (currentPos < 3 || Math.abs(currentPos - lastSavedPositionRef.current) < 5) {
        return;
      }
      lastSavedPositionRef.current = currentPos;
      const duration = currentVideoDurationRef.current;
      const computedPercent =
        duration > 0 ? Math.min(99, Math.max(1, Math.round((currentPos / duration) * 100))) : undefined;
      void courseService
        .updateLessonProgress(targetCourseId, targetLessonId, {
          lastPosition: currentPos,
          ...(computedPercent !== undefined ? { progressPercent: computedPercent } : {}),
        })
        .then(() => {
          setData((prev) => {
            if (!prev) return null;
            return {
              ...prev,
              chapters: prev.chapters.map((ch) => ({
                ...ch,
                lessons: ch.lessons.map((les) =>
                  les.id === targetLessonId
                    ? {
                        ...les,
                        lastPosition: currentPos,
                        ...(computedPercent !== undefined
                          ? { progressPercent: Math.max(les.progressPercent, computedPercent) }
                          : {}),
                      }
                    : les,
                ),
              })),
            };
          });
        })
        .catch(() => {});
    },
    [],
  );

  // Chỉ khởi tạo lại bộ đếm vị trí video khi chuyển bài học khác (tránh reset khi heartbeat lưu tiến độ)
  useEffect(() => {
    const initialPos = activeLessonLastPosRef.current;
    currentVideoTimeRef.current = initialPos;
    currentVideoDurationRef.current = 0;
    lastSavedPositionRef.current = initialPos;
  }, [activeLesson?.id]);

  useEffect(() => {
    const lessonIdSnap = activeLesson?.id;
    const isCompletedSnap = activeLesson?.isCompleted;
    const hasPrecedingBlockerSnap = hasPrecedingBlocker;

    if (!courseId || !lessonIdSnap || isCompletedSnap || hasPrecedingBlockerSnap) {
      return;
    }

    const timerId = setInterval(() => {
      flushLessonPosition(courseId, lessonIdSnap, isCompletedSnap, hasPrecedingBlockerSnap);
    }, PROGRESS_SAVE_INTERVAL_MS);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushLessonPosition(courseId, lessonIdSnap, isCompletedSnap, hasPrecedingBlockerSnap);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      clearInterval(timerId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      flushLessonPosition(courseId, lessonIdSnap, isCompletedSnap, hasPrecedingBlockerSnap);
    };
  }, [
    courseId,
    activeLesson?.id,
    activeLesson?.isCompleted,
    hasPrecedingBlocker,
    flushLessonPosition,
  ]);

  const handleTimeUpdate = useCallback((seconds: number, duration?: number) => {
    currentVideoTimeRef.current = seconds;
    if (typeof duration === 'number' && duration > 0) {
      currentVideoDurationRef.current = duration;
    }
  }, []);

  const getCurrentVideoTime = useCallback(() => currentVideoTimeRef.current, []);

  const handleSeekToTimestamp = useCallback((seconds: number) => {
    const targetLessonId = activeLessonIdRef.current;
    if (targetLessonId) {
      setSeekTarget({ lessonId: targetLessonId, time: seconds, trigger: Date.now() });
    }
    const playerCard = document.getElementById('main-learning-content');
    if (playerCard) {
      playerCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    toast.success(`Đã chuyển video đến mốc [${formatVideoTime(seconds)}]`, { duration: 2500 });
  }, []);

  // Toggle chapter accordion
  const toggleChapter = useCallback((chapterId: string) => {
    setOpenChapters((prev) => ({
      ...prev,
      [chapterId]: !prev[chapterId],
    }));
  }, []);

  // Format teacher initials
  const teacherFullName = data?.course?.teacher?.fullName;
  const teacherInitials = useMemo(
    () => getInitials(teacherFullName, 'GV'),
    [teacherFullName],
  );

  // --------------------------------------------------------------------------
  // RENDER: LOADING STATE
  // --------------------------------------------------------------------------
  const isCourseTransitioning = Boolean(
    courseId && data?.course?.id && data.course.id !== courseId && !errorMessage,
  );
  if (isLoading || isCourseTransitioning) {
    return (
      <div className="tku-learning-loading-screen" role="status" aria-live="polite">
        <Loader2 className="tku-learning-spinner" size={48} />
        <h2 style={{ fontSize: 18, fontWeight: 700, margin: 0 }}>
          Đang chuẩn bị không gian học tập...
        </h2>
        <p style={{ color: '#94a3b8', fontSize: 13.5, margin: 0 }}>
          Hệ thống đang tải dữ liệu bài giảng và giáo trình từ máy chủ TKU.
        </p>
      </div>
    );
  }

  // --------------------------------------------------------------------------
  // RENDER: ERROR STATE
  // --------------------------------------------------------------------------
  if (errorMessage || !data) {
    return (
      <div className="tku-learning-error-screen">
        <div className="tku-learning-error-box">
          <div className="tku-learning-error-icon">
            <AlertCircle size={32} />
          </div>
          <h2 className="tku-learning-error-title">Không thể truy cập phòng học</h2>
          <p className="tku-learning-error-desc">
            {errorMessage || 'Bạn chưa ghi danh vào khóa học này hoặc phiên đăng nhập đã hết hạn.'}
          </p>
          <div className="tku-learning-error-actions">
            <button
              type="button"
              onClick={handleRetry}
              className="tku-learning-btn tku-learning-btn--secondary"
            >
              <RotateCcw size={15} />
              <span>Thử lại</span>
            </button>
            <Link
              to={courseId ? `/courses/${courseId}` : '/courses'}
              className="tku-learning-btn tku-learning-btn--primary"
            >
              <ArrowLeft size={15} />
              <span>Quay lại khóa học</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const { course, chapters, totalLessons, completedLessons, progressPercent } = data;
  const youtubeVideoId = getYouTubeVideoId(activeLesson?.videoUrl);
  const isDirectVideo = isDirectVideoUrl(activeLesson?.videoUrl);

  return (
    <div className="tku-learning-room">
      {/* 1. THANH ĐIỀU HƯỚNG CHÍNH CỦA HỆ THỐNG TKU (GIỮ NGUYÊN) */}
      <Navbar />

      {/* 2. KHÔNG GIAN HỌC TẬP (CONTAINER CHUẨN ĐỒNG BỘ TOÀN HỆ THỐNG TKU) */}
      <div className="tku-container tku-learning-container">
        {/* 3. MAIN CONTENT LAYOUT (VIDEO STAGE & CURRICULUM SIDEBAR) */}
        <div className="tku-learning-layout">
        {/* LEFT COLUMN: UNIFIED VIDEO PLAYER CARD & LESSON DETAILS */}
        <main className="tku-learning-main" id="main-learning-content">
          {/* KHỐI PLAYER GỘP THỐNG NHẤT (HEADER KHÓA HỌC + VIDEO 16:9 + ĐIỀU KHIỂN BÀI HỌC) */}
          <div className="tku-learning-player-card">
            {/* 1. TOP HEADER CỦA KHỐI PLAYER (HIỂN THỊ ĐỊNH DANH KHÓA HỌC) */}
            <div className="tku-learning-player-header">
              <div className="tku-learning-player-header__left">
                <span className="tku-learning-player-header__badge">
                  <GraduationCap size={13} />
                  <span>{GRADE_LABELS[course.grade] || course.grade}</span>
                </span>
                <h1 className="tku-learning-player-header__course-title" title={course.title}>
                  {course.title}
                </h1>
              </div>

              <div className="tku-learning-player-header__right">
                <button
                  type="button"
                  className="tku-learning-header-pill-btn"
                  onClick={() => setShowChemistryRef(true)}
                  title="Tra cứu nhanh Bảng tuần hoàn, Dãy điện hóa & Bảng tính tan"
                >
                  <FlaskConical size={13} />
                  <span>Tra cứu Hóa học</span>
                </button>

                <Link
                  to={`/wrong-questions?courseId=${encodeURIComponent(course.id)}`}
                  className="tku-learning-header-pill-btn"
                  title="Ôn tập lại các câu hỏi bạn đã làm sai trong khóa học"
                >
                  <RotateCcw size={13} />
                  <span>Ôn câu sai</span>
                </Link>

                {progressPercent >= 100 &&
                  certificateData?.isEligible &&
                  certificateData?.certificate && (
                    <button
                      type="button"
                      className="tku-learning-header-pill-btn is-earned"
                      onClick={() => void handleOpenCertificateModal()}
                      title="Xem tổng kết khóa học và chứng nhận hoàn thành"
                    >
                      <Award size={14} />
                      <span>Chứng nhận</span>
                    </button>
                  )}

                {/* Khi danh mục bài học đang ẩn, hiện nút mở lại ngay trên Player */}
                {!isSidebarOpen && (
                  <button
                    type="button"
                    className="tku-learning-sidebar-reopen-btn"
                    onClick={() => setIsSidebarOpen(true)}
                    aria-label="Mở danh sách bài học"
                    title="Mở lại danh mục bài học"
                  >
                    <Menu size={14} />
                    <span>Hiện bài học ({completedLessons}/{totalLessons})</span>
                  </button>
                )}
              </div>
            </div>

            {/* 2. MÀN HÌNH PHÁT VIDEO Ở GIỮA VỚI CƠ CHẾ CHỐNG TUA & TỰ ĐỘNG HOÀN THÀNH */}
            <section className="tku-learning-stage" aria-label="Khu vực phát video bài giảng">
              <div className="tku-learning-video-container">
                {youtubeVideoId ? (
                  <YouTubeVideoPlayer
                    key={`${activeLesson?.id}_${youtubeVideoId}`}
                    videoId={youtubeVideoId}
                    title={activeLesson ? activeLesson.title : 'Video bài giảng'}
                    initialPosition={activeLesson?.lastPosition ?? 0}
                    onEnded={handleAutoMarkComplete}
                    onSeekWarning={handleSeekWarning}
                    resumeTrigger={resumeTrigger}
                    onTimeUpdate={handleTimeUpdate}
                    seekTarget={
                      seekTarget && seekTarget.lessonId === activeLesson?.id
                        ? seekTarget
                        : null
                    }
                  />
                ) : isDirectVideo && activeLesson?.videoUrl ? (
                  <NativeVideoPlayer
                    key={`${activeLesson?.id}_${activeLesson.videoUrl}`}
                    videoUrl={activeLesson.videoUrl}
                    poster={course.thumbnailUrl || undefined}
                    initialPosition={activeLesson?.lastPosition ?? 0}
                    onEnded={handleAutoMarkComplete}
                    onSeekWarning={handleSeekWarning}
                    resumeTrigger={resumeTrigger}
                    onTimeUpdate={handleTimeUpdate}
                    seekTarget={
                      seekTarget && seekTarget.lessonId === activeLesson?.id
                        ? seekTarget
                        : null
                    }
                  />
                ) : (
                  <div className="tku-learning-no-video">
                    <div className="tku-learning-no-video__icon">
                      <BookOpen size={36} />
                    </div>
                    <h3 className="tku-learning-no-video__title">
                      {activeLesson ? activeLesson.title : 'Bài học lý thuyết chuyên đề'}
                    </h3>
                    <p className="tku-learning-no-video__desc">
                      Bài học này tập trung vào kiến thức lý thuyết và tài liệu bài đọc học thuật.
                      Mời bạn nghiên cứu chi tiết nội dung bài giảng ở phần tài liệu bên dưới.
                    </p>
                    {activeLesson && !activeLesson.isCompleted && (
                      firstIncompletePrecedingLesson ? (
                        <div className="tku-learning-no-video__locked-box">
                          <button
                            type="button"
                            className="tku-learning-no-video__action-btn"
                            disabled
                            title={`Cần hoàn thành "${firstIncompletePrecedingLesson.title}" trước`}
                          >
                            <Lock size={15} />
                            <span>Cần hoàn thành bài học trước</span>
                          </button>
                          <p className="tku-learning-no-video__locked-hint">
                            Bạn cần hoàn thành{' '}
                            <strong>{firstIncompletePrecedingLesson.title}</strong> trước khi
                            đánh dấu đã học xong bài này.{' '}
                            <button
                              type="button"
                              className="tku-learning-no-video__jump-link"
                              onClick={() => handleSelectLesson(firstIncompletePrecedingLesson.id)}
                            >
                              Học ngay bài trước →
                            </button>
                          </p>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className="tku-learning-no-video__action-btn"
                          onClick={handleCompleteTheoryLesson}
                          disabled={isUpdatingProgress}
                        >
                          {isUpdatingProgress ? (
                            <Loader2 size={15} className="tku-learning-spinner" />
                          ) : (
                            <CheckCircle2 size={15} />
                          )}
                          <span>Xác nhận đã đọc xong lý thuyết</span>
                        </button>
                      )
                    )}
                    {activeLesson && activeLesson.isCompleted && (
                      <div className="tku-learning-no-video__done-badge">
                        <CheckCircle2 size={15} />
                        <span>Bạn đã hoàn thành bài học lý thuyết này</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </section>

            {/* 3. THANH ĐIỀU KHIỂN & BÀI HỌC Ở ĐÁY CỦA KHỐI PLAYER */}
            <section className="tku-learning-controls-bar" aria-label="Điều khiển bài học">
              <div className="tku-learning-lesson-title-meta">
                <div className="tku-learning-lesson-meta-top">
                  <Link
                    to={`/courses/${course.id}`}
                    className="tku-learning-back-course-btn"
                    title="Quay lại trang chi tiết khóa học"
                  >
                    <ArrowLeft size={13} />
                    <span>Chi tiết khóa học</span>
                  </Link>
                  <span className="tku-learning-meta-sep" aria-hidden="true">•</span>
                  <span className="tku-learning-chapter-crumb">
                    {activeChapter ? activeChapter.title : 'Chương học'}
                  </span>
                  {activeLesson?.isCompleted && (
                    <>
                      <span className="tku-learning-meta-sep" aria-hidden="true">•</span>
                      <span className="tku-learning-completed-pill">
                        <CheckCircle2 size={12} />
                        <span>Đã hoàn thành</span>
                      </span>
                    </>
                  )}
                </div>
                <h2 className="tku-learning-active-title">
                  {activeLesson ? activeLesson.title : 'Bài học'}
                </h2>
              </div>

              <div className="tku-learning-nav-btns">
                <div className="tku-learning-action-group">
                  {/* Nút Đánh dấu / Lưu bài học yêu thích */}
                  <button
                    type="button"
                    className={`tku-learning-btn tku-learning-btn--bookmark ${
                      activeLesson?.isBookmarked ? 'is-bookmarked' : ''
                    }`}
                    onClick={() => void handleToggleBookmark()}
                    disabled={!activeLesson || isTogglingBookmark}
                    title={
                      activeLesson?.isBookmarked
                        ? 'Bỏ đánh dấu bài học này'
                        : 'Đánh dấu / Lưu bài học quan trọng để mở lại nhanh'
                    }
                  >
                    <Bookmark
                      size={15}
                      fill={activeLesson?.isBookmarked ? 'currentColor' : 'none'}
                    />
                    <span>{activeLesson?.isBookmarked ? 'Đã lưu' : 'Lưu bài học'}</span>
                  </button>
                </div>

                <span className="tku-learning-actions-divider" aria-hidden="true" />

                <div className="tku-learning-action-group">
                  {/* Previous Lesson */}
                  <button
                    type="button"
                    className="tku-learning-btn tku-learning-btn--secondary"
                    disabled={!prevLesson}
                    onClick={() => prevLesson && handleSelectLesson(prevLesson.id)}
                    title={prevLesson ? `Bài trước: ${prevLesson.title}` : 'Đây là bài đầu tiên'}
                  >
                    <ArrowLeft size={15} />
                    <span>Bài trước</span>
                  </button>

                  {/* Next Lesson */}
                  <button
                    type="button"
                    className="tku-learning-btn tku-learning-btn--primary"
                    disabled={!nextLesson}
                    onClick={() => nextLesson && handleSelectLesson(nextLesson.id)}
                    title={nextLesson ? `Bài tiếp: ${nextLesson.title}` : 'Bạn đã xem đến bài cuối cùng'}
                  >
                    <span>Bài tiếp theo</span>
                    <ArrowRight size={15} />
                  </button>
                </div>
              </div>
            </section>
          </div>

          {/* 2.3 LESSON DETAILS & ACADEMIC TABS */}
          <section className="tku-learning-details-section">
            <nav className="tku-learning-tabs-nav" aria-label="Thanh chuyển tab nội dung">
              <button
                type="button"
                className={`tku-learning-tab-btn ${activeTab === 'content' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('content')}
              >
                <BookOpen size={16} />
                <span>Nội dung bài học</span>
              </button>

              <button
                type="button"
                className={`tku-learning-tab-btn ${activeTab === 'resources' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('resources')}
              >
                <FileDown size={16} />
                <span>Tài liệu & Slide</span>
                {lessonAttachments.length > 0 && (
                  <span className="tku-learning-tab-count">{lessonAttachments.length}</span>
                )}
              </button>

              <button
                type="button"
                className={`tku-learning-tab-btn ${activeTab === 'notes' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('notes')}
              >
                <Edit3 size={16} />
                <span>Ghi chú của bạn</span>
              </button>

              <button
                type="button"
                className={`tku-learning-tab-btn ${activeTab === 'flashcards' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('flashcards')}
              >
                <Layers size={16} />
                <span>Flashcards</span>
              </button>

              <button
                type="button"
                className={`tku-learning-tab-btn ${activeTab === 'teacher' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('teacher')}
              >
                <GraduationCap size={16} />
                <span>Giảng viên</span>
              </button>

              <button
                type="button"
                className={`tku-learning-tab-btn ${activeTab === 'discussion' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('discussion')}
              >
                <MessageSquare size={16} />
                <span>Thảo luận học tập</span>
              </button>

              <button
                type="button"
                className={`tku-learning-tab-btn ${activeTab === 'ai' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('ai')}
              >
                <Sparkles size={16} />
                <span>Trợ lý Gia sư AI</span>
              </button>
            </nav>

            <div className="tku-learning-tab-panel">
              {/* TAB 1: NỘI DUNG BÀI HỌC */}
              {activeTab === 'content' && (
                <div className="tku-learning-content-pane">
                  {sanitizedLessonHtml ? (
                    <article key={activeLesson?.id} className="tku-learning-markdown-body">
                      <div
                        dangerouslySetInnerHTML={{
                          __html: sanitizedLessonHtml,
                        }}
                      />
                    </article>
                  ) : (
                    <div className="tku-learning-placeholder-card">
                      <div className="tku-learning-placeholder-card__icon">
                        <FileText size={24} />
                      </div>
                      <h4 className="tku-learning-placeholder-card__title">Tài liệu bài giảng</h4>
                      <p className="tku-learning-placeholder-card__desc">
                        Bài học này hiện chưa có tài liệu văn bản bổ sung. Bạn có thể theo dõi kiến thức trực tiếp qua video phía trên.
                      </p>
                    </div>
                  )}

                  {activeLesson && (
                    <LessonFeedbackCard
                      key={`lesson_fb_${course.id}_${activeLesson.id}`}
                      courseId={course.id}
                      lessonId={activeLesson.id}
                      lessonTitle={activeLesson.title}
                      isCourseTeacher={user?.role === 'TEACHER' && course.teacher.id === user?.id}
                    />
                  )}
                </div>
              )}

              {/* TAB MỚI: TÀI LIỆU & SLIDE BÀI GIẢNG ĐÍNH KÈM */}
              {activeTab === 'resources' && (
                <div className="tku-learning-resources-pane">
                  <div className="tku-learning-resources-header">
                    <h3 className="tku-learning-resources-title">
                      <FileDown size={20} style={{ color: '#166534' }} />
                      <span>Tài liệu học tập & Slide đính kèm bài giảng</span>
                    </h3>
                    <p className="tku-learning-resources-subtitle">
                      Tải về tài liệu PDF, Slide thuyết trình hoặc tệp thực hành do giảng viên cung cấp để ôn tập và làm bài tập.
                    </p>
                  </div>

                  {lessonAttachments.length > 0 ? (
                    <div className="tku-learning-resources-list">
                      {lessonAttachments.map((att) => (
                        <div key={att.id} className="tku-resource-card">
                          <div className="tku-resource-card__left">
                            <div className={`tku-resource-card__icon-box tku-resource-card__icon-box--${att.type}`}>
                              {att.type === 'slide' ? (
                                <Presentation size={22} />
                              ) : att.type === 'doc' ? (
                                <FileCheck size={22} />
                              ) : (
                                <FileText size={22} />
                              )}
                            </div>
                            <div className="tku-resource-card__info">
                              <div className="tku-resource-card__title-row">
                                <h4 className="tku-resource-card__title">{att.title}</h4>
                                <span className={`tku-resource-card__tag tku-resource-card__tag--${att.type}`}>
                                  {getAttachmentExtension(att.url, att.title)?.toUpperCase() || att.type.toUpperCase()}
                                </span>
                              </div>
                              <p className="tku-resource-card__desc">
                                Học liệu bổ trợ chính thức cho bài học "{activeLesson?.title}"
                                {formatAttachmentSize(att.fileSize)
                                  ? ` • ${formatAttachmentSize(att.fileSize)}`
                                  : ''}
                              </p>
                            </div>
                          </div>

                          <div className="tku-resource-card__actions">
                            <button
                              type="button"
                              className="tku-resource-btn tku-resource-btn--primary"
                              disabled={downloadingAttachmentId === att.id}
                              onClick={() => void handleDownloadAttachment(att)}
                              title={`Tải xuống ${att.title}`}
                            >
                              {downloadingAttachmentId === att.id ? (
                                <Loader2 size={14} className="tku-learning-spinner" />
                              ) : (
                                <Download size={14} />
                              )}
                              <span>{downloadingAttachmentId === att.id ? 'Đang tải...' : 'Tải về'}</span>
                            </button>
                            <button
                              type="button"
                              className="tku-resource-btn tku-resource-btn--secondary"
                              onClick={() => setPreviewAttachment(att)}
                              title="Xem trước trực tiếp trên hệ thống"
                            >
                              <Eye size={14} />
                              <span>Xem trực tiếp</span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="tku-learning-placeholder-card">
                      <div className="tku-learning-placeholder-card__icon">
                        <FileText size={24} />
                      </div>
                      <h4 className="tku-learning-placeholder-card__title">Chưa có tệp đính kèm riêng biệt</h4>
                      <p className="tku-learning-placeholder-card__desc">
                        Giảng viên chưa tải lên tệp tài liệu PDF hoặc Slide riêng cho bài học này.
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: GHI CHÚ BÀI HỌC CÁ NHÂN */}
              {activeTab === 'notes' && activeLesson && (
                <LessonNotesPane
                  key={`lesson_notes_${course.id}_${activeLesson.id}`}
                  courseId={course.id}
                  lessonId={activeLesson.id}
                  onSeekToTimestamp={handleSeekToTimestamp}
                  getCurrentVideoTime={getCurrentVideoTime}
                />
              )}

              {/* TAB MỚI: THẺ GHI NHỚ NHANH (FLASHCARDS) */}
              {activeTab === 'flashcards' && activeLesson && (
                <LessonFlashcardsPane
                  key={`lesson_flashcards_${course.id}_${activeLesson.id}`}
                  courseId={course.id}
                  lessonId={activeLesson.id}
                />
              )}

              {/* TAB 3: THÔNG TIN GIẢNG VIÊN */}
              {activeTab === 'teacher' && (
                <div className="tku-learning-teacher-pane">
                  <div className="tku-learning-teacher-card">
                    <div className="tku-learning-teacher-profile">
                      <div className="tku-learning-teacher-avatar-wrap">
                        {course.teacher.avatarUrl && !avatarFailed ? (
                          <img
                            src={course.teacher.avatarUrl}
                            alt={course.teacher.fullName}
                            className="tku-learning-teacher-avatar"
                            referrerPolicy="no-referrer"
                            onError={() => setAvatarFailed(true)}
                          />
                        ) : (
                          <div className="tku-learning-teacher-avatar-fallback">
                            {teacherInitials}
                          </div>
                        )}
                      </div>

                      <div className="tku-learning-teacher-info">
                        <div className="tku-learning-teacher-name-row">
                          <h4 className="tku-learning-teacher-name">
                            {course.teacher.fullName}
                          </h4>
                          <span className="tku-learning-teacher-badge">
                            <ShieldCheck size={12} />
                            <span>Giảng viên chuyên môn TKU</span>
                          </span>
                        </div>
                        <p className="tku-learning-teacher-title">
                          Giảng viên phụ trách nội dung và giải đáp thắc mắc cho khóa học{' '}
                          <strong>{course.title}</strong>.
                        </p>
                      </div>
                    </div>

                    <div className="tku-learning-teacher-actions">
                      <button
                        type="button"
                        className="tku-learning-btn tku-learning-btn--primary"
                        onClick={() => setActiveTab('discussion')}
                      >
                        <MessageSquare size={15} />
                        <span>Hỏi đáp giảng viên</span>
                      </button>
                      <Link
                        to={`/courses/${course.id}`}
                        className="tku-learning-btn tku-learning-btn--secondary"
                      >
                        <BookOpen size={15} />
                        <span>Trang khóa học</span>
                      </Link>
                    </div>
                  </div>

                  <div className="tku-learning-teacher-meta-grid">
                    <div className="tku-learning-teacher-meta-card">
                      <div className="tku-learning-teacher-meta-card__head">
                        <div className="tku-learning-teacher-meta-card__icon">
                          <GraduationCap size={18} />
                        </div>
                        <h5 className="tku-learning-teacher-meta-card__title">
                          Giới thiệu khóa học phụ trách
                        </h5>
                      </div>
                      <p className="tku-learning-teacher-meta-card__desc">
                        {course.description?.trim() ||
                          'Khóa học được biên soạn bám sát trọng tâm kiến thức, kết hợp bài giảng trực quan, tài liệu tóm tắt, flashcard và bài kiểm tra đánh giá năng lực.'}
                      </p>
                    </div>

                    <div className="tku-learning-teacher-meta-card">
                      <div className="tku-learning-teacher-meta-card__head">
                        <div className="tku-learning-teacher-meta-card__icon">
                          <Layers size={18} />
                        </div>
                        <h5 className="tku-learning-teacher-meta-card__title">
                          Cấu trúc học phần đã biên soạn
                        </h5>
                      </div>
                      <div className="tku-learning-teacher-stats">
                        <div className="tku-learning-teacher-stat">
                          <strong>{data.chapters.length}</strong>
                          <span>Chương học</span>
                        </div>
                        <div className="tku-learning-teacher-stat">
                          <strong>{data.totalLessons}</strong>
                          <span>Bài giảng</span>
                        </div>
                        <div className="tku-learning-teacher-stat">
                          <strong>{assessments.length}</strong>
                          <span>Bài kiểm tra</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 4: THẢO LUẬN */}
              {activeTab === 'discussion' && activeLesson && (
                <div className="tku-learning-discussion-pane">
                  <LessonDiscussionPane
                    key={`discussion_${activeLesson.id}`}
                    courseId={course.id}
                    lessonId={activeLesson.id}
                    lessonTitle={activeLesson.title}
                    getCurrentVideoTime={getCurrentVideoTime}
                    hasVideo={Boolean(youtubeVideoId || (isDirectVideo && activeLesson?.videoUrl))}
                    onSeekToTimestamp={handleSeekToTimestamp}
                    isCourseTeacher={user?.role === 'TEACHER' && course.teacher.id === user?.id}
                    targetCommentId={searchParams.get('commentId')}
                  />
                </div>
              )}

              {/* TAB 5: TRỢ LÝ GIA SƯ AI */}
              {activeTab === 'ai' && activeLesson && (
                <div className="tku-learning-ai-tab-pane">
                  <LessonAiAssistantPane
                    key={`ai_${activeLesson.id}`}
                    courseId={course.id}
                    lessonId={activeLesson.id}
                    lessonTitle={activeLesson.title}
                    courseTitle={course.title}
                    courseGrade={course.grade}
                  />
                </div>
              )}
            </div>
          </section>
        </main>

        {/* RIGHT COLUMN: CURRICULUM SIDEBAR (DANH SÁCH BÀI GIẢNG) */}
        <aside
          className={`tku-learning-sidebar ${!isSidebarOpen ? 'is-collapsed is-hidden' : ''}`}
          aria-label="Danh sách bài học trong khóa"
        >
          {/* HEADER SIDEBAR: TIẾN ĐỘ VÀ NÚT ẨN BÀI HỌC */}
          <div className="tku-learning-sidebar__header">
            <div className="tku-learning-sidebar__header-top">
              <span className="tku-learning-sidebar__title">Nội dung khóa học</span>
              <button
                type="button"
                className="tku-learning-sidebar-collapse-btn"
                onClick={() => setIsSidebarOpen(false)}
                title="Thu gọn danh sách bài học"
              >
                <span>Ẩn bài học</span>
              </button>
            </div>

            {/* PROGRESS INTEGRATED INSIDE SIDEBAR */}
            <div className="tku-learning-sidebar__progress-box">
              <div className="tku-learning-sidebar__progress-meta">
                <span className="tku-learning-sidebar__progress-label">Tiến độ của bạn</span>
                <span className="tku-learning-sidebar__progress-val">
                  {completedLessons}/{totalLessons} ({progressPercent}%)
                </span>
              </div>
              <div className="tku-learning-sidebar__progress-track">
                <div
                  className="tku-learning-sidebar__progress-fill"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>

              <div className="tku-learning-sidebar__filter-tabs" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={sidebarFilter === 'all'}
                  className={`tku-learning-sidebar-filter-btn ${
                    sidebarFilter === 'all' ? 'is-active' : ''
                  }`}
                  onClick={() => setSidebarFilter('all')}
                >
                  Tất cả ({totalLessons})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={sidebarFilter === 'bookmarked'}
                  className={`tku-learning-sidebar-filter-btn ${
                    sidebarFilter === 'bookmarked' ? 'is-active' : ''
                  }`}
                  onClick={() => setSidebarFilter('bookmarked')}
                >
                  <Bookmark size={11} />
                  <span>Đã lưu ({bookmarkedLessonsCount})</span>
                </button>
              </div>
            </div>
          </div>

          {/* CURRICULUM ACCORDION LIST */}
          <div className="tku-learning-sidebar__list">
            {chapters.map((chapter, chIdx) => {
              const isOpen = openChapters[chapter.id] ?? true;
              const chapterCompletedCount = chapter.lessons.filter((l) => l.isCompleted).length;
              const indexedChapterLessons = chapter.lessons
                .map((lesson, originalIdx) => ({ lesson, originalIdx }))
                .filter(
                  ({ lesson }) =>
                    sidebarFilter === 'all' || Boolean(lesson.isBookmarked),
                );

              if (sidebarFilter === 'bookmarked' && indexedChapterLessons.length === 0) {
                return null;
              }

              return (
                <div key={chapter.id} className="tku-learning-chapter-group">
                  <button
                    type="button"
                    className="tku-learning-chapter-head"
                    onClick={() => toggleChapter(chapter.id)}
                    aria-expanded={isOpen}
                  >
                    <div className="tku-learning-chapter-head__left">
                      <span className="tku-learning-chapter-num">Chương {chIdx + 1}</span>
                      <span className="tku-learning-chapter-name" title={chapter.title}>
                        {chapter.title}
                      </span>
                    </div>
                    <div className="tku-learning-chapter-head__right">
                      <span className="tku-learning-chapter-progress">
                        {chapterCompletedCount}/{chapter.lessons.length} bài đã học
                      </span>
                      <ChevronDown
                        size={16}
                        className={`tku-learning-chapter-chevron ${isOpen ? 'is-open' : ''}`}
                      />
                    </div>
                  </button>

                  {isOpen && (
                    <div className="tku-learning-lesson-list">
                      {indexedChapterLessons.length > 0 ? (
                        indexedChapterLessons.map(({ lesson, originalIdx }) => {
                          const isActive = activeLesson?.id === lesson.id;
                          const lessonQuizzes = assessmentsByLessonId.get(lesson.id) || [];

                          return (
                            <div key={lesson.id} className="tku-learning-lesson-group-item">
                              <button
                                type="button"
                                className={`tku-learning-lesson-item ${isActive ? 'is-active' : ''} ${
                                  lesson.isCompleted ? 'is-completed' : ''
                                }`}
                                onClick={() => handleSelectLesson(lesson.id)}
                              >
                                <div
                                  className={`tku-learning-lesson-status-icon ${
                                    lesson.isCompleted
                                      ? 'tku-learning-lesson-status-icon--completed'
                                      : isActive
                                      ? 'tku-learning-lesson-status-icon--active'
                                      : 'tku-learning-lesson-status-icon--pending'
                                  }`}
                                >
                                  {lesson.isCompleted ? (
                                    <CheckCircle2 size={16} />
                                  ) : isActive ? (
                                    <PlayCircle size={16} />
                                  ) : (
                                    <Circle size={14} />
                                  )}
                                </div>

                                <div className="tku-learning-lesson-info">
                                  <span className="tku-learning-lesson-name" title={lesson.title}>
                                    {formatLessonTitle(lesson.title, originalIdx)}
                                  </span>
                                  <div className="tku-learning-lesson-meta">
                                    <span className="tku-learning-lesson-tag">
                                      {lesson.hasVideo || lesson.videoUrl ? (
                                        <>
                                          <PlayCircle size={11} style={{ display: 'inline', marginRight: 3 }} />
                                          <span>Video</span>
                                        </>
                                      ) : (
                                        <>
                                          <FileText size={11} style={{ display: 'inline', marginRight: 3 }} />
                                          <span>Lý thuyết</span>
                                        </>
                                      )}
                                    </span>
                                    {lessonQuizzes.length > 0 && (
                                      <span className="tku-learning-lesson-quiz-count-tag" title="Bài tập củng cố kèm theo bài học">
                                        <FileCheck size={10} style={{ display: 'inline', marginRight: 2 }} />
                                        <span>{lessonQuizzes.length} bài tập</span>
                                      </span>
                                    )}
                                    {lesson.isBookmarked && (
                                      <span
                                        className="tku-learning-lesson-bookmark-tag"
                                        title="Bài học đã lưu yêu thích"
                                      >
                                        <Bookmark size={10} fill="currentColor" />
                                      </span>
                                    )}
                                    {lesson.isCompleted && (
                                      <span style={{ color: '#10b981', fontWeight: 500 }}>· Hoàn thành</span>
                                    )}
                                  </div>
                                </div>
                              </button>

                              {/* BÀI TẬP KÈM THEO Ở DƯỚI BÀI HỌC TRONG NỘI DUNG KHÓA HỌC */}
                              {lessonQuizzes.length > 0 && (
                                <div className="tku-learning-lesson-sub-exercises">
                                  {lessonQuizzes.map((quiz) => renderSidebarAssessmentCard(quiz))}
                                </div>
                              )}
                            </div>
                          );
                        })
                      ) : (
                        <div className="tku-learning-chapter-empty">
                          Chương này chưa có bài giảng.
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            {courseWideAssessments.length > 0 && (
              <div className="tku-learning-course-exams-box">
                <div className="tku-learning-course-exams-header">
                  <FileCheck size={15} />
                  <span>Bài kiểm tra &amp; Đề thi toàn khóa ({courseWideAssessments.length})</span>
                </div>
                <div className="tku-learning-course-exams-list">
                  {courseWideAssessments.map((exam) => renderSidebarAssessmentCard(exam))}
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>

    {/* 4. MODAL CẢNH BÁO KHÔNG ĐƯỢC TUA VIDEO */}
    {showSeekWarning && (
      <div
        className="tku-learning-seek-modal-backdrop"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="tku-seek-warn-title"
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            handleDismissSeekWarning();
          }
        }}
      >
        <div className="tku-learning-seek-modal">
          <div className="tku-learning-seek-modal__glow" />

          <div className="tku-learning-seek-modal__icon-wrap">
            <div className="tku-learning-seek-modal__icon-halo" />
            <AlertTriangle className="tku-learning-seek-modal__icon" size={32} />
          </div>

          <div className="tku-learning-seek-modal__tag">Quy định học tập TKU</div>

          <h3 id="tku-seek-warn-title" className="tku-learning-seek-modal__title">
            Không được phép tua nhanh video!
          </h3>

          <p className="tku-learning-seek-modal__desc">
            Để đảm bảo chất lượng tiếp thu kiến thức học thuật và được tự động ghi nhận
            hoàn thành bài học, bạn cần theo dõi bài giảng tuần tự. Hệ thống không cho
            phép tua nhanh vượt quá {MAX_ALLOWED_SEEK_FORWARD_MINUTES} phút so với nội dung bạn đang học.
          </p>

          <div className="tku-learning-seek-modal__badge">
            <span>⏱ Video đã được đưa về mốc thời gian đã xem: {formatVideoTime(seekWarningWatchedSec)}</span>
          </div>

          <button
            type="button"
            className="tku-learning-seek-modal__btn"
            onClick={handleDismissSeekWarning}
          >
            <Play size={16} />
            <span>Tôi đã hiểu, tiếp tục học</span>
          </button>
        </div>
      </div>
    )}

    {/* MODAL TỔNG KẾT & CHỨNG NHẬN HOÀN THÀNH KHÓA HỌC */}
    {showCertificateModal && (
      <div
        className="tku-learning-seek-modal-backdrop"
        onClick={() => setShowCertificateModal(false)}
      >
        <div
          className="tku-certificate-modal"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="tku-certificate-modal__head">
            <div className="tku-certificate-modal__title-row">
              <span className="tku-certificate-modal__title-icon">
                <Award size={18} />
              </span>
              <h3>Tổng kết & Chứng nhận hoàn thành khóa học</h3>
            </div>
            <button
              type="button"
              className="tku-certificate-modal__close-btn"
              onClick={() => setShowCertificateModal(false)}
              aria-label="Đóng cửa sổ chứng nhận"
            >
              <X size={18} />
            </button>
          </div>

          <div className="tku-certificate-modal__body">
            {isLoadingCertificate ? (
              <div className="tku-certificate-loading">
                <Loader2 size={28} className="tku-learning-spinner" />
                <span>Đang kiểm tra điều kiện tốt nghiệp khóa học...</span>
              </div>
            ) : certificateData ? (
              certificateData.isEligible && certificateData.certificate ? (
                  <div className="tku-certificate-sheet">
                    <div className="tku-certificate-sheet__inner">
                      <span
                        className="tku-certificate-corner tku-certificate-corner--tl"
                        aria-hidden="true"
                      />
                      <span
                        className="tku-certificate-corner tku-certificate-corner--tr"
                        aria-hidden="true"
                      />
                      <span
                        className="tku-certificate-corner tku-certificate-corner--bl"
                        aria-hidden="true"
                      />
                      <span
                        className="tku-certificate-corner tku-certificate-corner--br"
                        aria-hidden="true"
                      />
                      <div className="tku-certificate-sheet__ribbon" aria-hidden="true" />
                      <div className="tku-certificate-watermark" aria-hidden="true">
                        <span>TKU</span>
                      </div>

                      <div className="tku-certificate-sheet__top">
                        <div className="tku-certificate-sheet__org">
                          <img
                            src="/assets/logo.png"
                            alt="TKU Academy"
                            className="tku-certificate-sheet__logo"
                          />
                          <div className="tku-certificate-sheet__org-text">
                            <span className="tku-certificate-sheet__org-name">
                              TKU ACADEMY
                            </span>
                            <span className="tku-certificate-sheet__org-sub">
                              NỀN TẢNG HỌC TẬP TRỰC TUYẾN
                            </span>
                          </div>
                        </div>

                        <div className="tku-certificate-sheet__verified-pill">
                          <Award size={14} />
                          <span>CHỨNG NHẬN CHÍNH THỨC</span>
                        </div>
                      </div>

                      <div className="tku-certificate-sheet__hero">
                        <h4 className="tku-certificate-sheet__heading">
                          CHỨNG NHẬN HOÀN THÀNH KHÓA HỌC
                        </h4>
                        <div className="tku-certificate-sheet__en">
                          <span>CERTIFICATE OF COMPLETION</span>
                        </div>
                      </div>

                      <div className="tku-certificate-sheet__recipient-block">
                        <p className="tku-certificate-sheet__intro">
                          Trân trọng chứng nhận học viên
                        </p>
                        <div className="tku-certificate-sheet__student">
                          {certificateData.certificate.studentName}
                        </div>
                        <div className="tku-certificate-sheet__divider" aria-hidden="true" />
                        <p className="tku-certificate-sheet__intro">
                          Đã hoàn thành đầy đủ nội dung giảng dạy và đạt chuẩn đánh giá khóa học
                        </p>
                        <div className="tku-certificate-sheet__course-banner">
                          <span className="tku-certificate-sheet__course-label">
                            KHÓA HỌC ĐÃ HOÀN THÀNH
                          </span>
                          <div className="tku-certificate-sheet__course-title">
                            <GraduationCap size={18} />
                            <span>{certificateData.certificate.courseTitle}</span>
                          </div>
                        </div>
                      </div>

                      <div className="tku-certificate-sheet__stats">
                        <div className="tku-certificate-stat-box">
                          <span className="tku-certificate-stat-box__label">
                            <BookOpen size={13} />
                            <span>Tiến độ giáo trình</span>
                          </span>
                          <strong>
                            {certificateData.certificate.completedLessons}/
                            {certificateData.certificate.totalLessons} bài (100%)
                          </strong>
                        </div>
                        <div className="tku-certificate-stat-box">
                          <span className="tku-certificate-stat-box__label">
                            <Award size={13} />
                            <span>Điểm tổng kết</span>
                          </span>
                          <strong>
                            {certificateData.certificate.averageScore !== null
                              ? `${certificateData.certificate.averageScore} / 10`
                              : 'Đạt chuẩn'}
                          </strong>
                        </div>
                        <div className="tku-certificate-stat-box">
                          <span className="tku-certificate-stat-box__label">
                            <Calendar size={13} />
                            <span>Ngày cấp</span>
                          </span>
                          <strong>
                            {formatDateParts(certificateData.certificate.issuedAt).date}
                          </strong>
                        </div>
                      </div>

                      <div className="tku-certificate-sheet__footer">
                        <div className="tku-certificate-sign-col">
                          <span className="tku-certificate-sign-name">
                            {certificateData.certificate.teacherName}
                          </span>
                          <div className="tku-certificate-sign-line" />
                          <span className="tku-certificate-sign-role">
                            Giảng viên phụ trách • TKU Academy
                          </span>
                        </div>

                        <div className="tku-certificate-seal" aria-hidden="true">
                          <div className="tku-certificate-seal__ribbons" />
                          <div className="tku-certificate-seal__ring">
                            <ShieldCheck size={17} />
                            <span className="tku-certificate-seal__brand">TKU</span>
                            <span className="tku-certificate-seal__sub">CERTIFIED</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="tku-certificate-locked-note">
                    <AlertCircle size={18} />
                    <span>
                      Hãy hoàn tất 100% bài giảng và đạt chuẩn đánh giá để hệ thống tự động cấp chứng nhận chính thức mang tên bạn!
                    </span>
                  </div>
                )
            ) : null}
          </div>

          <div className="tku-certificate-modal__foot">
            <button
              type="button"
              className="tku-learning-btn tku-learning-btn--secondary"
              onClick={() => setShowCertificateModal(false)}
            >
              Đóng
            </button>
            {certificateData?.isEligible && certificateData.certificate && (
              <button
                type="button"
                className="tku-learning-btn tku-learning-btn--primary"
                disabled={isExportingCertificatePdf}
                onClick={async () => {
                  if (!certificateData.certificate || isExportingCertificatePdf) return;
                  setIsExportingCertificatePdf(true);
                  try {
                    await downloadCourseCertificatePdf(certificateData.certificate);
                    toast.success('Đã xuất và tải xuống tệp PDF chứng nhận!');
                  } catch (err: unknown) {
                    toast.error(
                      err instanceof Error ? err.message : 'Không thể xuất tệp PDF chứng nhận.',
                    );
                  } finally {
                    setIsExportingCertificatePdf(false);
                  }
                }}
              >
                {isExportingCertificatePdf ? (
                  <Loader2 size={15} className="tku-learning-spinner" />
                ) : (
                  <FileDown size={15} />
                )}
                <span>{isExportingCertificatePdf ? 'Đang xuất PDF...' : 'Xuất PDF'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    )}

    <ChemistryReferenceModal
      isOpen={showChemistryRef}
      onClose={() => setShowChemistryRef(false)}
    />

    <LessonResourcePreviewModal
      key={previewAttachment?.id || 'closed'}
      attachment={previewAttachment}
      courseId={course.id}
      courseTitle={course.title}
      chapterTitle={activeChapter?.title}
      lesson={activeLesson}
      isDownloading={Boolean(previewAttachment && downloadingAttachmentId === previewAttachment.id)}
      onDownload={(att) => void handleDownloadAttachment(att)}
      onClose={() => setPreviewAttachment(null)}
    />

    {/* GLOBAL FOOTER */}
    <Footer />
  </div>
  );
};

export default CourseLearningRoomPage;
