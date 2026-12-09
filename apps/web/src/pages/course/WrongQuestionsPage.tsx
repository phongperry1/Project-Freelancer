import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SafeExternalLink } from '../../components/common/SafeExternalLink';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  Brain,
  CheckCircle2,
  ExternalLink,
  Lightbulb,
  Loader2,
  Play,
  RotateCcw,
  Search,
  Shuffle,
  Sparkles,
  Video,
  X,
  XCircle,
} from 'lucide-react';
import {
  courseService,
  type StudentWeaknessAnalysisResponse,
  type WrongQuestionBankItem,
  type WrongQuestionsResponse,
} from '../../services/course.service';
import { CustomSelect, type CustomSelectOption } from '../../components/common/CustomSelect';
import { MathText } from '../../components/common/MathText';
import { toast } from '../../context/useToast';
import './courseExamRoom.css';
import './wrongQuestionsPage.css';

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

function shuffleItems<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const renderSolutionExplainBox = (
  solutionText: string | null,
  solutionFileUrl: string | null,
  linkLabel: string,
) => {
  if (!solutionText && !solutionFileUrl) return null;
  return (
    <div className="tku-solution-explain-box" style={{ marginTop: 12 }}>
      <div className="tku-solution-explain-box__title">
        <Lightbulb size={15} />
        <span>Lời giải chi tiết</span>
      </div>
      {solutionText && (
        <div className="tku-solution-explain-box__content">
          <MathText content={solutionText} />
        </div>
      )}
      <SafeExternalLink
        url={solutionFileUrl}
        allowRelative
        className="tku-essay-upload-btn"
        style={{ marginTop: 8, width: 'fit-content' }}
      >
        <ExternalLink size={13} />
        <span>{linkLabel}</span>
      </SafeExternalLink>
    </div>
  );
};

