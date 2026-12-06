import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import {
  Users,
  TrendingUp,
  BookOpen,
  CheckCircle2,
  Calendar,
  Award,
  Clock,
  AlertCircle,
  ChevronDown,
  Loader2,
  Mail,
  FileCheck2,
  PlayCircle,
  Save,
  ShieldCheck,
  Sparkles,
  MessageSquare,
  HelpCircle,
  FileText,
  Phone,
  RotateCcw,
  ArrowLeft,
  X,
} from 'lucide-react';
import {
  lecturerService,
  type TeacherEvaluationItem,
} from '../../services/lecturer.service';
import { toast } from '../../context/toastService';
import { CustomSelect, type CustomSelectOption } from '../../components/common/CustomSelect';
import { TeacherEvaluationFeed } from '../../components/common/TeacherEvaluationFeed';
import { useStudentMonitoringContext } from './LecturerStudentMonitoringLayout';
import './lecturerStudentProgress.css';

const QUICK_NOTE_TEMPLATES = [
  {
    id: 'good-progress',
    label: 'Tiếp thu tốt',
    text: 'Tiếp thu bài giảng rất tốt, tích cực hoàn thành bài tập đúng hạn.',
  },
  {
    id: 'pace-reminder',
    label: 'Nhắc nhở tiến độ',
    text: 'Cần tăng tốc độ hoàn thành các bài học còn lại trước ngày thi học phần.',
  },
  {
    id: 'practice-needed',
    label: 'Cần cải thiện thực hành',
    text: 'Điểm bài tập lý thuyết đạt khá, cần luyện tập thêm phần thực hành.',
  },
  {
    id: 'completed-praise',
    label: 'Khen ngợi hoàn thành',
    text: 'Đã hoàn thành toàn bộ chương trình môn học xuất sắc.',
  },
] as const;

