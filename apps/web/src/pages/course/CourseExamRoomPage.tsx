import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getSafeExternalUrl } from '../../utils/urlSafety';
import { useNavigate, useParams, Link } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Camera,
  CheckCircle2,
  ChevronRight,
  Clock,
  ExternalLink,
  Flag,
  FlaskConical,
  HelpCircle,
  ImagePlus,
  Loader2,
  LogOut,
  Maximize2,
  Send,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import {
  courseService,
  type ExamDraftAnswerEntry,
  type ExamViolationLogItem,
  type TakeAssessmentResponse,
  type TakeAssessmentQuestion,
} from '../../services/course.service';
import { toast } from '../../context/useToast';
import { useAuth } from '../../context/useAuth';
import { Navbar } from '../../components/common/Navbar';
import { Footer } from '../../components/common/Footer';
import { ChemistryReferenceModal } from '../../components/common/ChemistryReferenceModal';
import { MathText } from '../../components/common/MathText';
import './courseExamRoom.css';

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

const computeRemainingExamSeconds = (
  durationMinutes: number | null,
  dueDate: string | null,
  startedAt: number,
): number | null => {
  const nowMs = Date.now();
  const dueMs = dueDate ? new Date(dueDate).getTime() : null;
  const untilDueSecs =
    dueMs && !isNaN(dueMs) ? Math.max(1, Math.floor((dueMs - nowMs) / 1000)) : null;

  if (durationMinutes && durationMinutes > 0) {
    const elapsedSecs = Math.max(0, Math.floor((nowMs - startedAt) / 1000));
    const durationRemaining = Math.max(1, durationMinutes * 60 - elapsedSecs);
    return untilDueSecs !== null ? Math.min(durationRemaining, untilDueSecs) : durationRemaining;
  }

  return untilDueSecs;
};

