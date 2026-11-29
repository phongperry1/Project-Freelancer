import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Layers,
  Loader2,
  RotateCcw,
  Shuffle,
  Sparkles,
} from 'lucide-react';
import {
  courseService,
  type StudentFlashcardItem,
} from '../../../services/course.service';
import { MathText } from '../../../components/common/MathText';
import { toast } from '../../../context/useToast';
import './lessonFlashcards.css';

interface LessonFlashcardsPaneProps {
  courseId: string;
  lessonId: string;
}

export const LessonFlashcardsPane: React.FC<LessonFlashcardsPaneProps> = ({
  courseId,
  lessonId,
}) => {
  const [cards, setCards] = useState<StudentFlashcardItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [onlyUnmastered, setOnlyUnmastered] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    courseService
      .getStudentLessonFlashcards(courseId, lessonId)
      .then((res) => {
        if (!mounted) return;
        setCards(res.flashcards || []);
        setCurrentIdx(0);
        setIsFlipped(false);
      })
      .catch(() => {
        if (!mounted) return;
        setCards([]);
      })
      .finally(() => {
        if (mounted) setIsLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [courseId, lessonId]);

  const visibleCards = useMemo(() => {
    if (!onlyUnmastered) return cards;
    return cards.filter((c) => !c.isMastered);
  }, [cards, onlyUnmastered]);

  const masteredCount = useMemo(
    () => cards.filter((c) => c.isMastered).length,
    [cards],
  );

  const safeIdx =
    visibleCards.length > 0 ? Math.min(currentIdx, visibleCards.length - 1) : 0;
  const activeCard = visibleCards[safeIdx] || null;

  const handleShuffle = useCallback(() => {
    setCards((prev) => {
      const copy = [...prev];
      for (let i = copy.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    });
    setCurrentIdx(0);
    setIsFlipped(false);
  }, []);

  const handleMarkProgress = useCallback(
    async (card: StudentFlashcardItem, isMastered: boolean) => {
      if (updatingId) return;
      setUpdatingId(card.id);
      try {
        await courseService.updateStudentFlashcardProgress(
          courseId,
          lessonId,
          card.id,
          isMastered,
        );
        setCards((prev) =>
          prev.map((c) =>
            c.id === card.id
              ? { ...c, isMastered, reviewCount: c.reviewCount + 1 }
              : c,
          ),
        );
        setIsFlipped(false);
        if (visibleCards.length > 1) {
          setCurrentIdx((prev) => (prev + 1) % visibleCards.length);
        }
      } catch (err: unknown) {
        toast.error(
          err instanceof Error ? err.message : 'Không thể lưu tiến độ thẻ.',
        );
      } finally {
        setUpdatingId(null);
      }
    },
    [courseId, lessonId, updatingId, visibleCards.length],
  );

  if (isLoading) {
    return (
      <div style={{ padding: '28px', textAlign: 'center', color: '#64748b' }}>
        <Loader2 size={24} className="tku-learning-spinner" />
        <p style={{ margin: '8px 0 0', fontSize: 13.5 }}>Đang tải bộ thẻ ghi nhớ...</p>
      </div>
    );
  }

  if (cards.length === 0) {
    return (
      <div
        style={{
          padding: '28px 20px',
          textAlign: 'center',
          borderRadius: 14,
          background: '#f8fafc',
          border: '1px dashed #cbd5e1',
          color: '#64748b',
        }}
      >
        <Layers size={28} style={{ marginBottom: 8, color: '#94a3b8' }} />
        <div style={{ fontWeight: 700, fontSize: 14.5, color: '#334155' }}>
          Bài học này chưa có thẻ ghi nhớ nhanh (Flashcards)
        </div>
        <p style={{ margin: '6px 0 0', fontSize: 13 }}>
          Khi giảng viên gắn thẻ tính chất, màu kết tủa hoặc phản ứng đặc trưng cho bài học, bộ thẻ sẽ hiển thị tại đây để bạn lật ôn nhanh 3–5 phút mỗi ngày.
        </p>
      </div>
    );
  }

  return (
    <div className="tku-fc-wrap">
      <div className="tku-fc-top">
        <span className="tku-fc-progress-pill">
          <CheckCircle2 size={14} />
          <span>
            Đã thuộc {masteredCount}/{cards.length} thẻ
          </span>
        </span>

        <div className="tku-fc-controls-row">
          <button
            type="button"
            className={`tku-fc-chip-btn ${onlyUnmastered ? 'is-active' : ''}`}
            onClick={() => {
              setOnlyUnmastered((v) => !v);
              setCurrentIdx(0);
              setIsFlipped(false);
            }}
          >
            <Sparkles size={13} />
            <span>Chỉ ôn thẻ chưa thuộc ({cards.length - masteredCount})</span>
          </button>
          <button
            type="button"
            className="tku-fc-chip-btn"
            onClick={handleShuffle}
          >
            <Shuffle size={13} />
            <span>Xáo trộn</span>
          </button>
        </div>
      </div>

      {!activeCard ? (
        <div
          style={{
            padding: '32px 20px',
            textAlign: 'center',
            borderRadius: 14,
            background: '#ecfdf5',
            border: '1px solid #a7f3d0',
            color: '#065f46',
          }}
        >
          <CheckCircle2 size={32} style={{ marginBottom: 8 }} />
          <div style={{ fontWeight: 800, fontSize: 15 }}>
            Tuyệt vời! Bạn đã đánh dấu nhớ hết toàn bộ thẻ trong bài học này!
          </div>
          <button
            type="button"
            className="tku-fc-chip-btn"
            style={{ marginTop: 12 }}
            onClick={() => setOnlyUnmastered(false)}
          >
            Xem lại tất cả {cards.length} thẻ
          </button>
        </div>
      ) : (
        <>
          <div className="tku-fc-stage">
            <div
              className={`tku-fc-card ${isFlipped ? 'is-flipped' : ''}`}
              role="button"
              tabIndex={0}
              onClick={() => setIsFlipped((f) => !f)}
              onKeyDown={(e) => {
                if (e.key === ' ' || e.key === 'Enter') {
                  e.preventDefault();
                  setIsFlipped((f) => !f);
                }
              }}
            >
              <div className="tku-fc-face tku-fc-face--front">
                <div className="tku-fc-face-label">
                  <span>
                    Mặt trước • Thẻ {safeIdx + 1}/{visibleCards.length}
                  </span>
                  <span>{activeCard.isMastered ? 'Đã thuộc ✓' : 'Đang ôn'}</span>
                </div>
                <div className="tku-fc-face-body">
                  <MathText content={activeCard.frontText} />
                </div>
                <div className="tku-fc-hint">
                  {activeCard.hint
                    ? `Gợi ý: ${activeCard.hint} • Nhấp vào thẻ để lật đáp án`
                    : 'Nhấp vào thẻ để lật xem đáp án / phản ứng'}
                </div>
              </div>

              <div className="tku-fc-face tku-fc-face--back">
                <div className="tku-fc-face-label">
                  <span>
                    Đáp án / Kiến thức cần nhớ • Thẻ {safeIdx + 1}/{visibleCards.length}
                  </span>
                  <span>Lần ôn: {activeCard.reviewCount}</span>
                </div>
                <div className="tku-fc-face-body">
                  <MathText content={activeCard.backText} />
                </div>
                <div className="tku-fc-hint">Nhấp lại vào thẻ để quay về mặt trước</div>
              </div>
            </div>
          </div>

          <div className="tku-fc-actions-bar">
            <div className="tku-fc-controls-row">
              <button
                type="button"
                className="tku-fc-chip-btn"
                disabled={visibleCards.length <= 1}
                onClick={() => {
                  setIsFlipped(false);
                  setCurrentIdx(
                    (prev) => (prev - 1 + visibleCards.length) % visibleCards.length,
                  );
                }}
              >
                <ChevronLeft size={14} />
                <span>Thẻ trước</span>
              </button>
              <button
                type="button"
                className="tku-fc-chip-btn"
                disabled={visibleCards.length <= 1}
                onClick={() => {
                  setIsFlipped(false);
                  setCurrentIdx((prev) => (prev + 1) % visibleCards.length);
                }}
              >
                <span>Thẻ sau</span>
                <ChevronRight size={14} />
              </button>
            </div>

            <div className="tku-fc-mastery-btns">
              <button
                type="button"
                className="tku-fc-btn-review"
                disabled={updatingId === activeCard.id}
                onClick={() => void handleMarkProgress(activeCard, false)}
              >
                <RotateCcw size={14} />
                <span>Cần ôn lại</span>
              </button>
              <button
                type="button"
                className="tku-fc-btn-master"
                disabled={updatingId === activeCard.id}
                onClick={() => void handleMarkProgress(activeCard, true)}
              >
                <CheckCircle2 size={14} />
                <span>Đã nhớ</span>
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default LessonFlashcardsPane;