export const LecturerStudentProgressPage: React.FC = () => {
  const { id: paramStudentId } = useParams<{ id?: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const queryCourseId = searchParams.get('courseId') || '';

  const {
    courses,
    isLoadingCourses,
    studentsCache,
    setStudentsCache,
    progressCache,
    setProgressCache,
  } = useStudentMonitoringContext();
  const [failedStudentsCourses, setFailedStudentsCourses] = useState<Set<string>>(
    () => new Set(),
  );
  const [failedProgressKeys, setFailedProgressKeys] = useState<Set<string>>(
    () => new Set(),
  );

  // Sync first course into URL once courses arrive
  useEffect(() => {
    if (isLoadingCourses || courses.length === 0) return;
    if (!queryCourseId || queryCourseId === 'ALL') {
      setSearchParams(
        (prev) => {
          const updated = new URLSearchParams(prev);
          updated.set('courseId', courses[0].id);
          return updated;
        },
        { replace: true },
      );
    }
  }, [courses, isLoadingCourses, queryCourseId, setSearchParams]);

  // Active course ID
  const activeCourseId = useMemo(() => {
    if (queryCourseId && queryCourseId !== 'ALL') return queryCourseId;
    return courses.length > 0 ? courses[0].id : '';
  }, [queryCourseId, courses]);

  const cachedStudentsEntry = activeCourseId ? studentsCache[activeCourseId] : undefined;
  const students = useMemo(
    () => cachedStudentsEntry?.students || [],
    [cachedStudentsEntry],
  );

  // Options for custom selects
  const courseOptions = useMemo<CustomSelectOption[]>(() => {
    return courses.map((c) => ({
      value: c.id,
      label: `${c.title} (${c.studentCount} học sinh)`,
    }));
  }, [courses]);

  const studentOptions = useMemo<CustomSelectOption[]>(() => {
    if (students.length === 0) {
      return [{ value: '', label: '(Không có học sinh trong khóa này)' }];
    }
    return students.map((s) => ({
      value: s.id,
      label: `${s.fullName} — ${s.email} (${s.progressPercent}% hoàn thành)`,
    }));
  }, [students]);

  // Tab & Accordion states
  const [activeTab, setActiveTab] = useState<
    'CURRICULUM' | 'ASSESSMENTS' | 'NOTES'
  >('CURRICULUM');
  const [expandedChapters, setExpandedChapters] = useState<
    Record<string, boolean>
  >({});

  // Note state
  const currentSelectionKey = `${paramStudentId || ''}_${activeCourseId}`;
  const [prevSelectionKey, setPrevSelectionKey] = useState<string>(currentSelectionKey);
  const [studentNote, setStudentNote] = useState<string>('');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [deletingNoteId, setDeletingNoteId] = useState<string | null>(null);
  const [isSavingNote, setIsSavingNote] = useState<boolean>(false);

  if (currentSelectionKey !== prevSelectionKey) {
    setPrevSelectionKey(currentSelectionKey);
    setStudentNote('');
    setEditingNoteId(null);
  }

  const isLoadingStudents = Boolean(
    activeCourseId &&
      !cachedStudentsEntry &&
      !failedStudentsCourses.has(activeCourseId),
  );

  const currentProgressKey =
    paramStudentId && activeCourseId
      ? `${paramStudentId}_${activeCourseId}`
      : '';

  // Directly derive progressData from persistent layout cache
  const progressData = currentProgressKey
    ? progressCache[currentProgressKey] || null
    : null;

  const isLoadingProgress = Boolean(
    paramStudentId &&
      activeCourseId &&
      !progressCache[currentProgressKey] &&
      !failedProgressKeys.has(currentProgressKey),
  );

  const isWaitingAutoSelectStudent =
    !paramStudentId &&
    (isLoadingCourses || isLoadingStudents || students.length > 0);

  const isPageLoading =
    isLoadingCourses ||
    isLoadingStudents ||
    isLoadingProgress ||
    isWaitingAutoSelectStudent;

  // Auto-select first student cleanly if none selected yet (instant when students already cached!)
  useEffect(() => {
    if (!paramStudentId && activeCourseId && students.length > 0) {
      navigate(
        `/lecturer/students/${students[0].id}/progress?courseId=${activeCourseId}`,
        { replace: true },
      );
    }
  }, [paramStudentId, activeCourseId, students, navigate]);

  // 2. Load students list when activeCourseId changes and not cached yet
  useEffect(() => {
    if (
      !activeCourseId ||
      studentsCache[activeCourseId] ||
      failedStudentsCourses.has(activeCourseId)
    ) {
      return;
    }
    let isMounted = true;

    lecturerService
      .getMonitoredStudents(activeCourseId)
      .then((res) => {
        if (!isMounted) return;
        setStudentsCache((prev) => ({
          ...prev,
          [activeCourseId]: {
            summary: res.summary,
            students: res.students || [],
          },
        }));
      })
      .catch(() => {
        if (!isMounted) return;
        setFailedStudentsCourses((prev) => new Set(prev).add(activeCourseId));
        toast.error('Không thể tải danh sách học sinh của khóa học');
      });

    return () => {
      isMounted = false;
    };
  }, [activeCourseId, studentsCache, failedStudentsCourses, setStudentsCache]);

  // 3. Load progress detail when paramStudentId and activeCourseId are available
  useEffect(() => {
    if (!paramStudentId || !activeCourseId) return;
    let isMounted = true;
    const cacheKey = `${paramStudentId}_${activeCourseId}`;

    // If already cached or failed in this session, avoid duplicate fetch
    if (progressCache[cacheKey] || failedProgressKeys.has(cacheKey)) return;

    lecturerService
      .getStudentProgress(paramStudentId, activeCourseId)
      .then((data) => {
        if (!isMounted) return;
        if (data) {
          setProgressCache((prev) => ({ ...prev, [cacheKey]: data }));
        }

        // Auto expand all chapters by default
        if (data?.chapters) {
          const map: Record<string, boolean> = {};
          data.chapters.forEach((ch) => {
            map[ch.id] = true;
          });
          setExpandedChapters(map);
        }
      })
      .catch((err) => {
        if (!isMounted) return;
        setFailedProgressKeys((prev) => new Set(prev).add(cacheKey));
        toast.error(err.message || 'Không thể tải tiến độ học tập của học sinh');
      });

    return () => {
      isMounted = false;
    };
  }, [paramStudentId, activeCourseId, progressCache, failedProgressKeys, setProgressCache]);

  const handleSelectCourse = useCallback(
    (newCourseId: string) => {
      setSearchParams(
        (prev) => {
          const updated = new URLSearchParams(prev);
          updated.set('courseId', newCourseId);
          return updated;
        },
        { replace: true },
      );
      // Reset student selection to let the effect select the first student in the new course
      navigate(`/lecturer/students/progress?courseId=${newCourseId}`);
    },
    [navigate, setSearchParams],
  );

  const handleSelectStudent = useCallback(
    (newStudentId: string) => {
      if (!newStudentId) return;
      navigate(
        `/lecturer/students/${newStudentId}/progress?courseId=${activeCourseId}`,
      );
    },
    [navigate, activeCourseId],
  );

  const toggleChapter = useCallback((chapterId: string) => {
    setExpandedChapters((prev) => ({
      ...prev,
      [chapterId]: !prev[chapterId],
    }));
  }, []);

  const handleSaveNote = useCallback(async () => {
    if (!paramStudentId || !activeCourseId) return;
    if (!studentNote.trim()) {
      toast.warning('Vui lòng nhập nội dung nhận xét cho học sinh.');
      return;
    }

    setIsSavingNote(true);
    const cacheKey = `${paramStudentId}_${activeCourseId}`;
    const isEditing = Boolean(editingNoteId);
    try {
      const res = await lecturerService.saveStudentProgressNote(
        paramStudentId,
        activeCourseId,
        studentNote,
        editingNoteId || undefined,
      );
      setStudentNote('');
      setEditingNoteId(null);
      setProgressCache((prev) => {
        const existing = prev[cacheKey];
        if (!existing) return prev;
        return {
          ...prev,
          [cacheKey]: {
            ...existing,
            teacherNote: res.teacherNote,
            teacherEvaluations: res.teacherEvaluations,
          },
        };
      });
      toast.success(
        isEditing
          ? 'Đã cập nhật nhận xét và thông báo cho học sinh!'
          : 'Đã lưu nhận xét và gửi thông báo tới học sinh!',
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Không thể lưu nhận xét học sinh.',
      );
    } finally {
      setIsSavingNote(false);
    }
  }, [paramStudentId, activeCourseId, studentNote, editingNoteId, setProgressCache]);

  const handleEditEvaluation = useCallback((item: TeacherEvaluationItem) => {
    setEditingNoteId(item.id);
    setStudentNote(item.content);
  }, []);

  const handleCancelEditEvaluation = useCallback(() => {
    setEditingNoteId(null);
    setStudentNote('');
  }, []);

  const handleDeleteEvaluation = useCallback(
    async (noteId: string) => {
      if (!paramStudentId || !activeCourseId) return;
      setDeletingNoteId(noteId);
      const cacheKey = `${paramStudentId}_${activeCourseId}`;
      try {
        const res = await lecturerService.deleteStudentProgressNote(
          paramStudentId,
          activeCourseId,
          noteId,
        );
        if (editingNoteId === noteId) {
          setEditingNoteId(null);
          setStudentNote('');
        }
        setProgressCache((prev) => {
          const existing = prev[cacheKey];
          if (!existing) return prev;
          return {
            ...prev,
            [cacheKey]: {
              ...existing,
              teacherNote: res.teacherNote,
              teacherEvaluations: res.teacherEvaluations,
            },
          };
        });
        toast.success('Đã xóa nhận xét.');
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : 'Không thể xóa nhận xét.',
        );
      } finally {
        setDeletingNoteId(null);
      }
    },
    [paramStudentId, activeCourseId, editingNoteId, setProgressCache],
  );

  const evaluations = useMemo(
    () => progressData?.teacherEvaluations ?? [],
    [progressData],
  );

  const appliedTemplateIds = useMemo(() => {
    const lineSet = new Set(
      studentNote
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
    );
    return new Set(
      QUICK_NOTE_TEMPLATES.filter(
        (tpl) => lineSet.has(tpl.text) || lineSet.has(`- ${tpl.text}`),
      ).map((tpl) => tpl.id),
    );
  }, [studentNote]);

  const handleToggleTemplate = useCallback((templateText: string) => {
    setStudentNote((prev) => {
      const lines = prev.split('\n');
      const hasTemplate = lines.some(
        (line) =>
          line.trim() === templateText || line.trim() === `- ${templateText}`,
      );
      if (hasTemplate) {
        return lines
          .filter(
            (line) =>
              line.trim() !== templateText &&
              line.trim() !== `- ${templateText}`,
          )
          .join('\n')
          .trim();
      }
      return prev.trim() ? `${prev.trimEnd()}\n${templateText}` : templateText;
    });
  }, []);

  const handleClearNoteDraft = useCallback(() => {
    setStudentNote('');
  }, []);

  // Compute initials for student avatar
  const studentInitials = useMemo(() => {
    const name = progressData?.student.fullName || '';
    if (!name) return 'SV';
    const clean = name.replace(/\s*\([^)]*\)/g, '').trim();
    const words = clean.split(/\s+/);
    if (words.length >= 2) {
      return (words[0][0] + words[words.length - 1][0]).toUpperCase();
    }
    return clean.slice(0, 2).toUpperCase() || 'SV';
  }, [progressData?.student.fullName]);

  return (
    <div className="tku-monitoring-panel">
      {/* 2. Course & Student Dual Selector Card */}
      <section className="tku-progress-selector-card">
        <div className="tku-progress-selector-header">
          <div className="tku-progress-selector-title">
            <div className="tku-progress-selector-title-icon">
              <BookOpen size={16} />
            </div>
            <div>
              <span>Chọn khóa học &amp; học sinh cần xem tiến độ</span>
              <p className="tku-progress-selector-sub">
                Theo dõi chi tiết bài giảng đã học, kết quả kiểm tra và nhận xét học vụ theo từng lớp
              </p>
            </div>
          </div>
          <button
            type="button"
            className="tku-progress-back-btn"
            onClick={() =>
              navigate(
                activeCourseId
                  ? `/lecturer/students?courseId=${encodeURIComponent(activeCourseId)}`
                  : '/lecturer/students',
              )
            }
          >
            <ArrowLeft size={14} />
            <span>Danh sách lớp</span>
          </button>
        </div>

        <div className="tku-progress-selector-grid">
          {/* Select Course */}
          <div className="tku-progress-select-field">
            <label className="tku-progress-select-label">
              <BookOpen size={13} />
              <span>Khóa học</span>
            </label>
            <CustomSelect
              value={activeCourseId}
              onChange={handleSelectCourse}
              options={courseOptions}
              icon={<BookOpen size={14} />}
              disabled={isLoadingCourses}
              ariaLabel="Chọn khóa học"
              className="tku-progress-custom-select"
            />
          </div>

          {/* Select Student */}
          <div className="tku-progress-select-field">
            <label className="tku-progress-select-label">
              <Users size={13} />
              <span>Học sinh trong khóa</span>
            </label>
            <CustomSelect
              value={paramStudentId || ''}
              onChange={handleSelectStudent}
              options={studentOptions}
              icon={<Users size={14} />}
              disabled={isLoadingStudents || students.length === 0}
              ariaLabel="Chọn học sinh trong khóa"
              className="tku-progress-custom-select"
            />
          </div>
        </div>
      </section>

      {/* 3. Main Content: Loading Spinner, Empty State, or Progress Data */}
      {isPageLoading ? (
        <div
          className="tku-lecturer-loading-wrapper"
          style={{ minHeight: '360px' }}
        >
          <Loader2 size={38} className="tku-lecturer-spin-icon" />
          <span>Đang tải dữ liệu tiến độ học tập của học sinh...</span>
        </div>
      ) : !progressData ? (
        <div className="tku-progress-empty-card">
          <div className="tku-progress-empty-icon">
            <HelpCircle size={32} />
          </div>
          <h2 className="tku-progress-empty-title">
            {students.length === 0
              ? 'Khóa học chưa có học sinh nào'
              : 'Chưa có học sinh được chọn'}
          </h2>
          <p className="tku-progress-empty-desc">
            {students.length === 0
              ? 'Khóa học này hiện tại chưa có học sinh nào ghi danh tham gia. Vui lòng chọn khóa học khác hoặc quay lại danh sách học sinh.'
              : 'Vui lòng chọn một học sinh ở thanh điều hướng phía trên để xem chi tiết tiến độ.'}
          </p>
          <button
            type="button"
            className="tku-hero-btn tku-hero-btn--primary"
            onClick={() => navigate('/lecturer/students')}
          >
            <ArrowLeft size={14} />
            <span>Quay lại danh sách học sinh</span>
          </button>
        </div>
      ) : (
        <>
          {/* Student Profile & Academic Progress Summary (Đồng bộ thiết kế thẻ học vụ TKU) */}
          <section className="tku-student-hero-card">
            <div className="tku-student-hero-top">
              <div className="tku-student-hero-left">
                <div className="tku-hero-avatar">
                  {progressData.student.avatarUrl ? (
                    <img
                      src={progressData.student.avatarUrl}
                      alt={progressData.student.fullName}
                      className="tku-hero-avatar-img"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <span>{studentInitials}</span>
                  )}
                </div>

                <div className="tku-hero-details">
                  <div className="tku-hero-name-row">
                    <h2 className="tku-hero-name">
                      {progressData.student.fullName}
                    </h2>
                    <span
                      className={`tku-status-badge ${
                        progressData.enrollment.learningStatus === 'COMPLETED'
                          ? 'tku-status-badge--completed'
                          : progressData.enrollment.learningStatus === 'ON_TRACK'
                            ? 'tku-status-badge--on-track'
                            : progressData.enrollment.learningStatus ===
                                'NEEDS_ATTENTION'
                              ? 'tku-status-badge--needs-attention'
                              : 'tku-status-badge--not-started'
                      }`}
                    >
                      {progressData.enrollment.learningStatus === 'COMPLETED' && (
                        <CheckCircle2 size={13} />
                      )}
                      {progressData.enrollment.learningStatus ===
                        'NEEDS_ATTENTION' && <AlertCircle size={13} />}
                      {progressData.enrollment.learningStatus === 'ON_TRACK' && (
                        <TrendingUp size={13} />
                      )}
                      {progressData.enrollment.learningStatus ===
                        'NOT_STARTED' && <Clock size={13} />}
                      <span>{progressData.enrollment.learningStatusText}</span>
                    </span>
                  </div>

                  {progressData.course?.title && (
                    <div className="tku-hero-course-row">
                      <span className="tku-hero-course-tag" title={progressData.course.title}>
                        <BookOpen size={13} />
                        <span>{progressData.course.title}</span>
                      </span>
                    </div>
                  )}

                  <div className="tku-hero-contacts">
                    <span className="tku-hero-contact-item">
                      <Mail size={13} />
                      <span>{progressData.student.email}</span>
                    </span>
                    {progressData.student.phoneNumber && (
                      <span className="tku-hero-contact-item">
                        <Phone size={13} />
                        <span>{progressData.student.phoneNumber}</span>
                      </span>
                    )}
                    <span className="tku-hero-contact-item">
                      <Calendar size={13} />
                      <span>Tham gia: {progressData.enrollment.enrolledAtText}</span>
                    </span>
                    {progressData.enrollment.completedAt && (
                      <span className="tku-hero-contact-item tku-hero-contact-item--completed">
                        <CheckCircle2 size={13} />
                        <span>
                          Hoàn thành: {new Date(progressData.enrollment.completedAt).toLocaleDateString('vi-VN')}
                        </span>
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Course Overall Progress Box */}
              <div className="tku-hero-progress-box">
                <div className="tku-hero-progress-header">
                  <span>Tiến độ chương trình</span>
                  <span
                    className={`tku-hero-progress-pct ${
                      progressData.enrollment.progressPercent >= 100
                        ? 'tku-hero-progress-pct--completed'
                        : ''
                    }`}
                  >
                    {progressData.enrollment.progressPercent}%
                  </span>
                </div>
                <div className="tku-hero-progress-bar">
                  <div
                    className={`tku-hero-progress-fill ${
                      progressData.enrollment.progressPercent >= 100
                        ? 'tku-hero-progress-fill--completed'
                        : ''
                    }`}
                    style={{
                      width: `${Math.min(100, Math.max(0, progressData.enrollment.progressPercent))}%`,
                    }}
                  />
                </div>
                <span className="tku-hero-progress-sub">
                  {progressData.enrollment.progressPercent >= 100
                    ? '✓ Đã hoàn thành toàn bộ khóa học'
                    : `Đạt ${progressData.enrollment.progressPercent}% lộ trình`}
                </span>
              </div>
            </div>

            {/* 4-Column Academic KPI Summary Grid (Đồng bộ trang Danh sách học sinh) */}
            <div className="tku-progress-kpi-grid">
              <div className="tku-progress-kpi-card" title="Tổng số bài giảng đã học xong">
                <div className="tku-progress-kpi-icon tku-progress-kpi-icon--lessons">
                  <FileText size={20} />
                </div>
                <div className="tku-progress-kpi-info">
                  <span className="tku-progress-kpi-lbl">Bài giảng đã học</span>
                  <span className="tku-progress-kpi-val">
                    {progressData.metrics?.completedLessons ?? 0}
                    <span className="tku-progress-kpi-sep">
                      /{progressData.metrics?.totalLessons ?? progressData.chapters.reduce((acc, ch) => acc + (ch.lessons?.length || 0), 0)}
                    </span>
                  </span>
                  <span className="tku-progress-kpi-sub">
                    {progressData.chapters.length} chương học phần
                  </span>
                </div>
              </div>

              <div className="tku-progress-kpi-card" title="Tổng số bài tập / đề thi đã nộp">
                <div className="tku-progress-kpi-icon tku-progress-kpi-icon--assessments">
                  <FileCheck2 size={20} />
                </div>
                <div className="tku-progress-kpi-info">
                  <span className="tku-progress-kpi-lbl">Bài tập &amp; Đề thi</span>
                  <span className="tku-progress-kpi-val">
                    {progressData.metrics?.submittedAssessments ?? 0}
                    <span className="tku-progress-kpi-sep">
                      /{progressData.metrics?.totalAssessments ?? progressData.assessments.length}
                    </span>
                  </span>
                  <span className="tku-progress-kpi-sub">Bài kiểm tra đã nộp</span>
                </div>
              </div>

              <div className="tku-progress-kpi-card" title="Điểm trung bình các bài kiểm tra">
                <div className="tku-progress-kpi-icon tku-progress-kpi-icon--score">
                  <Award size={20} />
                </div>
                <div className="tku-progress-kpi-info">
                  <span className="tku-progress-kpi-lbl">Điểm trung bình</span>
                  <span className="tku-progress-kpi-val">
                    {progressData.metrics?.averageScore !== null && progressData.metrics?.averageScore !== undefined
                      ? progressData.metrics.averageScore.toFixed(1)
                      : '—'}
                    {progressData.metrics?.averageScore !== null && progressData.metrics?.averageScore !== undefined && (
                      <span className="tku-progress-kpi-sep">/10</span>
                    )}
                  </span>
                  <span className="tku-progress-kpi-sub">
                    {progressData.metrics?.averageScore !== null && progressData.metrics?.averageScore !== undefined
                      ? 'Thang điểm 10 toàn khóa'
                      : 'Chưa có bài kiểm tra được chấm'}
                  </span>
                </div>
              </div>

              <div className="tku-progress-kpi-card" title="Tình trạng ghi nhận học tập hiện tại">
                <div
                  className={`tku-progress-kpi-icon ${
                    progressData.enrollment.learningStatus === 'COMPLETED'
                      ? 'tku-progress-kpi-icon--completed'
                      : progressData.enrollment.learningStatus === 'NEEDS_ATTENTION'
                        ? 'tku-progress-kpi-icon--danger'
                        : 'tku-progress-kpi-icon--lessons'
                  }`}
                >
                  {progressData.enrollment.learningStatus === 'COMPLETED' ? (
                    <CheckCircle2 size={20} />
                  ) : progressData.enrollment.learningStatus === 'NEEDS_ATTENTION' ? (
                    <AlertCircle size={20} />
                  ) : progressData.enrollment.learningStatus === 'ON_TRACK' ? (
                    <TrendingUp size={20} />
                  ) : (
                    <Clock size={20} />
                  )}
                </div>
                <div className="tku-progress-kpi-info">
                  <span className="tku-progress-kpi-lbl">Đánh giá học vụ</span>
                  <span className="tku-progress-kpi-val tku-progress-kpi-val--status">
                    {progressData.enrollment.learningStatusText}
                  </span>
                  <span className="tku-progress-kpi-sub">
                    {progressData.enrollment.completedAt
                      ? `Xong ngày ${new Date(progressData.enrollment.completedAt).toLocaleDateString('vi-VN')}`
                      : `Ghi danh ${progressData.enrollment.enrolledAtText}`}
                  </span>
                </div>
              </div>
            </div>
          </section>



          {/* Navigation Tabs (Curriculum vs Assessments vs Notes) */}
          <div className="tku-progress-content-tabs">
            <button
              type="button"
              className={`tku-progress-content-tab ${
                activeTab === 'CURRICULUM'
                  ? 'tku-progress-content-tab--active'
                  : ''
              }`}
              onClick={() => setActiveTab('CURRICULUM')}
            >
              <BookOpen size={16} />
              <span>Tiến độ giáo trình & bài học</span>
              <span className="tku-progress-tab-badge">
                {progressData.chapters.length} chương
              </span>
            </button>

            <button
              type="button"
              className={`tku-progress-content-tab ${
                activeTab === 'ASSESSMENTS'
                  ? 'tku-progress-content-tab--active'
                  : ''
              }`}
              onClick={() => setActiveTab('ASSESSMENTS')}
            >
              <FileCheck2 size={16} />
              <span>Kết quả bài tập & đề thi</span>
              <span className="tku-progress-tab-badge">
                {progressData.assessments.length} bài
              </span>
            </button>

            <button
              type="button"
              className={`tku-progress-content-tab ${
                activeTab === 'NOTES' ? 'tku-progress-content-tab--active' : ''
              }`}
              onClick={() => setActiveTab('NOTES')}
            >
              <MessageSquare size={16} />
              <span>Nhận xét &amp; Đánh giá</span>
              {evaluations.length > 0 && (
                <span className="tku-progress-tab-badge">
                  {evaluations.length}
                </span>
              )}
            </button>
          </div>

          {/* Tab 1: Curriculum & Lessons Breakdown */}
          {activeTab === 'CURRICULUM' && (
            <div className="tku-chapter-list">
              {progressData.chapters.length === 0 ? (
                <div className="tku-progress-empty-card">
                  <BookOpen size={32} style={{ color: '#94a3b8' }} />
                  <p className="tku-progress-empty-desc">
                    Khóa học này chưa có chương mục giáo trình nào.
                  </p>
                </div>
              ) : (
                progressData.chapters.map((chapter) => {
                  const isExpanded = Boolean(expandedChapters[chapter.id]);
                  const orderDisplay = chapter.sortOrder < 10 ? `0${chapter.sortOrder}` : chapter.sortOrder;
                  return (
                    <div key={chapter.id} className="tku-chapter-card">
                      <div
                        className="tku-chapter-header"
                        onClick={() => toggleChapter(chapter.id)}
                      >
                        <div className="tku-chapter-header-left">
                          <span className="tku-chapter-pill">
                            Chương {orderDisplay}
                          </span>
                          <h3 className="tku-chapter-title">
                            {chapter.title}
                          </h3>
                          <span className="tku-chapter-lessons-count">
                            {chapter.totalLessons} bài học
                          </span>
                        </div>

                        <div className="tku-chapter-header-right">
                          {chapter.totalLessons === 0 ? (
                            <span className="tku-chapter-status-pill tku-chapter-status-pill--empty">
                              Trống
                            </span>
                          ) : chapter.progressPercent >= 100 ? (
                            <span className="tku-chapter-status-pill tku-chapter-status-pill--completed">
                              <CheckCircle2 size={13} />
                              <span>Hoàn thành 100%</span>
                            </span>
                          ) : chapter.progressPercent > 0 ? (
                            <span className="tku-chapter-status-pill tku-chapter-status-pill--progress">
                              <Clock size={13} />
                              <span>Đang học ({chapter.completedLessons}/{chapter.totalLessons})</span>
                            </span>
                          ) : (
                            <span className="tku-chapter-status-pill tku-chapter-status-pill--pending">
                              <span>Chưa học</span>
                            </span>
                          )}

                          {chapter.totalLessons > 0 && (
                            <div className="tku-chapter-mini-progress" title={`Tiến độ chương: ${chapter.progressPercent}%`}>
                              <div className="tku-chapter-mini-bar">
                                <div
                                  className={`tku-chapter-mini-fill ${
                                    chapter.progressPercent >= 100
                                      ? 'tku-chapter-mini-fill--completed'
                                      : ''
                                  }`}
                                  style={{ width: `${chapter.progressPercent}%` }}
                                />
                              </div>
                              <span className="tku-chapter-stats-text">
                                {chapter.completedLessons}/{chapter.totalLessons} bài ({chapter.progressPercent}%)
                              </span>
                            </div>
                          )}

                          <div className="tku-chapter-chevron-wrap">
                            <ChevronDown
                              size={15}
                              className={`tku-chapter-chevron ${
                                isExpanded ? 'tku-chapter-chevron--open' : ''
                              }`}
                            />
                          </div>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="tku-lesson-list">
                          {chapter.lessons.length === 0 ? (
                            <div className="tku-chapter-lessons-empty">
                              <div className="tku-chapter-lessons-empty__icon">
                                <BookOpen size={18} />
                              </div>
                              <div className="tku-chapter-lessons-empty__text">
                                <span className="tku-chapter-lessons-empty__title">
                                  Chưa có bài học nào trong chương này
                                </span>
                                <span className="tku-chapter-lessons-empty__sub">
                                  Chương này hiện chưa được cấu hình bài giảng video hoặc tài liệu lý thuyết.
                                </span>
                              </div>
                            </div>
                          ) : (
                            chapter.lessons.map((lesson, lIdx) => (
                              <div key={lesson.id} className="tku-lesson-item">
                                <div className="tku-lesson-item-left">
                                  <span className="tku-lesson-order-num">
                                    {lIdx + 1 < 10 ? `0${lIdx + 1}` : lIdx + 1}
                                  </span>

                                  <div
                                    className={`tku-lesson-type-icon-box ${
                                      lesson.videoUrl
                                        ? 'tku-lesson-type-icon-box--video'
                                        : 'tku-lesson-type-icon-box--doc'
                                    }`}
                                    title={lesson.videoUrl ? 'Bài giảng Video' : 'Lý thuyết / Tài liệu'}
                                  >
                                    {lesson.videoUrl ? <PlayCircle size={15} /> : <FileText size={15} />}
                                  </div>

                                  <div className="tku-lesson-info-wrap">
                                    <span className="tku-lesson-title" title={lesson.title}>
                                      {lesson.title}
                                    </span>
                                    <div className="tku-lesson-meta-chips">
                                      <span className="tku-lesson-meta-chip">
                                        {lesson.videoUrl ? 'Video bài giảng' : 'Lý thuyết / Tài liệu'}
                                      </span>
                                      {lesson.durationMinutes && (
                                        <span className="tku-lesson-meta-chip">
                                          <Clock size={11} />
                                          <span>{lesson.durationMinutes} phút</span>
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>

                                <div className="tku-lesson-item-right">
                                  {lesson.isCompleted ? (
                                    <span className="tku-lesson-status-pill tku-lesson-status-pill--completed">
                                      <CheckCircle2 size={13} />
                                      <span>
                                        Đã hoàn thành{lesson.completedAt ? ` • ${new Date(lesson.completedAt).toLocaleDateString('vi-VN')}` : ''}
                                      </span>
                                    </span>
                                  ) : lesson.progressPercent > 0 ? (
                                    <span className="tku-lesson-status-pill tku-lesson-status-pill--progress">
                                      <Clock size={13} />
                                      <span>Đang học ({lesson.progressPercent}%)</span>
                                    </span>
                                  ) : (
                                    <span className="tku-lesson-status-pill tku-lesson-status-pill--pending">
                                      <span>Chưa học</span>
                                    </span>
                                  )}
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* Tab 2: Assessments & Test Results Table */}
          {activeTab === 'ASSESSMENTS' && (
            <div className="tku-progress-assessments-card">
              {progressData.assessments.length === 0 ? (
                <div className="tku-progress-empty-card">
                  <FileText size={32} style={{ color: '#94a3b8' }} />
                  <p className="tku-progress-empty-desc">
                    Khóa học này hiện chưa có bài tập hoặc đề thi nào được tạo.
                  </p>
                </div>
              ) : (
                <table className="tku-progress-table">
                  <thead>
                    <tr>
                      <th>Bài tập / Đề thi</th>
                      <th>Thể loại</th>
                      <th>Thời lượng</th>
                      <th>Số lần nộp</th>
                      <th>Điểm cao nhất</th>
                      <th>Trạng thái</th>
                      <th>Thời gian nộp</th>
                    </tr>
                  </thead>
                  <tbody>
                    {progressData.assessments.map((a) => (
                      <tr key={a.id}>
                        <td>
                          <div
                            style={{
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '2px',
                            }}
                          >
                            <span
                              style={{ fontWeight: 700, color: '#0f172a' }}
                            >
                              {a.title}
                            </span>
                            <span
                              style={{ fontSize: '12px', color: '#64748b' }}
                            >
                              Thang điểm: {a.totalScore} điểm
                            </span>
                          </div>
                        </td>

                        <td>
                          <span
                            className={`tku-assessment-type-chip ${
                              a.type === 'EXAM'
                                ? 'tku-assessment-type-chip--exam'
                                : a.type === 'TEST'
                                  ? 'tku-assessment-type-chip--test'
                                  : 'tku-assessment-type-chip--quiz'
                            }`}
                          >
                            {a.typeText}
                          </span>
                        </td>

                        <td>
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '5px',
                              color: '#64748b',
                              fontSize: '13px',
                            }}
                          >
                            <Clock size={13} />
                            <span>
                              {a.durationMinutes
                                ? `${a.durationMinutes} phút`
                                : 'Tự do'}
                            </span>
                          </div>
                        </td>

                        <td>
                          <span style={{ fontWeight: 600, color: '#334155' }}>
                            {a.attemptsCount} lần làm
                          </span>
                        </td>

                        <td>
                          {a.bestScore !== null ? (
                            <span
                              className={`tku-score-tag ${
                                a.bestScore >= 8.0
                                  ? 'tku-score-tag--excellent'
                                  : a.bestScore >= 6.5
                                    ? 'tku-score-tag--good'
                                    : a.bestScore >= 5.0
                                      ? 'tku-score-tag--fair'
                                      : 'tku-score-tag--weak'
                              }`}
                            >
                              {a.bestScore.toFixed(1)} / {a.totalScore}
                            </span>
                          ) : (
                            <span
                              style={{
                                color: '#94a3b8',
                                fontStyle: 'italic',
                                fontSize: '12.5px',
                              }}
                            >
                              Chưa có điểm
                            </span>
                          )}
                        </td>

                        <td>
                          <span
                            className={`tku-status-badge ${
                              a.status === 'PASSED'
                                ? 'tku-status-badge--completed'
                                : a.status === 'SUBMITTED'
                                  ? 'tku-status-badge--on-track'
                                  : a.status === 'FAILED'
                                    ? 'tku-status-badge--needs-attention'
                                    : 'tku-status-badge--not-started'
                            }`}
                          >
                            {a.status === 'PASSED' && (
                              <CheckCircle2 size={13} />
                            )}
                            {a.status === 'FAILED' && (
                              <AlertCircle size={13} />
                            )}
                            {a.status === 'SUBMITTED' && (
                              <FileCheck2 size={13} />
                            )}
                            {a.status === 'NOT_SUBMITTED' && (
                              <Clock size={13} />
                            )}
                            <span>{a.statusText}</span>
                          </span>
                        </td>

                        <td>
                          <span style={{ fontSize: '13px', color: '#64748b' }}>
                            {a.lastSubmittedAt
                              ? new Date(a.lastSubmittedAt).toLocaleString(
                                  'vi-VN',
                                )
                              : '—'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {/* Tab 3: Lecturer Evaluations & Student Notification */}
          {activeTab === 'NOTES' && (
            <div className="tku-progress-notes-stack">
              <div className="tku-progress-notes-card">
                <div className="tku-progress-notes-header">
                  <div className="tku-progress-notes-title-group">
                    <div className="tku-progress-notes-icon">
                      <MessageSquare size={18} />
                    </div>
                    <div>
                      <h3 className="tku-progress-notes-title">
                        {editingNoteId
                          ? 'Chỉnh sửa nhận xét đã gửi cho học sinh'
                          : 'Nhận xét & Đánh giá gửi tới học sinh'}
                      </h3>
                      <p className="tku-progress-notes-subtitle">
                        Nhận xét tiến độ học tập, điểm mạnh hoặc lộ trình ôn tập —{' '}
                        <strong>{progressData.student.fullName}</strong> sẽ xem
                        được đánh giá này trên khóa học và nhận thông báo chuông.
                      </p>
                    </div>
                  </div>

                  <span className="tku-progress-notes-meta-badge">
                    {evaluations.length > 0
                      ? `${evaluations.length} nhận xét đã gửi`
                      : 'Chưa có nhận xét'}
                  </span>
                </div>

                <div className="tku-progress-templates-bar">
                  <span className="tku-progress-templates-label">
                    <Sparkles size={13} style={{ color: '#1d68f2' }} />
                    <span>Gợi ý nhanh:</span>
                  </span>

                  <div className="tku-progress-templates-list">
                    {QUICK_NOTE_TEMPLATES.map((tpl) => {
                      const isApplied = appliedTemplateIds.has(tpl.id);
                      return (
                        <button
                          key={tpl.id}
                          type="button"
                          className={`tku-progress-template-btn ${
                            isApplied ? 'tku-progress-template-btn--active' : ''
                          }`}
                          onClick={() => handleToggleTemplate(tpl.text)}
                          title={
                            isApplied
                              ? 'Bấm lại để gỡ nhanh gợi ý này khỏi khung nhận xét'
                              : 'Bấm để chèn nhanh nhận xét mẫu'
                          }
                        >
                          <span>{isApplied ? tpl.label : `+ ${tpl.label}`}</span>
                          {isApplied && <X size={12} />}
                        </button>
                      );
                    })}
                  </div>

                  {studentNote.trim().length > 0 && (
                    <button
                      type="button"
                      className="tku-progress-template-clear-btn"
                      onClick={handleClearNoteDraft}
                      title="Xóa toàn bộ nội dung đang soạn để viết lại"
                    >
                      <RotateCcw size={12} />
                      <span>Xóa nhanh</span>
                    </button>
                  )}
                </div>

                <div className="tku-progress-notes-textarea-wrap">
                  <textarea
                    className="tku-progress-notes-textarea"
                    placeholder={`Nhập nhận xét, đánh giá hoặc lộ trình ôn tập gửi cho ${progressData.student.fullName}...`}
                    value={studentNote}
                    onChange={(e) => setStudentNote(e.target.value)}
                    onKeyDown={(e) => {
                      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                        e.preventDefault();
                        if (studentNote.trim() && !isSavingNote) {
                          void handleSaveNote();
                        }
                      }
                    }}
                  />
                </div>

                <div className="tku-progress-notes-footer">
                  <span className="tku-progress-notes-privacy">
                    <ShieldCheck size={15} style={{ color: '#10b981', flexShrink: 0 }} />
                    <span>
                      Nhận xét sau khi lưu sẽ hiển thị bên dưới và gửi thông báo
                      trực tiếp tới học sinh.
                    </span>
                  </span>

                  <div className="tku-progress-notes-actions">
                    {editingNoteId && (
                      <button
                        type="button"
                        className="tku-hero-btn tku-hero-btn--ghost"
                        onClick={handleCancelEditEvaluation}
                        disabled={isSavingNote}
                      >
                        Hủy sửa
                      </button>
                    )}

                    <button
                      type="button"
                      className="tku-hero-btn tku-hero-btn--primary"
                      onClick={handleSaveNote}
                      disabled={isSavingNote || !studentNote.trim()}
                    >
                      {isSavingNote ? (
                        <>
                          <Loader2 size={15} className="tku-lecturer-spin-icon" />
                          <span>Đang lưu...</span>
                        </>
                      ) : (
                        <>
                          <Save size={15} />
                          <span>
                            {editingNoteId ? 'Cập nhật nhận xét' : 'Lưu nhận xét'}
                          </span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>

              <div className="tku-progress-notes-history-wrap">
                <div className="tku-progress-notes-history-header">
                  <MessageSquare size={16} style={{ color: '#1d68f2' }} />
                  <span>
                    Lịch sử nhận xét &amp; đánh giá đã gửi ({evaluations.length})
                  </span>
                </div>

                <TeacherEvaluationFeed
                  evaluations={evaluations}
                  courseTitle={progressData.course.title}
                  studentName={progressData.student.fullName}
                  statusLabel="Đã gửi tới học sinh"
                  emptyTitle="Chưa có nhận xét nào gửi cho học sinh này"
                  emptyDescription="Hãy soạn nhận xét ở khung phía trên rồi nhấn Lưu nhận xét để hiển thị thành thẻ thảo luận và thông báo đến học sinh."
                  editingNoteId={editingNoteId}
                  deletingNoteId={deletingNoteId}
                  onEdit={handleEditEvaluation}
                  onDelete={handleDeleteEvaluation}
                />
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default LecturerStudentProgressPage;