export const CourseExamRoomPage: React.FC = () => {
  const { courseId, assessmentId } = useParams<{ courseId: string; assessmentId: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();

  // State
  const [examData, setExamData] = useState<TakeAssessmentResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Active question index (0-based)
  const [currentIndex, setCurrentIndex] = useState<number>(0);

  // Answers map: single-choice / true-false, multi-choice, essay text, and essay photo URL
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>({});
  const [multiAnswers, setMultiAnswers] = useState<Record<string, string[]>>({});
  const [textAnswers, setTextAnswers] = useState<Record<string, string>>({});
  const [imageAnswers, setImageAnswers] = useState<Record<string, string>>({});
  const [uploadingImageQuestionId, setUploadingImageQuestionId] = useState<string | null>(null);
  const essayFileInputRef = useRef<HTMLInputElement | null>(null);

  // Flagged questions set: Set of questionId
  const [flaggedQuestions, setFlaggedQuestions] = useState<Record<string, boolean>>({});

  // Timer: seconds left & persistent start timestamp
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const examStartedAtRef = useRef<number | null>(null);
  const isSubmittingRef = useRef<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Confirmation Modals
  const [showSubmitModal, setShowSubmitModal] = useState<boolean>(false);
  const [showExitModal, setShowExitModal] = useState<boolean>(false);
  const hasRestoredDraftRef = useRef<boolean>(false);
  const isLeavingConfirmedRef = useRef<boolean>(false);
  const pendingNavigationUrlRef = useRef<string | null>(null);
  const isTrapInitializingRef = useRef<boolean>(false);
  const isIgnoringNextPopRef = useRef<boolean>(false);
  const rearmTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Local storage draft key (hỗ trợ fallback guest nếu user chưa kịp rehydrate)
  const storageDraftKey = useMemo(() => {
    if (!assessmentId) return null;
    return user?.id
      ? `tku_exam_draft_${user.id}_${assessmentId}`
      : `tku_exam_draft_guest_${assessmentId}`;
  }, [assessmentId, user?.id]);

  // Thời gian lưu nháp lên máy chủ gần nhất
  const [lastSavedTime, setLastSavedTime] = useState<string | null>(null);
  const [isSyncingDraft, setIsSyncingDraft] = useState<boolean>(false);
  const [showChemistryRef, setShowChemistryRef] = useState<boolean>(false);

  // Anti-cheat state (khi giảng viên bật giám sát thi)
  const [tabSwitchCount, setTabSwitchCount] = useState<number>(0);
  const [fullscreenExitCount, setFullscreenExitCount] = useState<number>(0);
  const [isFullscreenActive, setIsFullscreenActive] = useState<boolean>(false);
  const hasEnteredFullscreenRef = useRef<boolean>(false);
  const isDraftDirtyRef = useRef<boolean>(false);
  const skipNextAutoSyncRef = useRef<boolean>(false);
  const isSyncInFlightRef = useRef<boolean>(false);
  const pendingSyncRequestedRef = useRef<boolean>(false);
  const antiCheatStateRef = useRef<{
    tabSwitchCount: number;
    fullscreenExitCount: number;
    violationLogs: ExamViolationLogItem[];
  }>({
    tabSwitchCount: 0,
    fullscreenExitCount: 0,
    violationLogs: [],
  });
  const latestAnswersRef = useRef<{
    selectedAnswers: Record<string, string>;
    multiAnswers: Record<string, string[]>;
    textAnswers: Record<string, string>;
    imageAnswers: Record<string, string>;
    flaggedQuestions: Record<string, boolean>;
  }>({
    selectedAnswers: {},
    multiAnswers: {},
    textAnswers: {},
    imageAnswers: {},
    flaggedQuestions: {},
  });

  useEffect(() => {
    latestAnswersRef.current = {
      selectedAnswers,
      multiAnswers,
      textAnswers,
      imageAnswers,
      flaggedQuestions,
    };
  }, [selectedAnswers, multiAnswers, textAnswers, imageAnswers, flaggedQuestions]);

  const buildServerDraftAnswers = useCallback(
    (questionsList: TakeAssessmentQuestion[]) => {
      const snap = latestAnswersRef.current;
      const answersMap: Record<string, ExamDraftAnswerEntry> = {};
      for (const q of questionsList) {
        if (q.type === 'TEXT') {
          const t = snap.textAnswers[q.id];
          const img = snap.imageAnswers[q.id];
          if ((t && t.trim()) || (img && img.trim())) {
            answersMap[q.id] = {
              ...(t?.trim() ? { answerText: t } : {}),
              ...(img?.trim() ? { answerImageUrl: img.trim() } : {}),
            };
          }
        } else if (q.type === 'MULTIPLE_CHOICE') {
          const ids = snap.multiAnswers[q.id];
          if (ids && ids.length > 0) {
            answersMap[q.id] = { selectedOptionIds: ids };
          }
        } else {
          const optId = snap.selectedAnswers[q.id];
          if (optId) {
            answersMap[q.id] = { selectedOptionId: optId };
          }
        }
      }
      const flaggedIds = Object.entries(snap.flaggedQuestions)
        .filter(([, flagged]) => flagged)
        .map(([qId]) => qId);
      return { answersMap, flaggedIds };
    },
    [],
  );

  const syncDraftToServer = useCallback(
    async (options?: { keepalive?: boolean }) => {
      const targetQuestions = examData?.questions;
      if (!courseId || !assessmentId || !targetQuestions || isSubmittingRef.current) {
        return;
      }
      if (isSyncInFlightRef.current) {
        pendingSyncRequestedRef.current = true;
        return;
      }

      isSyncInFlightRef.current = true;
      isDraftDirtyRef.current = false;
      if (!options?.keepalive) {
        setIsSyncingDraft(true);
      }

      try {
        const { answersMap, flaggedIds } = buildServerDraftAnswers(targetQuestions);
        const res = await courseService.saveAssessmentDraft(
          courseId,
          assessmentId,
          {
            answers: answersMap,
            flaggedQuestionIds: flaggedIds,
            antiCheat: antiCheatStateRef.current,
          },
          options,
        );
        if (!options?.keepalive) {
          const savedDate = new Date(res.savedAt);
          setLastSavedTime(
            savedDate.toLocaleTimeString('vi-VN', {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            }),
          );
          if (typeof res.serverRemainingSeconds === 'number') {
            setSecondsLeft(res.serverRemainingSeconds);
          }
        }
      } catch {
        // Đánh dấu lại dirty để tự đồng bộ lại ở chu kỳ tiếp theo; localStorage vẫn giữ dự phòng
        isDraftDirtyRef.current = true;
      } finally {
        isSyncInFlightRef.current = false;
        if (!options?.keepalive) {
          setIsSyncingDraft(false);
        }
        if (pendingSyncRequestedRef.current && !isSubmittingRef.current) {
          pendingSyncRequestedRef.current = false;
          void syncDraftToServer();
        }
      }
    },
    [courseId, assessmentId, examData?.questions, buildServerDraftAnswers],
  );

  // 1. Tải dữ liệu đề thi và khôi phục nháp từ Server (fallback localStorage)
  useEffect(() => {
    let isMounted = true;

    const fetchExam = async () => {
      if (!courseId || !assessmentId) return;
      setIsLoading(true);
      setErrorMessage(null);

      try {
        const data = await courseService.getAssessmentForTake(courseId, assessmentId);
        if (!isMounted) return;

        setExamData(data);

        const serverStartedMs = data.assessment.serverStartedAt
          ? new Date(data.assessment.serverStartedAt).getTime()
          : Date.now();
        let effectiveStartedAt = Number.isFinite(serverStartedMs)
          ? serverStartedMs
          : Date.now();

        let restoredFromServerCount = 0;

        if (data.draft) {
          const singleMap: Record<string, string> = {};
          const multiMap: Record<string, string[]> = {};
          const textMap: Record<string, string> = {};
          const imageMap: Record<string, string> = {};
          const flagsMap: Record<string, boolean> = {};

          const qTypeMap = new Map(data.questions.map((q) => [q.id, q.type]));

          for (const [qId, entry] of Object.entries(data.draft.answers || {})) {
            if (!entry || typeof entry !== 'object') continue;
            const qType = qTypeMap.get(qId);
            if (qType === 'TEXT') {
              let hasContent = false;
              if (typeof entry.answerText === 'string' && entry.answerText.trim()) {
                textMap[qId] = entry.answerText;
                hasContent = true;
              }
              if (typeof entry.answerImageUrl === 'string' && entry.answerImageUrl.trim()) {
                imageMap[qId] = entry.answerImageUrl;
                hasContent = true;
              }
              if (hasContent) restoredFromServerCount += 1;
            } else if (qType === 'MULTIPLE_CHOICE') {
              if (Array.isArray(entry.selectedOptionIds) && entry.selectedOptionIds.length > 0) {
                multiMap[qId] = entry.selectedOptionIds;
                restoredFromServerCount += 1;
              }
            } else if (typeof entry.selectedOptionId === 'string' && entry.selectedOptionId) {
              singleMap[qId] = entry.selectedOptionId;
              restoredFromServerCount += 1;
            }
          }

          for (const fId of data.draft.flaggedQuestionIds || []) {
            flagsMap[fId] = true;
          }

          if (Object.keys(singleMap).length > 0) setSelectedAnswers(singleMap);
          if (Object.keys(multiMap).length > 0) setMultiAnswers(multiMap);
          if (Object.keys(textMap).length > 0) setTextAnswers(textMap);
          if (Object.keys(imageMap).length > 0) setImageAnswers(imageMap);
          if (Object.keys(flagsMap).length > 0) setFlaggedQuestions(flagsMap);

          const serverTabs = data.draft.tabSwitchCount ?? 0;
          const serverFs = data.draft.fullscreenExitCount ?? 0;
          const serverLogs = data.draft.violationLogs || [];
          setTabSwitchCount(serverTabs);
          setFullscreenExitCount(serverFs);
          antiCheatStateRef.current = {
            tabSwitchCount: serverTabs,
            fullscreenExitCount: serverFs,
            violationLogs: serverLogs,
          };

          if (data.draft.updatedAt) {
            setLastSavedTime(
              new Date(data.draft.updatedAt).toLocaleTimeString('vi-VN', {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
              }),
            );
          }

          if (restoredFromServerCount > 0) {
            toast.info(
              `Đã khôi phục ${restoredFromServerCount} câu trả lời đã lưu từ máy chủ.`,
            );
          }
        }

        if (restoredFromServerCount === 0 && storageDraftKey) {
          try {
            const raw = localStorage.getItem(storageDraftKey);
            if (raw) {
              const parsed = JSON.parse(raw) as {
                attemptNumber?: number;
                startedAt?: number;
                answers?: Record<string, string>;
                multiAnswers?: Record<string, string[]>;
                textAnswers?: Record<string, string>;
                imageAnswers?: Record<string, string>;
                flags?: Record<string, boolean>;
                updatedAt?: string;
              };
              const isSameAttempt =
                parsed.attemptNumber === undefined ||
                parsed.attemptNumber === data.assessment.attemptNumber;

              if (isSameAttempt) {
                let restoredCount = 0;
                const restoredEssayIds = new Set<string>();
                if (
                  !data.assessment.serverStartedAt &&
                  typeof parsed.startedAt === 'number' &&
                  parsed.startedAt > 0
                ) {
                  effectiveStartedAt = parsed.startedAt;
                }
                if (parsed.answers && typeof parsed.answers === 'object') {
                  setSelectedAnswers(parsed.answers);
                  restoredCount += Object.values(parsed.answers).filter(Boolean).length;
                }
                if (parsed.multiAnswers && typeof parsed.multiAnswers === 'object') {
                  setMultiAnswers(parsed.multiAnswers);
                  restoredCount += Object.values(parsed.multiAnswers).filter(
                    (v) => Array.isArray(v) && v.length > 0,
                  ).length;
                }
                if (parsed.textAnswers && typeof parsed.textAnswers === 'object') {
                  setTextAnswers(parsed.textAnswers);
                  for (const [qId, val] of Object.entries(parsed.textAnswers)) {
                    if (typeof val === 'string' && val.trim().length > 0) {
                      restoredEssayIds.add(qId);
                    }
                  }
                }
                if (parsed.imageAnswers && typeof parsed.imageAnswers === 'object') {
                  setImageAnswers(parsed.imageAnswers);
                  for (const [qId, val] of Object.entries(parsed.imageAnswers)) {
                    if (typeof val === 'string' && val.trim().length > 0) {
                      restoredEssayIds.add(qId);
                    }
                  }
                }
                restoredCount += restoredEssayIds.size;
                if (parsed.flags && typeof parsed.flags === 'object') {
                  setFlaggedQuestions(parsed.flags);
                }
                if (parsed.updatedAt) {
                  try {
                    const savedDate = new Date(parsed.updatedAt);
                    setLastSavedTime(
                      savedDate.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
                    );
                  } catch {
                    // ignore
                  }
                }
                if (restoredCount > 0) {
                  toast.info(
                    `Đã tự động khôi phục ${restoredCount} câu trả lời chưa nộp từ bộ nhớ.`,
                  );
                }
              } else {
                localStorage.removeItem(storageDraftKey);
              }
            }
          } catch (e) {
            console.error('Không thể đọc bản nháp bài thi từ bộ nhớ:', e);
          }
        }
        examStartedAtRef.current = effectiveStartedAt;
        hasRestoredDraftRef.current = true;
        skipNextAutoSyncRef.current = true;

        const initialRemaining =
          typeof data.assessment.serverRemainingSeconds === 'number'
            ? data.assessment.serverRemainingSeconds
            : computeRemainingExamSeconds(
                data.assessment.durationMinutes,
                data.assessment.dueDate,
                effectiveStartedAt,
              );
        setSecondsLeft(initialRemaining);
      } catch (err: unknown) {
        if (!isMounted) return;
        const msg = err instanceof Error ? err.message : 'Không thể tải đề thi.';
        setErrorMessage(msg);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    fetchExam();

    return () => {
      isMounted = false;
    };
  }, [courseId, assessmentId, storageDraftKey]);

  // Tự động đồng bộ nháp lên server (debounce 1.2s khi thay đổi + retry định kỳ nếu đang dirty + flush khi rời trang)
  useEffect(() => {
    if (!hasRestoredDraftRef.current || !examData || isSubmitting) return;
    if (skipNextAutoSyncRef.current) {
      skipNextAutoSyncRef.current = false;
      return;
    }
    isDraftDirtyRef.current = true;
    const debounceTimer = setTimeout(() => {
      void syncDraftToServer();
    }, 1200);
    return () => clearTimeout(debounceTimer);
  }, [
    selectedAnswers,
    multiAnswers,
    textAnswers,
    imageAnswers,
    flaggedQuestions,
    examData,
    isSubmitting,
    syncDraftToServer,
  ]);

  useEffect(() => {
    if (!hasRestoredDraftRef.current || !examData || isSubmitting) return;
    const interval = setInterval(() => {
      if (isDraftDirtyRef.current) {
        void syncDraftToServer();
      }
    }, 20_000);

    const handlePageHide = () => {
      if (isDraftDirtyRef.current && !isSubmittingRef.current) {
        void syncDraftToServer({ keepalive: true });
      }
    };

    window.addEventListener('pagehide', handlePageHide);
    return () => {
      clearInterval(interval);
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, [examData, isSubmitting, syncDraftToServer]);

  // Giám sát thi cơ bản (Anti-cheat): theo dõi chuyển tab và thoát toàn màn hình
  const handleEnterFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
        hasEnteredFullscreenRef.current = true;
        setIsFullscreenActive(true);
      }
    } catch {
      toast.warning('Trình duyệt từ chối chế độ toàn màn hình. Vui lòng giữ nguyên tab làm bài.');
    }
  }, []);

  useEffect(() => {
    if (!examData?.assessment.enableAntiCheat || isSubmitting) return;
    let lastTabWarnAt = 0;

    const recordViolation = (type: 'TAB_SWITCH' | 'FULLSCREEN_EXIT') => {
      if (isLeavingConfirmedRef.current || isSubmittingRef.current) return;
      const entry: ExamViolationLogItem = {
        type,
        timestamp: new Date().toISOString(),
      };
      const prev = antiCheatStateRef.current;
      const nextTabs = type === 'TAB_SWITCH' ? prev.tabSwitchCount + 1 : prev.tabSwitchCount;
      const nextFs =
        type === 'FULLSCREEN_EXIT' ? prev.fullscreenExitCount + 1 : prev.fullscreenExitCount;
      const nextLogs = [...prev.violationLogs, entry].slice(-200);

      antiCheatStateRef.current = {
        tabSwitchCount: nextTabs,
        fullscreenExitCount: nextFs,
        violationLogs: nextLogs,
      };
      isDraftDirtyRef.current = true;

      if (type === 'TAB_SWITCH') {
        setTabSwitchCount(nextTabs);
        toast.warning(
          `Cảnh báo giám sát thi: Phát hiện rời tab làm bài (lần ${nextTabs}). Hệ thống đã ghi nhận nhật ký.`,
        );
      } else {
        setFullscreenExitCount(nextFs);
        toast.warning(
          `Cảnh báo giám sát thi: Bạn vừa thoát chế độ toàn màn hình (lần ${nextFs}).`,
        );
      }
      void syncDraftToServer({ keepalive: type === 'TAB_SWITCH' });
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        const now = Date.now();
        if (now - lastTabWarnAt > 800) {
          lastTabWarnAt = now;
          recordViolation('TAB_SWITCH');
        }
      }
    };

    const handleFullscreenChange = () => {
      const isNowFullscreen = Boolean(document.fullscreenElement);
      setIsFullscreenActive(isNowFullscreen);
      if (isNowFullscreen) {
        hasEnteredFullscreenRef.current = true;
      } else if (hasEnteredFullscreenRef.current) {
        recordViolation('FULLSCREEN_EXIT');
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, [examData?.assessment.enableAntiCheat, isSubmitting, syncDraftToServer]);

  // Save draft to localStorage whenever answers or flags change (chỉ lưu sau khi đã nạp nháp ban đầu)
  useEffect(() => {
    if (!hasRestoredDraftRef.current || !storageDraftKey || !examData) return;
    try {
      const now = new Date();
      localStorage.setItem(
        storageDraftKey,
        JSON.stringify({
          attemptNumber: examData.assessment.attemptNumber,
          startedAt: examStartedAtRef.current || now.getTime(),
          answers: selectedAnswers,
          multiAnswers,
          textAnswers,
          imageAnswers,
          flags: flaggedQuestions,
          updatedAt: now.toISOString(),
        }),
      );
    } catch (e) {
      console.error('Lỗi khi lưu bài làm nháp:', e);
    }
  }, [selectedAnswers, multiAnswers, textAnswers, imageAnswers, flaggedQuestions, storageDraftKey, examData]);

  // Select option handler
  const handleSelectOption = useCallback(
    (questionId: string, optionId: string) => {
      setSelectedAnswers((prev) => ({
        ...prev,
        [questionId]: optionId,
      }));
    },
    [],
  );

  const handleToggleMultiOption = useCallback(
    (questionId: string, optionId: string) => {
      setMultiAnswers((prev) => {
        const current = prev[questionId] || [];
        const exists = current.includes(optionId);
        const next = exists ? current.filter((id) => id !== optionId) : [...current, optionId];
        return {
          ...prev,
          [questionId]: next,
        };
      });
    },
    [],
  );

  const handleTextAnswerChange = useCallback(
    (questionId: string, value: string) => {
      setTextAnswers((prev) => ({
        ...prev,
        [questionId]: value,
      }));
    },
    [],
  );

  const handleUploadEssayImage = useCallback(
    async (questionId: string, file: File | undefined) => {
      if (!file || !courseId || !assessmentId) return;
      if (!file.type.startsWith('image/')) {
        toast.warning('Vui lòng chọn tệp hình ảnh (JPG, PNG, WEBP...).');
        return;
      }
      if (file.size > 10 * 1024 * 1024) {
        toast.warning('Dung lượng ảnh tối đa là 10MB.');
        return;
      }
      setUploadingImageQuestionId(questionId);
      try {
        const res = await courseService.uploadEssayAnswerImage(courseId, assessmentId, file);
        setImageAnswers((prev) => ({
          ...prev,
          [questionId]: res.url,
        }));
        toast.success('Đã tải ảnh bài làm tự luận lên thành công.');
      } catch (err: unknown) {
        toast.error(err instanceof Error ? err.message : 'Không thể tải ảnh bài làm.');
      } finally {
        setUploadingImageQuestionId(null);
        if (essayFileInputRef.current) {
          essayFileInputRef.current.value = '';
        }
      }
    },
    [courseId, assessmentId],
  );

  const handleRemoveEssayImage = useCallback(
    (questionId: string) => {
      setImageAnswers((prev) => {
        const next = { ...prev };
        delete next[questionId];
        return next;
      });
    },
    [],
  );

  // Toggle flag handler
  const handleToggleFlag = useCallback(
    (questionId: string) => {
      setFlaggedQuestions((prev) => ({
        ...prev,
        [questionId]: !prev[questionId],
      }));
    },
    [],
  );

  // Submit test action
  const handleSubmitExam = useCallback(
    async (isAuto = false) => {
      if (!courseId || !assessmentId || !examData || isSubmittingRef.current) return;
      isSubmittingRef.current = true;
      setIsSubmitting(true);
      setShowSubmitModal(false);

      try {
        const { answersMap } = buildServerDraftAnswers(examData.questions);
        const payload = {
          answers: examData.questions.map((q) => {
            const entry = answersMap[q.id];
            if (!entry) return { questionId: q.id };
            return {
              questionId: q.id,
              ...(entry.selectedOptionId ? { selectedOptionId: entry.selectedOptionId } : {}),
              ...(entry.selectedOptionIds ? { selectedOptionIds: entry.selectedOptionIds } : {}),
              ...(entry.answerText?.trim() ? { answerText: entry.answerText.trim() } : {}),
              ...(entry.answerImageUrl ? { answerImageUrl: entry.answerImageUrl } : {}),
            };
          }),
          antiCheat: antiCheatStateRef.current,
        };

        const result = await courseService.submitAssessment(courseId, assessmentId, payload);

        // Xóa bản nháp sau khi nộp thành công
        if (storageDraftKey) {
          try {
            localStorage.removeItem(storageDraftKey);
          } catch (e) {
            console.error('Không thể dọn dẹp nháp:', e);
          }
        }

        if (isAuto) {
          toast.warning('Đã hết giờ làm bài! Hệ thống đã tự động ghi nhận và nộp bài làm của bạn.');
        } else if (result.showScoreImmediately === false || result.score === null) {
          toast.success(
            'Nộp bài thành công! Kết quả và lời giải sẽ được công bố theo lịch của giảng viên.',
          );
        } else {
          toast.success(
            `Nộp bài thành công! Điểm của bạn: ${result.score}/10 (${result.correctCount}/${result.totalQuestions} câu đúng).`,
          );
        }

        isLeavingConfirmedRef.current = true;
        // Chuyển hướng tới trang xem kết quả chi tiết & lời giải (thay thế lịch sử phòng thi để khi bấm nút Lui sẽ về thẳng phòng học)
        navigate(`/courses/${courseId}/exams/${assessmentId}/results/${result.submissionId}`, { replace: true });
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Nộp bài thất bại. Vui lòng thử lại.';
        toast.error(msg);
        isSubmittingRef.current = false;
        setIsSubmitting(false);
      }
    },
    [courseId, assessmentId, examData, buildServerDraftAnswers, storageDraftKey, navigate],
  );

  const handleAutoSubmitOnTimeout = useCallback(() => {
    handleSubmitExam(true);
  }, [handleSubmitExam]);

  // Rời phòng thi an toàn
  const handleConfirmExit = useCallback(() => {
    isLeavingConfirmedRef.current = true;
    setShowExitModal(false);
    const targetUrl = pendingNavigationUrlRef.current || `/courses/${courseId}/learn`;
    navigate(targetUrl);
  }, [courseId, navigate]);

  const handleCloseExitModal = useCallback(() => {
    pendingNavigationUrlRef.current = null;
    setShowExitModal(false);
  }, []);

  // Hỗ trợ phím Escape đóng các modal xác nhận và phím Mũi tên trái/phải chuyển câu hỏi
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (!isSubmitting) {
          handleCloseExitModal();
          setShowSubmitModal(false);
        }
        return;
      }

      // Không xử lý phím tắt khi đang mở modal hoặc đang gõ input
      if (showSubmitModal || showExitModal || isSubmitting) return;
      const tag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea') return;

      if (e.key === 'ArrowLeft') {
        setCurrentIndex((prev) => Math.max(0, prev - 1));
      } else if (e.key === 'ArrowRight') {
        if (examData?.questions?.length) {
          setCurrentIndex((prev) => Math.min(examData.questions.length - 1, prev + 1));
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSubmitting, handleCloseExitModal, showSubmitModal, showExitModal, examData]);

  // Countdown timer effect
  useEffect(() => {
    if (secondsLeft === null || isSubmitting || !hasRestoredDraftRef.current) return;
    if (secondsLeft <= 0) {
      const immediateTimer = setTimeout(() => {
        handleAutoSubmitOnTimeout();
      }, 0);
      return () => clearTimeout(immediateTimer);
    }

    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          clearInterval(timer);
          // Tự động nộp bài khi hết giờ
          handleAutoSubmitOnTimeout();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [secondsLeft, isSubmitting, handleAutoSubmitOnTimeout]);

  // Questions and current active question
  const questions: TakeAssessmentQuestion[] = useMemo(() => examData?.questions || [], [examData]);
  const currentQuestion: TakeAssessmentQuestion | null = useMemo(
    () => questions[currentIndex] || null,
    [questions, currentIndex],
  );

  const rawEssayImageUrl = currentQuestion ? imageAnswers[currentQuestion.id] : undefined;
  const safeEssayImageUrl = useMemo(
    () => getSafeExternalUrl(rawEssayImageUrl, { allowRelative: true }),
    [rawEssayImageUrl],
  );

  const isQuestionAnswered = useCallback(
    (q: TakeAssessmentQuestion) => {
      if (q.type === 'TEXT') {
        return Boolean(textAnswers[q.id]?.trim() || imageAnswers[q.id]?.trim());
      }
      if (q.type === 'MULTIPLE_CHOICE') {
        return (multiAnswers[q.id]?.length ?? 0) > 0;
      }
      return Boolean(selectedAnswers[q.id]);
    },
    [selectedAnswers, multiAnswers, textAnswers, imageAnswers],
  );

  // Statistics
  const answeredCount = useMemo(() => {
    return questions.filter((q) => isQuestionAnswered(q)).length;
  }, [questions, isQuestionAnswered]);

  const flaggedCount = useMemo(() => {
    return questions.filter((q) => Boolean(flaggedQuestions[q.id])).length;
  }, [questions, flaggedQuestions]);

  const unansweredCount = questions.length - answeredCount;

  // Format timer string MM:SS or HH:MM:SS
  const formattedTimer = useMemo(() => {
    if (secondsLeft === null) return 'Không giới hạn';
    const hrs = Math.floor(secondsLeft / 3600);
    const mins = Math.floor((secondsLeft % 3600) / 60);
    const secs = secondsLeft % 60;

    if (hrs > 0) {
      return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }, [secondsLeft]);

  const isTimerUrgent = secondsLeft !== null && secondsLeft < 300; // Còn dưới 5 phút

  // Bắt sự kiện Mũi tên quay về trang trước (Back) và Mũi tên chuyển qua trang sau (Forward) của trình duyệt
  useEffect(() => {
    if (!examData) return;

    // Thiết lập History Trap:
    // 1. replaceState current
    // 2. pushState forward
    // 3. back() về current để cả 2 nút Back và Forward trên trình duyệt đều sáng (enabled)
    try {
      isTrapInitializingRef.current = true;
      window.history.replaceState({ examRoom: true, step: 'current' }, '');
      window.history.pushState({ examRoom: true, step: 'forward' }, '');
      window.history.back();
    } catch {
      isTrapInitializingRef.current = false;
    }

    const rearmForwardTrap = () => {
      try {
        isTrapInitializingRef.current = true;
        window.history.pushState({ examRoom: true, step: 'forward' }, '');
        window.history.back();
      } catch {
        isTrapInitializingRef.current = false;
      }
    };

    const handlePopState = (e: PopStateEvent) => {
      // Bỏ qua popstate sinh ra bởi history.back() khi thiết lập bẫy
      if (isTrapInitializingRef.current) {
        isTrapInitializingRef.current = false;
        return;
      }

      // Bỏ qua popstate khi lùi từ bẫy Forward về trang làm bài hiện tại
      if (isIgnoringNextPopRef.current) {
        isIgnoringNextPopRef.current = false;
        return;
      }

      if (isLeavingConfirmedRef.current || isSubmittingRef.current) {
        return;
      }

      const state = e.state as { examRoom?: boolean; step?: string } | null;

      // 1. NGƯỜI DÙNG BẤM MŨI TÊN CHUYỂN QUA TRANG SAU (Browser Forward arrow →)
      if (state && state.step === 'forward') {
        // Đánh dấu bỏ qua sự kiện popstate sinh ra bởi history.back() dưới đây
        isIgnoringNextPopRef.current = true;
        window.history.back();
        // Đảm bảo đóng ExitModal và chỉ hiển thị SubmitModal
        setShowExitModal(false);
        setShowSubmitModal(true);
        return;
      }

      // 2. NGƯỜI DÙNG BẤM MŨI TÊN QUAY VỀ TRANG TRƯỚC (Browser Back arrow ←)
      // Giữ người dùng lại ở phòng thi hiện tại
      window.history.pushState({ examRoom: true, step: 'current' }, '');
      if (rearmTimeoutRef.current) {
        clearTimeout(rearmTimeoutRef.current);
      }
      rearmTimeoutRef.current = setTimeout(() => {
        rearmForwardTrap();
      }, 60);
      // Đảm bảo đóng SubmitModal và chỉ hiển thị ExitModal
      setShowSubmitModal(false);
      setShowExitModal(true);
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      if (rearmTimeoutRef.current) {
        clearTimeout(rearmTimeoutRef.current);
        rearmTimeoutRef.current = null;
      }
    };
  }, [examData]);

  // Bắt các liên kết điều hướng nội bộ (Navbar, Breadcrumbs...) để hiển thị Modal Rời bài thi
  useEffect(() => {
    const handleDocumentClick = (e: MouseEvent) => {
      if (isLeavingConfirmedRef.current || isSubmittingRef.current) return;

      const anchor = (e.target as HTMLElement).closest('a');
      if (!anchor) return;

      const href = anchor.getAttribute('href');
      if (!href || href.startsWith('#') || href.startsWith('javascript:') || anchor.target === '_blank') {
        return;
      }

      // Nếu click vào liên kết dẫn ra khỏi phòng thi
      const currentPath = window.location.pathname;
      if (href !== currentPath) {
        e.preventDefault();
        e.stopPropagation();
        pendingNavigationUrlRef.current = href;
        setShowExitModal(true);
      }
    };

    document.addEventListener('click', handleDocumentClick, true);
    return () => {
      document.removeEventListener('click', handleDocumentClick, true);
    };
  }, []);

  // Cảnh báo khi reload hoặc đóng tab trình duyệt
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!isLeavingConfirmedRef.current && !isSubmittingRef.current) {
        e.preventDefault();
        e.returnValue = '';
        return '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, []);

  // Loading state
  if (isLoading) {
    return (
      <div className="tku-exam-page">
        <Navbar />
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '60vh', padding: 24 }}>
          <Loader2 className="tku-learning-spinner" size={44} style={{ color: '#1d68f2', marginBottom: 16 }} />
          <h3 style={{ fontSize: 18, fontWeight: 700, margin: 0, color: '#0f172a' }}>
            Đang chuẩn bị đề thi trực tuyến...
          </h3>
          <p style={{ color: '#64748b', fontSize: 14, marginTop: 6 }}>
            Hệ thống đang tải câu hỏi và thiết lập phòng thi học thuật TKU.
          </p>
        </div>
        <Footer />
      </div>
    );
  }

  // Error state
  if (errorMessage || !examData) {
    return (
      <div className="tku-exam-page">
        <Navbar />
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '60vh', padding: 24 }}>
          <div
            style={{
              maxWidth: 480,
              background: '#ffffff',
              borderRadius: 14,
              padding: 32,
              textAlign: 'center',
              boxShadow: '0 4px 20px rgba(0,0,0,0.06)',
              border: '1px solid #e2e8f0',
            }}
          >
            <div
              style={{
                width: 56,
                height: 56,
                borderRadius: '50%',
                background: '#fef2f2',
                color: '#ef4444',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 16px',
              }}
            >
              <AlertCircle size={32} />
            </div>
            <h2 style={{ fontSize: 20, fontWeight: 700, color: '#0f172a', margin: '0 0 8px' }}>
              Không thể vào phòng thi
            </h2>
            <p style={{ color: '#64748b', fontSize: 14, margin: '0 0 24px', lineHeight: 1.5 }}>
              {errorMessage || 'Đề thi không tồn tại hoặc bạn chưa được cấp quyền truy cập.'}
            </p>
            <Link
              to={courseId ? `/courses/${courseId}/learn` : '/courses'}
              className="tku-exam-back-btn"
              style={{ display: 'inline-flex', padding: '10px 20px', background: '#1d68f2', color: '#fff', border: 'none' }}
            >
              <ArrowLeft size={16} />
              <span>Quay lại phòng học</span>
            </Link>
          </div>
        </div>
        <Footer />
      </div>
    );
  }

  const { assessment } = examData;

  return (
    <div className="tku-exam-page">
      {/* 1. THANH ĐIỀU HƯỚNG CHÍNH CỦA HỆ THỐNG TKU */}
      <Navbar />

      {/* 2. KHU VỰC THI CHÍNH (ĐỒNG BỘ TOÀN HỆ THỐNG TKU CONTAINER) */}
      <main className="tku-container tku-exam-container" style={{ flex: 1, paddingBottom: 60, paddingTop: 20 }}>
        {/* BANNER THÔNG TIN PHÒNG THI & ĐIỀU HƯỚNG HỌC THUẬT */}
        <div className="tku-exam-room-header">
          {/* Hàng điều hướng trên: Breadcrumbs */}
          <div className="tku-exam-room-top-nav">
            <nav className="tku-exam-breadcrumbs" aria-label="Đường dẫn điều hướng bài học">
              <Link to="/courses" className="tku-exam-breadcrumb-link">
                Khóa học
              </Link>
              <ChevronRight size={13} className="tku-exam-breadcrumb-sep" />
              <Link
                to={`/courses/${courseId}/learn`}
                className="tku-exam-breadcrumb-link"
                title={assessment.courseTitle}
              >
                {assessment.courseTitle}
              </Link>
              {assessment.lessonTitle && (
                <>
                  <ChevronRight size={13} className="tku-exam-breadcrumb-sep" />
                  <span className="tku-exam-breadcrumb-lesson" title={assessment.lessonTitle}>
                    {assessment.lessonTitle}
                  </span>
                </>
              )}
              <ChevronRight size={13} className="tku-exam-breadcrumb-sep" />
              <span className="tku-exam-breadcrumb-current">Phòng làm bài</span>
            </nav>
          </div>

          {/* Card thông tin bài thi & Đồng hồ / Nộp bài */}
          <div className="tku-exam-room-card">
            <div className="tku-exam-room-card__left">
              <div className="tku-exam-room-card__title-row">
                <h1 className="tku-exam-room-card__title">{assessment.title}</h1>
                <span className="tku-exam-room-badge tku-exam-room-badge--attempt">
                  Lần thi số {assessment.attemptNumber}
                </span>
                <div
                  className="tku-exam-autosave-badge"
                  title="Hệ thống tự động lưu nháp lên máy chủ mỗi 20 giây và ngay khi bạn chọn đáp án"
                >
                  <span className="tku-exam-autosave-dot" />
                  <span>
                    {isSyncingDraft
                      ? 'Đang đồng bộ máy chủ...'
                      : lastSavedTime
                        ? `Đã lưu máy chủ (${lastSavedTime})`
                        : 'Tự động lưu máy chủ'}
                  </span>
                </div>
              </div>

              <div className="tku-exam-room-card__meta">
                <span className="tku-exam-room-meta-item">
                  <BookOpen size={14} />
                  <span>{assessment.lessonTitle || assessment.courseTitle}</span>
                </span>
                <span className="tku-exam-room-meta-sep">•</span>
                <span className="tku-exam-room-meta-item">
                  <HelpCircle size={14} />
                  <span>{questions.length} câu trắc nghiệm</span>
                </span>
                {assessment.durationMinutes ? (
                  <>
                    <span className="tku-exam-room-meta-sep">•</span>
                    <span className="tku-exam-room-meta-item">
                      <Clock size={14} />
                      <span>Thời lượng: {assessment.durationMinutes} phút</span>
                    </span>
                  </>
                ) : null}
              </div>
            </div>

            <div className="tku-exam-room-card__right">
              <button
                type="button"
                className="tku-exam-back-btn"
                onClick={() => setShowChemistryRef(true)}
                title="Tra cứu nhanh Bảng tuần hoàn, Dãy điện hóa & Bảng tính tan ngay trong phòng thi"
              >
                <FlaskConical size={14} />
                <span>Sổ tay Hóa học</span>
              </button>

              {/* Widget đồng hồ đếm ngược */}
              <div
                className={`tku-exam-timer-widget ${isTimerUrgent ? 'tku-exam-timer-widget--urgent' : ''}`}
                title="Thời gian làm bài còn lại"
              >
                <div className="tku-exam-timer-widget__label">
                  <Clock size={13} />
                  <span>Thời gian còn lại</span>
                </div>
                <div className="tku-exam-timer-widget__val">
                  {formattedTimer}
                </div>
              </div>
            </div>
          </div>

          {assessment.enableAntiCheat && (
            <div
              className={`tku-exam-anticheat-banner ${
                tabSwitchCount > 0 || fullscreenExitCount > 0 ? 'is-warned' : ''
              }`}
            >
              <div className="tku-exam-anticheat-banner__info">
                {tabSwitchCount > 0 || fullscreenExitCount > 0 ? (
                  <ShieldAlert size={16} className="tku-exam-anticheat-banner__icon" />
                ) : (
                  <ShieldCheck size={16} className="tku-exam-anticheat-banner__icon" />
                )}
                <span>
                  Chế độ giám sát thi đang bật:
                  {tabSwitchCount > 0 || fullscreenExitCount > 0
                    ? ` Đã ghi nhận ${tabSwitchCount} lần chuyển tab • ${fullscreenExitCount} lần thoát toàn màn hình.`
                    : ' Vui lòng không chuyển sang tab/cửa sổ khác trong suốt thời gian làm bài.'}
                </span>
              </div>

              {!isFullscreenActive && (
                <button
                  type="button"
                  onClick={() => void handleEnterFullscreen()}
                  className="tku-exam-fullscreen-btn"
                >
                  <Maximize2 size={13} />
                  <span>Bật chế độ toàn màn hình</span>
                </button>
              )}
            </div>
          )}
        </div>

        <div className="tku-exam-layout">
          {/* CỘT TRÁI: CÂU HỎI HIỆN TẠI VÀ CÁC LỰA CHỌN TRẢ LỜI */}
          <div className="tku-exam-main-col">
            {currentQuestion ? (
              <div className="tku-question-card">
                <div className="tku-question-card__header">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span className="tku-question-card__badge">
                      Câu {currentIndex + 1} / {questions.length}
                    </span>
                    <span className="tku-question-card__score-tag">
                      {currentQuestion.score ? `${currentQuestion.score} điểm` : 'Trắc nghiệm'}
                    </span>
                  </div>

                  {/* Nút Đánh dấu câu hỏi cần xem lại */}
                  <button
                    type="button"
                    className={`tku-question-card__flag-btn ${
                      flaggedQuestions[currentQuestion.id] ? 'is-flagged' : ''
                    }`}
                    onClick={() => handleToggleFlag(currentQuestion.id)}
                    title="Đánh dấu câu hỏi này để xem lại trước khi nộp bài"
                  >
                    <Flag size={14} />
                    <span>
                      {flaggedQuestions[currentQuestion.id] ? 'Đã đánh dấu xem lại' : 'Đánh dấu xem lại'}
                    </span>
                  </button>
                </div>

                {/* Nội dung câu hỏi */}
                <div className="tku-question-card__content">
                  <MathText content={currentQuestion.content} />
                  {currentQuestion.imageUrl && (
                    <div className="tku-question-media-wrap">
                      <img
                        src={currentQuestion.imageUrl}
                        alt={`Hình minh họa câu ${currentIndex + 1}`}
                        className="tku-question-media-img"
                      />
                    </div>
                  )}
                </div>

                {/* Vùng trả lời theo đúng loại câu hỏi: Tự luận (TEXT), Nhiều lựa chọn (MULTIPLE_CHOICE) hoặc Trắc nghiệm 1 đáp án */}
                {currentQuestion.type === 'TEXT' ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <label
                      htmlFor={`essay-input-${currentQuestion.id}`}
                      style={{ fontSize: 13, fontWeight: 600, color: '#475569' }}
                    >
                      Câu trả lời tự luận của bạn:
                    </label>
                    <textarea
                      id={`essay-input-${currentQuestion.id}`}
                      rows={6}
                      value={textAnswers[currentQuestion.id] || ''}
                      onChange={(e) => handleTextAnswerChange(currentQuestion.id, e.target.value)}
                      placeholder="Nhập chi tiết lời giải hoặc câu trả lời của bạn vào đây..."
                      style={{
                        width: '100%',
                        padding: '12px 14px',
                        borderRadius: 10,
                        border: '1.5px solid #cbd5e1',
                        fontSize: 14.5,
                        lineHeight: 1.6,
                        color: '#0f172a',
                        background: '#f8fafc',
                        resize: 'vertical',
                        outline: 'none',
                        fontFamily: 'inherit',
                      }}
                    />

                    {/* Tải ảnh bài làm viết tay / giấy nháp */}
                    <div className="tku-essay-upload-box">
                      <input
                        ref={essayFileInputRef}
                        type="file"
                        accept="image/*"
                        capture="environment"
                        style={{ display: 'none' }}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          void handleUploadEssayImage(currentQuestion.id, file);
                        }}
                      />

                      <div className="tku-essay-upload-head">
                        <span className="tku-essay-upload-title">
                          <Camera size={15} />
                          <span>Đính kèm ảnh chụp giấy làm bài / lời giải viết tay (tối đa 10MB):</span>
                        </span>
                        <button
                          type="button"
                          className="tku-essay-upload-btn"
                          disabled={uploadingImageQuestionId === currentQuestion.id}
                          onClick={() => essayFileInputRef.current?.click()}
                        >
                          {uploadingImageQuestionId === currentQuestion.id ? (
                            <>
                              <Loader2 size={14} className="tku-exam-spinner" />
                              <span>Đang tải ảnh lên...</span>
                            </>
                          ) : (
                            <>
                              <ImagePlus size={14} />
                              <span>
                                {imageAnswers[currentQuestion.id]
                                  ? 'Thay đổi ảnh bài làm'
                                  : 'Chụp / Tải ảnh bài làm'}
                              </span>
                            </>
                          )}
                        </button>
                      </div>

                      {safeEssayImageUrl && (
                        <div className="tku-essay-preview-wrap">
                          <img
                            src={safeEssayImageUrl}
                            alt={`Bài làm tự luận câu ${currentIndex + 1}`}
                            className="tku-essay-preview-img"
                          />
                          <div className="tku-essay-preview-actions">
                            <a
                              href={safeEssayImageUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="tku-essay-upload-btn"
                            >
                              <ExternalLink size={13} />
                              <span>Xem ảnh cỡ lớn</span>
                            </a>
                            <button
                              type="button"
                              className="tku-essay-remove-btn"
                              onClick={() => handleRemoveEssayImage(currentQuestion.id)}
                            >
                              <Trash2 size={13} />
                              <span>Xóa ảnh</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ) : currentQuestion.type === 'MULTIPLE_CHOICE' ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <span style={{ fontSize: 12.5, fontWeight: 600, color: '#1d68f2' }}>
                      Câu hỏi nhiều lựa chọn (có thể chọn nhiều đáp án đúng)
                    </span>
                    <div className="tku-choice-list" role="group" aria-label="Các phương án trả lời nhiều lựa chọn">
                      {currentQuestion.options.map((option, optIdx) => {
                        const isSelected = (multiAnswers[currentQuestion.id] || []).includes(option.id);
                        const letter = OPTION_LETTERS[optIdx] || String(optIdx + 1);

                        return (
                          <div
                            key={option.id}
                            role="checkbox"
                            aria-checked={isSelected}
                            tabIndex={0}
                            className={`tku-choice-item ${isSelected ? 'is-selected' : ''}`}
                            onClick={() => handleToggleMultiOption(currentQuestion.id, option.id)}
                            onKeyDown={(e) => {
                              if (e.key === ' ' || e.key === 'Enter') {
                                e.preventDefault();
                                handleToggleMultiOption(currentQuestion.id, option.id);
                              }
                            }}
                          >
                            <span
                              className="tku-choice-letter"
                              style={{ borderRadius: 6 }}
                            >
                              {isSelected ? '✓' : letter}
                            </span>
                            <span className="tku-choice-text">
                              <MathText content={option.content} />
                              {option.imageUrl && (
                                <img
                                  src={option.imageUrl}
                                  alt={`Minh họa đáp án ${letter}`}
                                  className="tku-option-media-img"
                                />
                              )}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="tku-choice-list" role="radiogroup" aria-label="Các phương án trả lời">
                    {currentQuestion.options.map((option, optIdx) => {
                      const isSelected = selectedAnswers[currentQuestion.id] === option.id;
                      const letter = OPTION_LETTERS[optIdx] || String(optIdx + 1);

                      return (
                        <div
                          key={option.id}
                          role="radio"
                          aria-checked={isSelected}
                          tabIndex={0}
                          className={`tku-choice-item ${isSelected ? 'is-selected' : ''}`}
                          onClick={() => handleSelectOption(currentQuestion.id, option.id)}
                          onKeyDown={(e) => {
                            if (e.key === ' ' || e.key === 'Enter') {
                              e.preventDefault();
                              handleSelectOption(currentQuestion.id, option.id);
                            }
                          }}
                        >
                          <span className="tku-choice-letter">{letter}</span>
                          <span className="tku-choice-text">
                            <MathText content={option.content} />
                            {option.imageUrl && (
                              <img
                                src={option.imageUrl}
                                alt={`Minh họa đáp án ${letter}`}
                                className="tku-option-media-img"
                              />
                            )}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Thanh điều hướng: Câu trước & Câu tiếp theo */}
                <div className="tku-question-nav-bar" style={{ marginTop: 28, paddingTop: 16, borderTop: '1px solid #f1f5f9' }}>
                  <button
                    type="button"
                    className="tku-exam-back-btn"
                    disabled={currentIndex === 0}
                    onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
                    style={{ opacity: currentIndex === 0 ? 0.4 : 1, cursor: currentIndex === 0 ? 'not-allowed' : 'pointer' }}
                  >
                    <ArrowLeft size={16} />
                    <span>Câu trước</span>
                  </button>

                  <div style={{ display: 'flex', gap: 10 }}>
                    {currentIndex < questions.length - 1 ? (
                      <button
                        type="button"
                        className="tku-exam-submit-header-btn"
                        onClick={() => setCurrentIndex((prev) => Math.min(questions.length - 1, prev + 1))}
                      >
                        <span>Câu tiếp theo</span>
                        <ArrowRight size={16} />
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="tku-exam-submit-header-btn"
                        onClick={() => setShowSubmitModal(true)}
                        style={{ background: '#10b981' }}
                      >
                        <Send size={15} />
                        <span>Nộp bài thi</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="tku-question-card" style={{ textAlign: 'center', padding: 40 }}>
                <p>Không tìm thấy nội dung câu hỏi.</p>
              </div>
            )}
          </div>

          {/* CỘT PHẢI: QUESTION PALETTE BẢNG TRUY CẬP NHANH CÂU HỎI */}
          <aside className="tku-exam-side-col">
            <div className="tku-palette-card">
              <h2 className="tku-palette-title">
                <span>Bảng câu hỏi ({questions.length})</span>
              </h2>

              {/* Chú giải trạng thái */}
              <div className="tku-palette-stats">
                <span className="tku-palette-stat-badge">
                  <span className="tku-palette-stat-dot tku-palette-stat-dot--done" />
                  <span>Đã làm ({answeredCount})</span>
                </span>
                <span className="tku-palette-stat-badge">
                  <span className="tku-palette-stat-dot tku-palette-stat-dot--todo" />
                  <span>Chưa làm ({unansweredCount})</span>
                </span>
                {flaggedCount > 0 && (
                  <span className="tku-palette-stat-badge">
                    <span className="tku-palette-stat-dot tku-palette-stat-dot--flag" />
                    <span>Xem lại ({flaggedCount})</span>
                  </span>
                )}
              </div>

              {/* Lưới nút các số câu hỏi (1, 2, 3...) */}
              <div className="tku-palette-grid">
                {questions.map((q, idx) => {
                  const isAnswered = isQuestionAnswered(q);
                  const isCurrent = idx === currentIndex;
                  const isFlagged = Boolean(flaggedQuestions[q.id]);

                  return (
                    <button
                      key={q.id}
                      type="button"
                      className={`tku-palette-num-btn ${isAnswered ? 'is-answered' : ''} ${
                        isCurrent ? 'is-current' : ''
                      } ${isFlagged ? 'is-flagged' : ''}`}
                      onClick={() => setCurrentIndex(idx)}
                      title={`Câu ${idx + 1}${isAnswered ? ' - Đã làm' : ' - Chưa làm'}${
                        isFlagged ? ' (Đã đánh dấu)' : ''
                      }`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
            </div>
          </aside>
        </div>
      </main>

      {/* 2. MODAL XÁC NHẬN RỜI PHÒNG THI */}
      {!showSubmitModal && showExitModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="tku-exam-modal-overlay"
          onClick={handleCloseExitModal}
        >
          <div
            className="tku-exam-modal-card"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="tku-exam-modal-header">
              <div className="tku-exam-modal-header__main">
                <div className="tku-exam-modal-header__icon tku-exam-modal-header__icon--warning">
                  <LogOut size={22} />
                </div>
                <div className="tku-exam-modal-header__text">
                  <h3 className="tku-exam-modal-title">Bạn có chắc chắn rời khỏi bài thi?</h3>
                  <p className="tku-exam-modal-subtitle" title={assessment.title}>
                    {assessment.title}
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="tku-exam-modal-close-btn"
                onClick={handleCloseExitModal}
                title="Đóng cửa sổ"
                aria-label="Đóng cửa sổ"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="tku-exam-modal-body">
              {/* Thống kê tiến độ hiện tại */}
              <div className="tku-exam-modal-stats-grid">
                <div>
                  <div className="tku-exam-modal-stat-value">{questions.length}</div>
                  <div className="tku-exam-modal-stat-label">Tổng số câu</div>
                </div>
                <div>
                  <div className="tku-exam-modal-stat-value" style={{ color: '#10b981' }}>
                    {answeredCount}
                  </div>
                  <div className="tku-exam-modal-stat-label">Đã trả lời</div>
                </div>
                <div>
                  <div
                    className="tku-exam-modal-stat-value"
                    style={{ color: unansweredCount > 0 ? '#ea580c' : '#64748b' }}
                  >
                    {unansweredCount}
                  </div>
                  <div className="tku-exam-modal-stat-label">Chưa làm</div>
                </div>
              </div>

              {/* Thông báo quy định học thuật khi rời phòng thi */}
              <div className="tku-exam-modal-notice">
                <h4 className="tku-exam-modal-notice-title">
                  <AlertTriangle size={16} />
                  <span>Lưu ý quan trọng trước khi rời bài làm:</span>
                </h4>
                <ul className="tku-exam-modal-notice-list">
                  {secondsLeft !== null && (
                    <li>
                      <strong>Thời gian đếm ngược:</strong> Đồng hồ làm bài vẫn tiếp tục chạy (còn <strong>{formattedTimer}</strong>) và không tạm dừng khi bạn thoát ra ngoài.
                    </li>
                  )}
                  <li>
                    <strong>Tự động lưu nháp:</strong> Hệ thống đã lưu lại <strong>{answeredCount}/{questions.length}</strong> câu trả lời bạn đã chọn trên thiết bị này.
                  </li>
                  {unansweredCount > 0 ? (
                    <li>
                      Bạn vẫn còn <strong>{unansweredCount} câu hỏi chưa hoàn thành</strong>. Hãy quay lại tiếp tục làm bài trước khi hết giờ để được chấm điểm đầy đủ.
                    </li>
                  ) : (
                    <li>
                      Bạn đã hoàn thành đủ tất cả câu hỏi! Bạn nên bấm <strong>Nộp bài thi</strong> thay vì rời đi để được tính điểm ngay.
                    </li>
                  )}
                </ul>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="tku-exam-modal-footer">
              <button
                type="button"
                className="tku-exam-modal-btn tku-exam-modal-btn--danger-outline"
                onClick={handleConfirmExit}
              >
                <LogOut size={15} />
                <span>Rời phòng thi</span>
              </button>

              <button
                type="button"
                className="tku-exam-modal-btn tku-exam-modal-btn--primary"
                onClick={handleCloseExitModal}
              >
                <span>Ở lại làm tiếp</span>
                <ArrowRight size={15} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3. MODAL XÁC NHẬN NỘP BÀI THI */}
      {showSubmitModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="tku-exam-modal-overlay"
          onClick={() => !isSubmitting && setShowSubmitModal(false)}
        >
          <div
            className="tku-exam-modal-card"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="tku-exam-modal-header">
              <div className="tku-exam-modal-header__main">
                <div
                  className={`tku-exam-modal-header__icon ${
                    unansweredCount > 0
                      ? 'tku-exam-modal-header__icon--warning'
                      : 'tku-exam-modal-header__icon--success'
                  }`}
                >
                  {unansweredCount > 0 ? <AlertTriangle size={22} /> : <CheckCircle2 size={22} />}
                </div>
                <div className="tku-exam-modal-header__text">
                  <h3 className="tku-exam-modal-title">
                    {unansweredCount > 0 ? 'Chưa hoàn thành hết câu hỏi' : 'Xác nhận nộp bài thi'}
                  </h3>
                  <p className="tku-exam-modal-subtitle" title={assessment.title}>
                    {assessment.title}
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="tku-exam-modal-close-btn"
                onClick={() => !isSubmitting && setShowSubmitModal(false)}
                title="Đóng cửa sổ"
                aria-label="Đóng cửa sổ"
                disabled={isSubmitting}
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="tku-exam-modal-body">
              {/* Thống kê tiến độ */}
              <div className="tku-exam-modal-stats-grid">
                <div>
                  <div className="tku-exam-modal-stat-value">{questions.length}</div>
                  <div className="tku-exam-modal-stat-label">Tổng số câu</div>
                </div>
                <div>
                  <div className="tku-exam-modal-stat-value" style={{ color: '#10b981' }}>
                    {answeredCount}
                  </div>
                  <div className="tku-exam-modal-stat-label">Đã làm</div>
                </div>
                <div>
                  <div
                    className="tku-exam-modal-stat-value"
                    style={{ color: unansweredCount > 0 ? '#ef4444' : '#64748b' }}
                  >
                    {unansweredCount}
                  </div>
                  <div className="tku-exam-modal-stat-label">Chưa làm</div>
                </div>
              </div>

              {unansweredCount > 0 ? (
                <div
                  className="tku-exam-modal-notice"
                  style={{ background: '#fffbeb', borderColor: '#fef3c7' }}
                >
                  <p style={{ margin: 0, fontSize: 13, color: '#92400e', lineHeight: 1.5 }}>
                    ⚠️ Bạn vẫn còn <strong>{unansweredCount}</strong> câu hỏi chưa trả lời. Bạn có chắc chắn muốn nộp bài ngay bây giờ để hệ thống tính điểm?
                  </p>
                </div>
              ) : (
                <div
                  className="tku-exam-modal-notice"
                  style={{ background: '#ecfdf5', borderColor: '#d1fae5' }}
                >
                  <p style={{ margin: 0, fontSize: 13, color: '#065f46', lineHeight: 1.5 }}>
                    ✅ Bạn đã trả lời đầy đủ tất cả các câu hỏi. Bấm xác nhận để nộp bài và xem điểm số cùng lời giải chi tiết.
                  </p>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="tku-exam-modal-footer">
              <button
                type="button"
                className="tku-exam-modal-btn tku-exam-modal-btn--secondary"
                onClick={() => setShowSubmitModal(false)}
                disabled={isSubmitting}
              >
                Tiếp tục làm bài
              </button>
              <button
                type="button"
                className="tku-exam-modal-btn tku-exam-modal-btn--success"
                onClick={() => handleSubmitExam(false)}
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <Loader2 size={16} className="tku-learning-spinner" />
                ) : (
                  <Send size={15} />
                )}
                <span>Xác nhận nộp bài</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <ChemistryReferenceModal
        isOpen={showChemistryRef}
        onClose={() => setShowChemistryRef(false)}
      />

      {/* 4. FOOTER HỆ THỐNG */}
      <Footer />
    </div>
  );
};

export default CourseExamRoomPage;
