import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Layers,
  Lightbulb,
  Loader2,
  RotateCcw,
  RotateCw,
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

  const masteryPercent = useMemo(
    () => (cards.length > 0 ? Math.round((masteredCount / cards.length) * 100) : 0),
    [masteredCount, cards.length],
  );

  const safeIdx =
    visibleCards.length > 0 ? Math.min(currentIdx, visibleCards.length - 1) : 0;
  const activeCard = visibleCards[safeIdx] || null;

  const goToRelativeCard = useCallback(
    (delta: number) => {
      if (visibleCards.length <= 1) return;
      setIsFlipped(false);
      setCurrentIdx((prev) => (prev + delta + visibleCards.length) % visibleCards.length);
    },
    [visibleCards.length],
  );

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
      <div className="tku-fc-state-card">
        <Loader2 size={26} className="tku-learning-spinner" />
        <p className="tku-fc-state-card__desc">Đang tải bộ thẻ ghi nhớ nhanh...</p>
      </div>
    );
  }

  if (cards.length === 0) {
    return (
      <div className="tku-learning-placeholder-card">
        <Layers size={28} className="tku-learning-placeholder-card__icon" />
        <h4 className="tku-learning-placeholder-card__title">
          Chưa có thẻ ghi nhớ nhanh (Flashcards)
        </h4>
        <p className="tku-learning-placeholder-card__desc">
          Khi giảng viên gắn thẻ công thức, màu kết tủa hoặc phản ứng đặc trưng cho bài học, bộ thẻ sẽ hiển thị tại đây để bạn lật ôn nhanh 3–5 phút mỗi ngày.
        </p>
      </div>
    );
  }

  const unmasteredCount = cards.length - masteredCount;

  return (
    <div className="tku-fc-wrap">
      {/* Header đồng bộ phong cách thẻ trắng TKU Learning */}
      <div className="tku-fc-header-card">
        <div className="tku-fc-header-card__left">
          <div className="tku-fc-header-card__icon-box">
            <Layers size={20} />
          </div>
          <div className="tku-fc-header-card__meta">
            <div className="tku-fc-header-card__title-row">
              <h3 className="tku-fc-header-card__title">
                Thẻ ghi nhớ nhanh (Flashcards)
              </h3>
              <span
                className={`tku-fc-progress-pill ${
                  masteryPercent === 100 ? 'is-complete' : ''
                }`}
              >
                <CheckCircle2 size={13} />
                <span>
                  Đã thuộc {masteredCount}/{cards.length} thẻ
                </span>
              </span>
            </div>
            <p className="tku-fc-header-card__subtitle">
              Ôn tập nhanh công thức, hiện tượng và bẫy trọng tâm của bài giảng trong 3–5 phút.
            </p>
            <div className="tku-fc-progress-track" aria-hidden="true">
              <div
                className="tku-fc-progress-fill"
                style={{ width: `${masteryPercent}%` }}
              />
            </div>
          </div>
        </div>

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
            <span>Chỉ ôn chưa thuộc ({unmasteredCount})</span>
          </button>
          <button
            type="button"
            className="tku-fc-chip-btn"
            onClick={handleShuffle}
            disabled={visibleCards.length <= 1}
          >
            <Shuffle size={13} />
            <span>Xáo trộn</span>
          </button>
        </div>
      </div>

      {!activeCard ? (
        <div className="tku-fc-complete-card">
          <div className="tku-fc-complete-card__icon">
            <CheckCircle2 size={28} />
          </div>
          <h4 className="tku-fc-complete-card__title">
            Tuyệt vời! Bạn đã ghi nhớ toàn bộ {cards.length} thẻ trong bài học này
          </h4>
          <p className="tku-fc-complete-card__desc">
            Hãy chuyển sang bài học tiếp theo hoặc bấm xem lại toàn bộ thẻ để củng cố trí nhớ dài hạn.
          </p>
          <button
            type="button"
            className="tku-fc-chip-btn is-active"
            onClick={() => {
              setOnlyUnmastered(false);
              setCurrentIdx(0);
              setIsFlipped(false);
            }}
          >
            <RotateCcw size={13} />
            <span>Xem lại tất cả {cards.length} thẻ</span>
          </button>
        </div>
      ) : (
        <div className="tku-fc-deck-container">
          <div className="tku-fc-stage">
            <div className="tku-fc-stack-shadow" aria-hidden="true" />
            <div
              className={`tku-fc-card ${isFlipped ? 'is-flipped' : ''}`}
              role="button"
              tabIndex={0}
              aria-label={`Thẻ ${safeIdx + 1}/${visibleCards.length}: ${
                isFlipped ? 'Mặt sau - Đáp án' : 'Mặt trước - Câu hỏi'
              }. Nhấn Space hoặc Enter để lật thẻ.`}
              onClick={() => setIsFlipped((f) => !f)}
              onKeyDown={(e) => {
                if (e.key === ' ' || e.key === 'Enter') {
                  e.preventDefault();
                  setIsFlipped((f) => !f);
                } else if (e.key === 'ArrowLeft') {
                  e.preventDefault();
                  goToRelativeCard(-1);
                } else if (e.key === 'ArrowRight') {
                  e.preventDefault();
                  goToRelativeCard(1);
                }
              }}
            >
              <div className="tku-fc-face tku-fc-face--front">
                <div className="tku-fc-face-header">
                  <span className="tku-fc-face-kicker">
                    Mặt trước • Thẻ {safeIdx + 1}/{visibleCards.length}
                  </span>
                  <span
                    className={`tku-fc-status-tag ${
                      activeCard.isMastered ? 'is-mastered' : 'is-learning'
                    }`}
                  >
                    {activeCard.isMastered ? 'Đã thuộc' : 'Đang ôn'}
                  </span>
                </div>

                <div className="tku-fc-face-body">
                  <MathText content={activeCard.frontText} />
                </div>

                <div className="tku-fc-face-footer">
                  {activeCard.hint && (
                    <div className="tku-fc-hint-pill">
                      <Lightbulb size={13} />
                      <span>Gợi ý: {activeCard.hint}</span>
                    </div>
                  )}
                  <div className="tku-fc-flip-cue">
                    <RotateCw size={12} />
                    <span>Nhấp vào thẻ (hoặc Space) để lật xem đáp án</span>
                  </div>
                </div>
              </div>

              <div className="tku-fc-face tku-fc-face--back">
                <div className="tku-fc-face-header">
                  <span className="tku-fc-face-kicker">
                    Đáp án & Kiến thức cần nhớ • Thẻ {safeIdx + 1}/{visibleCards.length}
                  </span>
                  <span className="tku-fc-review-count">
                    Đã ôn: {activeCard.reviewCount} lượt
                  </span>
                </div>

                <div className="tku-fc-face-body">
                  <MathText content={activeCard.backText} />
                </div>

                <div className="tku-fc-face-footer">
                  <div className="tku-fc-flip-cue">
                    <RotateCw size={12} />
                    <span>Nhấp lại vào thẻ để quay về mặt trước</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {visibleCards.length > 1 && (
            <div className="tku-fc-dots" role="tablist" aria-label="Chọn thẻ ôn tập">
              {visibleCards.map((card, idx) => (
                <button
                  key={card.id}
                  type="button"
                  role="tab"
                  aria-selected={idx === safeIdx}
                  aria-label={`Chuyển đến thẻ ${idx + 1}`}
                  className={`tku-fc-dot ${idx === safeIdx ? 'is-current' : ''} ${
                    card.isMastered ? 'is-mastered' : ''
                  }`}
                  onClick={() => {
                    setIsFlipped(false);
                    setCurrentIdx(idx);
                  }}
                />
              ))}
            </div>
          )}

          <div className="tku-fc-actions-bar">
            <div className="tku-fc-nav-group">
              <button
                type="button"
                className="tku-fc-nav-btn"
                disabled={visibleCards.length <= 1}
                onClick={() => goToRelativeCard(-1)}
              >
                <ChevronLeft size={15} />
                <span>Thẻ trước</span>
              </button>
              <span className="tku-fc-index-indicator">
                {safeIdx + 1} / {visibleCards.length}
              </span>
              <button
                type="button"
                className="tku-fc-nav-btn"
                disabled={visibleCards.length <= 1}
                onClick={() => goToRelativeCard(1)}
              >
                <span>Thẻ sau</span>
                <ChevronRight size={15} />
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
                {updatingId === activeCard.id ? (
                  <Loader2 size={14} className="tku-learning-spinner" />
                ) : (
                  <CheckCircle2 size={14} />
                )}
                <span>Đã nhớ</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default LessonFlashcardsPane;