export const WrongQuestionsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialCourseId = searchParams.get('courseId') || 'ALL';

  const [data, setData] = useState<WrongQuestionsResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [selectedCourseId, setSelectedCourseId] = useState<string>(initialCourseId);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [shuffleEnabled, setShuffleEnabled] = useState<boolean>(true);

  // Interactive Practice Mode states
  const [practiceQuestions, setPracticeQuestions] = useState<WrongQuestionBankItem[] | null>(null);
  const [practiceAnswers, setPracticeAnswers] = useState<Record<string, string[]>>({});
  const [practiceSubmitted, setPracticeSubmitted] = useState<boolean>(false);

  // AI Personal Weakness Analysis & Student Matrix Generator
  const initialCachedWeakness = useMemo(
    () => courseService.peekStudentWeaknessAnalysis(initialCourseId),
    [initialCourseId],
  );
  const [weaknessData, setWeaknessData] = useState<StudentWeaknessAnalysisResponse | null>(
    initialCachedWeakness,
  );
  const weaknessDataRef = useRef<StudentWeaknessAnalysisResponse | null>(initialCachedWeakness);
  const [weaknessError, setWeaknessError] = useState<string | null>(null);
  const [isLoadingWeakness, setIsLoadingWeakness] = useState<boolean>(
    !initialCachedWeakness,
  );

  useEffect(() => {
    weaknessDataRef.current = weaknessData;
  }, [weaknessData]);

  const loadWrongQuestions = useCallback((isCancelled?: () => boolean) => {
    return courseService
      .getWrongQuestions()
      .then((res) => {
        if (isCancelled?.()) return;
        setData(res);
        setErrorMessage(null);
      })
      .catch((err: unknown) => {
        if (isCancelled?.()) return;
        setErrorMessage(
          err instanceof Error ? err.message : 'Không thể tải kho câu hỏi làm sai.',
        );
      })
      .finally(() => {
        if (!isCancelled?.()) setIsLoading(false);
      });
  }, []);

  useEffect(() => {
    let isMounted = true;
    void loadWrongQuestions(() => !isMounted);
    return () => {
      isMounted = false;
    };
  }, [loadWrongQuestions]);

  const loadWeaknessAnalysis = useCallback(
    (
      targetCourseId: string,
      options?: { forceRefresh?: boolean; notifyOnError?: boolean; isCancelled?: () => boolean },
    ) => {
      courseService
        .getStudentWeaknessAnalysis(targetCourseId, {
          forceRefresh: options?.forceRefresh,
        })
        .then((res) => {
          if (options?.isCancelled?.()) return;
          setWeaknessData(res);
          setWeaknessError(null);
        })
        .catch((err: unknown) => {
          if (options?.isCancelled?.()) return;
          const msg =
            err instanceof Error && err.message.trim()
              ? err.message
              : 'Không thể phân tích điểm yếu cá nhân vào lúc này.';
          if (!weaknessDataRef.current) {
            setWeaknessError(msg);
          }
          if (options?.notifyOnError) {
            toast.error(msg);
          }
        })
        .finally(() => {
          if (!options?.isCancelled?.()) {
            setIsLoadingWeakness(false);
          }
        });
    },
    [],
  );

  useEffect(() => {
    let mounted = true;
    loadWeaknessAnalysis(selectedCourseId, { isCancelled: () => !mounted });
    return () => {
      mounted = false;
    };
  }, [selectedCourseId, loadWeaknessAnalysis]);

  const courseOptions = useMemo<CustomSelectOption[]>(() => {
    const base: CustomSelectOption[] = [
      { value: 'ALL', label: 'Tất cả khóa học' },
    ];
    if (!data?.courses) return base;
    return [
      ...base,
      ...data.courses.map((c) => ({ value: c.id, label: c.title })),
    ];
  }, [data]);

  const filteredItems = useMemo<WrongQuestionBankItem[]>(() => {
    if (!data?.items) return [];
    const q = searchTerm.trim().toLowerCase();
    return data.items.filter((item) => {
      if (selectedCourseId !== 'ALL' && item.courseId !== selectedCourseId) {
        return false;
      }
      if (q) {
        const matchQ = item.questionContent.toLowerCase().includes(q);
        const matchA = item.assessmentTitle.toLowerCase().includes(q);
        const matchC = item.courseTitle.toLowerCase().includes(q);
        if (!matchQ && !matchA && !matchC) return false;
      }
      return true;
    });
  }, [data, selectedCourseId, searchTerm]);

  const totalWrongAttempts = useMemo(() => {
    return filteredItems.reduce((sum, item) => sum + item.wrongCount, 0);
  }, [filteredItems]);

  const hasSubmittedInSelection = useMemo(() => {
    if (selectedCourseId === 'ALL') {
      return (
        (data?.totalSubmissions ?? 0) > 0 ||
        (weaknessData?.overallStats?.totalSubmissions ?? 0) > 0 ||
        (data?.items?.length ?? 0) > 0
      );
    }
    return (
      Boolean(data?.submittedCourseIds?.includes(selectedCourseId)) ||
      (weaknessData?.overallStats?.totalSubmissions ?? 0) > 0 ||
      (data?.items?.some((item) => item.courseId === selectedCourseId) ?? false)
    );
  }, [data, weaknessData, selectedCourseId]);

  const hasWrongInSelection = useMemo(() => {
    if (!data?.items) return false;
    if (selectedCourseId === 'ALL') return data.items.length > 0;
    return data.items.some((item) => item.courseId === selectedCourseId);
  }, [data, selectedCourseId]);

  const handleCourseChange = (val: string) => {
    setSelectedCourseId(val);
    const cached = courseService.peekStudentWeaknessAnalysis(val);
    setWeaknessData(cached);
    setIsLoadingWeakness(!cached);
    setWeaknessError(null);
    if (val === 'ALL') {
      searchParams.delete('courseId');
      setSearchParams(searchParams, { replace: true });
    } else {
      setSearchParams({ courseId: val }, { replace: true });
    }
  };

  const handleStartPractice = (limitCount?: number) => {
    if (filteredItems.length === 0) {
      toast.warning('Chưa có câu hỏi làm sai nào trong bộ lọc hiện tại.');
      return;
    }
    const baseList = shuffleEnabled ? shuffleItems(filteredItems) : [...filteredItems];
    const sliced = limitCount ? baseList.slice(0, limitCount) : baseList;
    const prepared = sliced.map((q) => ({
      ...q,
      options:
        shuffleEnabled && q.questionType !== 'TRUE_FALSE'
          ? shuffleItems(q.options)
          : q.options,
    }));

    setPracticeQuestions(prepared);
    setPracticeAnswers({});
    setPracticeSubmitted(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectPracticeOption = (
    question: WrongQuestionBankItem,
    optionId: string,
  ) => {
    if (practiceSubmitted) return;
    setPracticeAnswers((prev) => {
      if (question.questionType === 'MULTIPLE_CHOICE') {
        const current = prev[question.questionId] || [];
        const next = current.includes(optionId)
          ? current.filter((id) => id !== optionId)
          : [...current, optionId];
        return { ...prev, [question.questionId]: next };
      }
      return { ...prev, [question.questionId]: [optionId] };
    });
  };

  const practiceResultSummary = useMemo(() => {
    if (!practiceQuestions) return { correct: 0, total: 0 };
    let correct = 0;
    for (const q of practiceQuestions) {
      const selectedIds = practiceAnswers[q.questionId] || [];
      const correctIds = q.options.filter((opt) => opt.isCorrect).map((opt) => opt.id);
      const isRight =
        correctIds.length > 0 &&
        selectedIds.length === correctIds.length &&
        correctIds.every((id) => selectedIds.includes(id));
      if (isRight) correct++;
    }
    return { correct, total: practiceQuestions.length };
  }, [practiceQuestions, practiceAnswers]);

  const practiceAnsweredCount = useMemo(() => {
    if (!practiceQuestions) return 0;
    return practiceQuestions.filter(
      (q) => (practiceAnswers[q.questionId]?.length ?? 0) > 0,
    ).length;
  }, [practiceQuestions, practiceAnswers]);

  const handleSubmitPractice = () => {
    if (!practiceQuestions) return;
    setPracticeSubmitted(true);
    toast.success(
      `Bạn đã làm đúng ${practiceResultSummary.correct}/${practiceResultSummary.total} câu ôn tập!`,
    );
  };

  return (
    <div className="tku-wq-page">
      {/* Header Banner */}
      <section className="tku-wq-hero">
        <div className="tku-container tku-wq-hero__inner">
          <div>
            <div className="tku-wq-hero__badge">
              <RotateCcw size={13} />
              <span>Kho câu đã làm sai & Bộ đề ôn tập cá nhân hóa</span>
            </div>
            <h1 className="tku-wq-hero__title">Ôn tập các câu hỏi từng làm sai</h1>
            <p className="tku-wq-hero__desc">
              Hệ thống tự động tổng hợp các câu hỏi bạn trả lời chưa chính xác từ các bài kiểm tra trước,
              kèm xáo trộn câu hỏi & đáp án giúp bạn luyện lại đúng lỗ hổng kiến thức.
            </p>
          </div>

          <div className="tku-wq-hero__stats">
            <div className="tku-wq-stat-pill">
              <span>Tổng câu hay sai</span>
              <strong>{filteredItems.length}</strong>
            </div>
            <div className="tku-wq-stat-pill">
              <span>Lượt nhầm lẫn</span>
              <strong>{totalWrongAttempts}</strong>
            </div>
          </div>
        </div>
      </section>

      <div className="tku-container">
        {isLoading ? (
          <div style={{ textAlign: 'center', padding: '64px 20px', color: '#64748b' }}>
            <Loader2 size={32} className="tku-wq-spinner" style={{ margin: '0 auto 12px', display: 'block' }} />
            <span>Đang tổng hợp kho câu hỏi đã làm sai của bạn...</span>
          </div>
        ) : errorMessage ? (
          <div className="tku-wq-card" style={{ textAlign: 'center', padding: '40px 24px' }}>
            <AlertCircle size={36} style={{ color: '#ef4444', marginBottom: 10 }} />
            <h3 style={{ margin: '0 0 8px' }}>Không thể tải dữ liệu ôn tập</h3>
            <p style={{ color: '#64748b', marginBottom: 16 }}>{errorMessage}</p>
            <button
              type="button"
              className="tku-wq-start-btn"
              onClick={() => {
                setIsLoading(true);
                void loadWrongQuestions();
              }}
            >
              <RotateCcw size={15} />
              <span>Thử lại</span>
            </button>
          </div>
        ) : practiceQuestions ? (
          <div>
            {/* Practice Mode Bar */}
            <div className="tku-wq-practice-banner">
              <div>
                <h2 style={{ margin: '0 0 4px', fontSize: 18, color: '#0f172a' }}>
                  Chế độ luyện tập lại ({practiceQuestions.length} câu sai)
                </h2>
                <p style={{ margin: 0, fontSize: 13, color: '#64748b' }}>
                  {shuffleEnabled
                    ? 'Đang bật chế độ xáo trộn thứ tự câu hỏi và đáp án.'
                    : 'Đang hiển thị theo thứ tự mặc định.'}{' '}
                  • Đã chọn: <strong>{practiceAnsweredCount}/{practiceQuestions.length}</strong> câu
                </p>
              </div>

              <div className="tku-wq-practice-summary">
                {practiceSubmitted && (
                  <span className="tku-wq-practice-score-pill">
                    Kết quả: {practiceResultSummary.correct}/{practiceResultSummary.total} câu đúng
                  </span>
                )}
                {!practiceSubmitted ? (
                  <button
                    type="button"
                    className="tku-wq-start-btn"
                    onClick={handleSubmitPractice}
                  >
                    <CheckCircle2 size={15} />
                    <span>Kiểm tra đáp án</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    className="tku-wq-start-btn"
                    onClick={() => handleStartPractice(practiceQuestions.length)}
                  >
                    <Shuffle size={15} />
                    <span>Xáo trộn & làm lại</span>
                  </button>
                )}
                <button
                  type="button"
                  className="tku-exam-back-btn"
                  onClick={() => setPracticeQuestions(null)}
                >
                  <ArrowLeft size={15} />
                  <span>Quay lại kho câu sai</span>
                </button>
              </div>
            </div>

            <div className="tku-wq-list">
              {practiceQuestions.map((q, idx) => {
                const selectedIds = practiceAnswers[q.questionId] || [];
                const correctIds = q.options.filter((opt) => opt.isCorrect).map((opt) => opt.id);
                const isRight =
                  correctIds.length > 0 &&
                  selectedIds.length === correctIds.length &&
                  correctIds.every((id) => selectedIds.includes(id));

                return (
                  <div
                    key={q.questionId}
                    className={`tku-solution-card ${
                      practiceSubmitted ? (isRight ? 'is-correct' : 'is-wrong') : ''
                    }`}
                  >
                    <div className="tku-wq-card__head">
                      <div className="tku-wq-card__tags">
                        <span className="tku-question-card__badge">Câu {idx + 1}</span>
                        {q.questionType === 'MULTIPLE_CHOICE' && (
                          <span className="tku-wq-tag">Nhiều lựa chọn</span>
                        )}
                        <span className="tku-wq-tag">{q.courseTitle}</span>
                        <span className="tku-wq-tag">{q.assessmentTitle}</span>
                      </div>
                      {practiceSubmitted && (
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 5,
                            fontWeight: 700,
                            fontSize: 13,
                            color: isRight ? '#059669' : '#dc2626',
                          }}
                        >
                          {isRight ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
                          <span>{isRight ? 'Chính xác' : 'Chưa đúng'}</span>
                        </span>
                      )}
                    </div>

                    <div className="tku-wq-card__content">
                      <MathText content={q.questionContent} />
                      {q.questionImageUrl && (
                        <div className="tku-question-media-wrap">
                          <img
                            src={q.questionImageUrl}
                            alt={`Hình minh họa câu ${idx + 1}`}
                            className="tku-question-media-img"
                          />
                        </div>
                      )}
                    </div>

                    <div className="tku-choice-list">
                      {q.options.map((opt, optIdx) => {
                        const letter = OPTION_LETTERS[optIdx] || String(optIdx + 1);
                        const isPicked = selectedIds.includes(opt.id);

                        let className = 'tku-choice-item';
                        if (practiceSubmitted) {
                          className = 'tku-solution-choice';
                          if (opt.isCorrect) className += ' tku-solution-choice--correct-ans';
                          else if (isPicked) className += ' tku-solution-choice--wrong-user';
                        } else if (isPicked) {
                          className += ' is-selected';
                        }

                        return (
                          <div
                            key={opt.id}
                            role="button"
                            tabIndex={0}
                            className={className}
                            onClick={() => handleSelectPracticeOption(q, opt.id)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                handleSelectPracticeOption(q, opt.id);
                              }
                            }}
                          >
                            <span className="tku-choice-letter">{letter}</span>
                            <span className="tku-choice-text">
                              <MathText content={opt.content} />
                              {opt.imageUrl && (
                                <img
                                  src={opt.imageUrl}
                                  alt={`Minh họa đáp án ${letter}`}
                                  className="tku-option-media-img"
                                />
                              )}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {practiceSubmitted &&
                      renderSolutionExplainBox(
                        q.solutionText,
                        q.solutionFileUrl,
                        'Xem file lời giải đính kèm',
                      )}
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <>
            {/* AI Personal Weakness Analysis */}
            <section className="tku-wq-ai-card">
                <div className="tku-wq-panel-head">
                  <div className="tku-wq-panel-heading">
                    <span className="tku-wq-panel-icon tku-wq-panel-icon--ai" aria-hidden="true">
                      <Brain size={19} />
                    </span>
                    <div>
                      <div className="tku-wq-panel-title-row">
                        <h2 className="tku-wq-panel-title">Phân tích Điểm yếu cá nhân</h2>
                        <span className="tku-wq-ai-badge">AI Coach</span>
                      </div>
                      <p className="tku-wq-panel-sub">
                        Tổng hợp lỗ hổng kiến thức từ bài đã nộp &amp; câu làm sai
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="tku-wq-ai-refresh-btn"
                    disabled={isLoadingWeakness}
                    onClick={() => {
                      setIsLoadingWeakness(true);
                      setWeaknessError(null);
                      loadWeaknessAnalysis(selectedCourseId, {
                        forceRefresh: true,
                        notifyOnError: true,
                      });
                    }}
                  >
                    <RotateCcw size={13} className={isLoadingWeakness ? 'tku-wq-spinner' : undefined} />
                    <span>{isLoadingWeakness ? 'Đang phân tích...' : 'Phân tích lại'}</span>
                  </button>
                </div>

                {isLoadingWeakness && !weaknessData ? (
                  <div className="tku-wq-ai-skeleton" aria-busy="true" aria-label="Đang phân tích lịch sử làm bài">
                    <div className="tku-wq-skel-stats">
                      <span className="tku-wq-skel-block tku-wq-skel-stat" />
                      <span className="tku-wq-skel-block tku-wq-skel-stat" />
                      <span className="tku-wq-skel-block tku-wq-skel-stat" />
                    </div>
                    <span className="tku-wq-skel-block tku-wq-skel-summary" />
                    <span className="tku-wq-skel-block tku-wq-skel-line" />
                    <span className="tku-wq-skel-block tku-wq-skel-line is-short" />
                  </div>
                ) : weaknessError && !weaknessData ? (
                  <div className="tku-wq-ai-error" role="alert">
                    <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 1 }} />
                    <div>
                      <strong>Không tải được phân tích AI Coach</strong>
                      <p>{weaknessError}</p>
                    </div>
                  </div>
                ) : weaknessData ? (
                  <div className={`tku-wq-ai-body${isLoadingWeakness ? ' is-refreshing' : ''}`}>
                    {weaknessData.hasData && (
                      <div className="tku-wq-ai-stats">
                        <div className="tku-wq-ai-stat">
                          <span>Bài đã nộp</span>
                          <strong>{weaknessData.overallStats.totalSubmissions}</strong>
                        </div>
                        <div className="tku-wq-ai-stat">
                          <span>Điểm trung bình</span>
                          <strong>
                            {weaknessData.overallStats.averageScore !== null
                              ? `${weaknessData.overallStats.averageScore}/10`
                              : '—'}
                          </strong>
                        </div>
                        <div
                          className="tku-wq-ai-stat"
                          title="Tổng lượt câu sai trên tổng số câu đã chấm qua các lần nộp bài"
                        >
                          <span>Lượt sai / Tổng</span>
                          <strong>
                            {weaknessData.overallStats.totalWrongAnswers}/
                            {weaknessData.overallStats.totalQuestionsAnswered}
                          </strong>
                        </div>
                      </div>
                    )}

                    <div
                      className={`tku-wq-ai-summary${!weaknessData.hasData ? ' is-neutral' : ''}`}
                    >
                      {weaknessData.summaryText}
                    </div>

                    {weaknessData.actionSteps.length > 0 && (
                      <ol className="tku-wq-ai-steps">
                        {weaknessData.actionSteps.map((step, sIdx) => (
                          <li key={sIdx} className="tku-wq-ai-step">
                            <span className="tku-wq-ai-step__num">{sIdx + 1}</span>
                            <span>{step}</span>
                          </li>
                        ))}
                      </ol>
                    )}

                    {weaknessData.weakTopics.length > 0 && (
                        <div className="tku-wq-weak-list">
                        {weaknessData.weakTopics.slice(0, 3).map((w) => (
                          <div key={`${w.courseId}-${w.assessmentId}`} className="tku-wq-weak-item">
                            <div className="tku-wq-weak-item__info">
                              <div className="tku-wq-weak-item__title">{w.topicTitle}</div>
                              <div className="tku-wq-weak-item__meta">
                                Sai {w.wrongCount}/{w.totalQuestions} câu ({w.wrongRatePercent}%) • {w.courseTitle}
                              </div>
                            </div>
                            {w.lessonId && (
                              <Link
                                to={`/courses/${w.courseId}/learn/${w.lessonId}`}
                                className="tku-wq-weak-link"
                              >
                                <Video size={13} />
                                <span>Xem lại bài giảng</span>
                              </Link>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    <p className="tku-wq-ai-disclaimer">
                      Phân tích điểm yếu được xử lý tự động bởi AI dựa trên lịch sử bài làm của bạn, chỉ mang tính tham khảo học tập. Bạn có thể xem hoặc xuất bản sao dữ liệu tại{' '}
                      <Link to="/profile/security">Bảo mật &amp; Quyền dữ liệu</Link>.
                    </p>
                  </div>
                ) : null}
            </section>

            {/* Toolbar */}
            <div className="tku-wq-toolbar">
              <div className="tku-wq-filters">
                <div className="tku-wq-search-wrap">
                  <Search size={16} className="tku-wq-search-icon" />
                  <input
                    type="text"
                    className="tku-wq-search-input"
                    placeholder="Tìm câu hỏi hoặc đề kiểm tra..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                  {searchTerm && (
                    <button
                      type="button"
                      className="tku-wq-search-clear"
                      aria-label="Xóa từ khóa tìm kiếm"
                      onClick={() => setSearchTerm('')}
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>

                <div className="tku-wq-course-select">
                  <CustomSelect
                    value={selectedCourseId}
                    onChange={handleCourseChange}
                    options={courseOptions}
                    icon={<BookOpen size={14} />}
                    ariaLabel="Lọc theo khóa học"
                    defaultValue="ALL"
                  />
                </div>
              </div>

              <div className="tku-wq-practice-controls">
                <label className="tku-wq-shuffle-toggle">
                  <input
                    type="checkbox"
                    checked={shuffleEnabled}
                    onChange={(e) => setShuffleEnabled(e.target.checked)}
                  />
                  <Shuffle size={14} />
                  <span>Xáo trộn câu &amp; đáp án</span>
                </label>

                <button
                  type="button"
                  className="tku-wq-start-btn"
                  disabled={filteredItems.length === 0}
                  onClick={() => handleStartPractice()}
                >
                  <Play size={14} fill="currentColor" />
                  <span>Luyện tất cả ({filteredItems.length})</span>
                </button>

                {filteredItems.length > 10 && (
                  <button
                    type="button"
                    className="tku-exam-back-btn"
                    onClick={() => handleStartPractice(10)}
                  >
                    <Sparkles size={14} />
                    <span>Đề nhanh 10 câu</span>
                  </button>
                )}
              </div>
            </div>

            {filteredItems.length === 0 ? (
              !hasSubmittedInSelection ? (
                <div className="tku-wq-empty-card">
                  <div className="tku-wq-empty-card__icon is-info">
                    <BookOpen size={26} />
                  </div>
                  <h3 className="tku-wq-empty-card__title">
                    Bạn chưa làm bài kiểm tra nào
                  </h3>
                  <p className="tku-wq-empty-card__desc">
                    Hãy vào khóa học và hoàn thành ít nhất một bài luyện tập hoặc kiểm tra. Nếu có câu trả lời chưa chính xác, hệ thống sẽ tự động tổng hợp tại đây để bạn ôn tập lại.
                  </p>
                  <Link to="/lessons" className="tku-wq-start-btn" style={{ textDecoration: 'none' }}>
                    <BookOpen size={15} />
                    <span>Vào kho bài giảng</span>
                  </Link>
                </div>
              ) : !hasWrongInSelection ? (
                <div className="tku-wq-empty-card">
                  <div className="tku-wq-empty-card__icon is-success">
                    <CheckCircle2 size={26} />
                  </div>
                  <h3 className="tku-wq-empty-card__title">
                    Tuyệt vời! Bạn chưa làm sai câu nào
                  </h3>
                  <p className="tku-wq-empty-card__desc">
                    Bạn đã hoàn thành chính xác các câu hỏi trong những bài kiểm tra đã công bố đáp án. Hãy tiếp tục giữ vững phong độ nhé!
                  </p>
                  <Link to="/lessons" className="tku-wq-start-btn" style={{ textDecoration: 'none' }}>
                    <BookOpen size={15} />
                    <span>Tiếp tục học bài mới</span>
                  </Link>
                </div>
              ) : (
                <div className="tku-wq-empty-card">
                  <div className="tku-wq-empty-card__icon is-muted">
                    <Search size={24} />
                  </div>
                  <h3 className="tku-wq-empty-card__title">
                    Không tìm thấy câu hỏi phù hợp
                  </h3>
                  <p className="tku-wq-empty-card__desc">
                    Không có câu hỏi làm sai nào khớp với từ khóa &ldquo;{searchTerm.trim()}&rdquo;.
                  </p>
                  <button
                    type="button"
                    className="tku-wq-start-btn"
                    onClick={() => setSearchTerm('')}
                  >
                    <RotateCcw size={15} />
                    <span>Xóa bộ lọc tìm kiếm</span>
                  </button>
                </div>
              )
            ) : (
              <div className="tku-wq-list">
                {filteredItems.map((item, idx) => (
                  <article key={item.questionId} className="tku-wq-card">
                    <div className="tku-wq-card__head">
                      <div className="tku-wq-card__tags">
                        <span className="tku-question-card__badge">#{idx + 1}</span>
                        <span className="tku-wq-tag">{item.courseTitle}</span>
                        <span className="tku-wq-tag">{item.assessmentTitle}</span>
                        <span className="tku-wq-tag tku-wq-tag--wrong">
                          Sai {item.wrongCount} lần
                        </span>
                      </div>
                      <span style={{ fontSize: 12, color: '#64748b' }}>
                        Gần nhất: {new Date(item.lastAttemptAt).toLocaleDateString('vi-VN')}
                      </span>
                    </div>

                    <div className="tku-wq-card__content">
                      <MathText content={item.questionContent} />
                      {item.questionImageUrl && (
                        <div className="tku-question-media-wrap">
                          <img
                            src={item.questionImageUrl}
                            alt={`Hình minh họa câu ${idx + 1}`}
                            className="tku-question-media-img"
                          />
                        </div>
                      )}
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {item.options.map((opt, optIdx) => {
                        const letter = OPTION_LETTERS[optIdx] || String(optIdx + 1);
                        const wasChosen = item.selectedOptionIds.includes(opt.id);
                        let cls = 'tku-solution-choice';
                        if (opt.isCorrect) cls += ' tku-solution-choice--correct-ans';
                        else if (wasChosen) cls += ' tku-solution-choice--wrong-user';

                        return (
                          <div key={opt.id} className={cls}>
                            <span className="tku-choice-letter" style={{ width: 26, height: 26, fontSize: 12 }}>
                              {letter}
                            </span>
                            <span style={{ flex: 1 }}>
                              <MathText content={opt.content} />
                              {opt.imageUrl && (
                                <img
                                  src={opt.imageUrl}
                                  alt={`Minh họa đáp án ${letter}`}
                                  className="tku-option-media-img"
                                />
                              )}
                            </span>
                            {opt.isCorrect && (
                              <span style={{ fontSize: 12, fontWeight: 700, color: '#059669' }}>
                                Đáp án đúng
                              </span>
                            )}
                            {wasChosen && !opt.isCorrect && (
                              <span style={{ fontSize: 12, fontWeight: 700, color: '#dc2626' }}>
                                Bạn đã chọn
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {renderSolutionExplainBox(
                      item.solutionText,
                      item.solutionFileUrl,
                      'Xem ảnh/file lời giải',
                    )}
                  </article>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default WrongQuestionsPage;
