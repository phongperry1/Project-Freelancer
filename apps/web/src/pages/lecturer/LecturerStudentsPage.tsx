import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Users,
  Search,
  X,
  BookOpen,
  Calendar,
  TrendingUp,
  Award,
  AlertCircle,
  CheckCircle2,
  Clock,
  Filter,
  ArrowUpDown,
  Loader2,
  MessageSquare,
  Send,
  BarChart3,
  Mail,
  Phone,
  Download,
  FileSpreadsheet,
} from 'lucide-react';
import {
  lecturerService,
  type MonitoredStudentItem,
  type MonitoredStudentsSummary,
  type MonitoredStudentsResponse,
} from '../../services/lecturer.service';
import { downloadCsvFile } from '../../utils/csvExport';
import { formatDateParts } from '../../utils/dateFormat';
import { getInitials } from '../../utils/userDisplay';
import { toast } from '../../context/toastService';
import { CustomSelect, type CustomSelectOption } from '../../components/common/CustomSelect';
import { useStudentMonitoringContext } from './LecturerStudentMonitoringLayout';
import './lecturerStudents.css';

const DEFAULT_SUMMARY: MonitoredStudentsSummary = {
  totalStudents: 0,
  activeStudents: 0,
  completedStudents: 0,
  atRiskStudents: 0,
  averageProgress: 0,
};

interface StudentAvatarProps {
  name: string;
  avatarUrl?: string | null;
  className?: string;
}

const StudentAvatar: React.FC<StudentAvatarProps> = React.memo(
  ({ name, avatarUrl, className = 'tku-student-avatar' }) => {
    const [failedUrl, setFailedUrl] = useState<string | null>(null);

    const initials = useMemo(
      () => getInitials(name?.replace(/\s*\([^)]*\)/g, ''), 'SV'),
      [name],
    );

    const showImg = Boolean(avatarUrl && failedUrl !== avatarUrl);

    return (
      <div
        className={`${className} ${
          showImg ? 'tku-student-avatar--has-img' : 'tku-student-avatar--initials'
        }`}
      >
        {showImg ? (
          <img
            key={avatarUrl!}
            src={avatarUrl!}
            alt={name}
            className="tku-student-avatar-img"
            referrerPolicy="no-referrer"
            onError={() => setFailedUrl(avatarUrl!)}
          />
        ) : (
          <span>{initials}</span>
        )}
      </div>
    );
  },
);
StudentAvatar.displayName = 'StudentAvatar';

const STATUS_OPTIONS: CustomSelectOption[] = [
  { value: 'ALL', label: 'Tất cả tình trạng học tập' },
  { value: 'ON_TRACK', label: 'Đang học' },
  { value: 'NEEDS_ATTENTION', label: 'Cần nhắc nhở' },
  { value: 'COMPLETED', label: 'Đã hoàn thành' },
  { value: 'NOT_STARTED', label: 'Chưa bắt đầu' },
];

const SORT_OPTIONS: CustomSelectOption[] = [
  { value: 'ENROLLED_DESC', label: 'Mới tham gia nhất' },
  { value: 'NAME_ASC', label: 'Tên học sinh (A → Z)' },
  { value: 'PROGRESS_DESC', label: 'Tiến độ cao nhất' },
  { value: 'PROGRESS_ASC', label: 'Tiến độ thấp nhất' },
  { value: 'SCORE_DESC', label: 'Điểm trung bình cao nhất' },
];

const getProgressToneClass = (progressPercent: number): string => {
  if (progressPercent >= 100) return 'tku-progress-fill--completed';
  if (progressPercent >= 50) return 'tku-progress-fill--active';
  if (progressPercent > 0) return 'tku-progress-fill--warning';
  return 'tku-progress-fill--zero';
};

const getScoreToneClass = (averageScore: number): string => {
  if (averageScore >= 8.0) return 'tku-score-tag--excellent';
  if (averageScore >= 6.5) return 'tku-score-tag--good';
  if (averageScore >= 5.0) return 'tku-score-tag--fair';
  return 'tku-score-tag--weak';
};

const LEARNING_STATUS_CLASS: Record<MonitoredStudentItem['learningStatus'], string> = {
  COMPLETED: 'tku-status-badge--completed',
  ON_TRACK: 'tku-status-badge--on-track',
  NEEDS_ATTENTION: 'tku-status-badge--needs-attention',
  NOT_STARTED: 'tku-status-badge--not-started',
};


export const LecturerStudentsPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  // Selected course derived directly from URL (single source of truth)
  const selectedCourseId = searchParams.get('courseId') || 'ALL';

  const { courses, studentsCache, setStudentsCache } = useStudentMonitoringContext();
  const [failedCourses, setFailedCourses] = useState<Set<string>>(() => new Set());

  // Options for course selection dropdown
  const courseOptions = useMemo<CustomSelectOption[]>(() => {
    const list: CustomSelectOption[] = [
      { value: 'ALL', label: 'Tất cả các khóa học' },
    ];
    courses.forEach((c) => {
      list.push({
        value: c.id,
        label: `${c.title} (${c.studentCount} học sinh)`,
      });
    });
    return list;
  }, [courses]);

  const cachedEntry = studentsCache[selectedCourseId];
  const students = useMemo(() => cachedEntry?.students || [], [cachedEntry]);
  const summary = cachedEntry?.summary || DEFAULT_SUMMARY;
  const isLoading = !cachedEntry && !failedCourses.has(selectedCourseId);

  // UI & Filter states
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<string>('ENROLLED_DESC');

  // Detail Modal State
  const [selectedStudent, setSelectedStudent] = useState<MonitoredStudentItem | null>(null);
  const [studentNote, setStudentNote] = useState<string>('');

  // Gradebook Export Modal State
  const [showGradebookModal, setShowGradebookModal] = useState(false);
  const [gradebookCourseId, setGradebookCourseId] = useState<string>('');
  const [gradebookMonth, setGradebookMonth] = useState<string>(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });
  const [gradebookAllMonths, setGradebookAllMonths] = useState(false);
  const [isExportingGradebook, setIsExportingGradebook] = useState(false);

  // Fetch monitored students whenever selectedCourseId changes (uses persistent cache for instant tab/course switch)
  useEffect(() => {
    let isMounted = true;
    if (studentsCache[selectedCourseId] || failedCourses.has(selectedCourseId)) {
      return;
    }

    lecturerService
      .getMonitoredStudents(selectedCourseId)
      .then((res) => {
        if (isMounted) {
          const freshData: MonitoredStudentsResponse = {
            summary: res.summary,
            students: res.students || [],
          };
          setStudentsCache((prev) => ({
            ...prev,
            [selectedCourseId]: freshData,
          }));
        }
      })
      .catch(() => {
        if (isMounted) {
          setFailedCourses((prev) => new Set(prev).add(selectedCourseId));
          toast.error('Không thể tải danh sách học sinh tham gia khóa học');
        }
      });

    return () => {
      isMounted = false;
    };
  }, [selectedCourseId, studentsCache, failedCourses, setStudentsCache]);

  // Handle course switch
  const handleCourseChange = useCallback(
    (courseId: string) => {
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        if (courseId === 'ALL') {
          next.delete('courseId');
        } else {
          next.set('courseId', courseId);
        }
        return next;
      });
    },
    [setSearchParams],
  );

  // Open Student Detail
  const handleOpenDetail = useCallback((student: MonitoredStudentItem) => {
    setSelectedStudent(student);
    const savedNote = localStorage.getItem(`tku_student_note_${student.id}_${student.courseId}`) || '';
    setStudentNote(savedNote);
  }, []);

  const handleCloseDetail = useCallback(() => {
    setSelectedStudent(null);
    setStudentNote('');
  }, []);

  // Save Student Note
  const handleSaveNote = useCallback(() => {
    if (!selectedStudent) return;
    try {
      localStorage.setItem(
        `tku_student_note_${selectedStudent.id}_${selectedStudent.courseId}`,
        studentNote.trim(),
      );
      toast.success(`Đã lưu ghi chú cho học sinh ${selectedStudent.fullName}`);
    } catch {
      toast.error('Có lỗi khi lưu ghi chú');
    }
  }, [selectedStudent, studentNote]);

  // Close active modal on Escape (only attach listener while a modal is open)
  useEffect(() => {
    if (!selectedStudent && !showGradebookModal) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (selectedStudent) {
        handleCloseDetail();
      } else if (showGradebookModal && !isExportingGradebook) {
        setShowGradebookModal(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedStudent, showGradebookModal, isExportingGradebook, handleCloseDetail]);

  const filteredStudents = useMemo(() => {
    let result = [...students];

    // Filter by search term
    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase().trim();
      result = result.filter(
        (s) =>
          s.fullName.toLowerCase().includes(term) ||
          s.email.toLowerCase().includes(term) ||
          (s.phoneNumber && s.phoneNumber.includes(term)),
      );
    }

    // Filter by learning status
    if (statusFilter !== 'ALL') {
      result = result.filter((s) => s.learningStatus === statusFilter);
    }

    // Sort
    result.sort((a, b) => {
      if (sortBy === 'NAME_ASC') {
        return a.fullName.localeCompare(b.fullName, 'vi');
      }
      if (sortBy === 'PROGRESS_DESC') {
        return b.progressPercent - a.progressPercent;
      }
      if (sortBy === 'PROGRESS_ASC') {
        return a.progressPercent - b.progressPercent;
      }
      if (sortBy === 'SCORE_DESC') {
        return (b.averageScore ?? -1) - (a.averageScore ?? -1);
      }
      return b.enrolledAt.localeCompare(a.enrolledAt);
    });

    return result;
  }, [students, searchTerm, statusFilter, sortBy]);

  const handleExportProgressCsv = useCallback(() => {
    if (filteredStudents.length === 0) {
      toast.warning('Không có dữ liệu học sinh để xuất CSV.');
      return;
    }
    const headers = [
      'STT',
      'Họ và tên',
      'Email',
      'Số điện thoại',
      'Khóa học',
      'Ngày tham gia',
      'Bài đã học',
      'Tổng bài học',
      'Tiến độ (%)',
      'Bài tập đã nộp',
      'Tổng bài tập',
      'Điểm TB',
      'Tình trạng',
    ];
    const rows = filteredStudents.map((s, idx) => [
      idx + 1,
      s.fullName,
      s.email,
      s.phoneNumber || '',
      s.courseTitle,
      s.enrolledAtText,
      s.completedLessonsCount,
      s.totalLessonsCount,
      `${s.progressPercent}%`,
      s.assessmentsSubmitted,
      s.totalAssessments,
      s.averageScore !== null ? s.averageScore.toFixed(1) : 'Chưa có điểm',
      s.learningStatusText,
    ]);
    const count = downloadCsvFile(headers, rows, 'bao-cao-tien-do-hoc-sinh');
    toast.success(`Đã xuất báo cáo tiến độ ${count} học sinh ra file CSV.`);
  }, [filteredStudents]);

  const handleOpenGradebookModal = useCallback(() => {
    const defaultCourse =
      selectedCourseId !== 'ALL' ? selectedCourseId : courses[0]?.id || '';
    if (!defaultCourse) {
      toast.warning('Bạn chưa có khóa học nào để xuất bảng điểm tổng hợp.');
      return;
    }
    setGradebookCourseId(defaultCourse);
    setShowGradebookModal(true);
  }, [selectedCourseId, courses]);

  const handleExportGradebookCsv = useCallback(async () => {
    if (!gradebookCourseId) return;
    setIsExportingGradebook(true);
    try {
      const monthArg = gradebookAllMonths ? undefined : gradebookMonth;
      const gb = await lecturerService.getCourseGradebook(
        gradebookCourseId,
        monthArg,
      );
      if (gb.students.length === 0) {
        toast.warning('Khóa học này chưa có học sinh ghi danh để xuất.');
        return;
      }
      const headers = [
        'STT',
        'Họ và tên',
        'Email',
        'SĐT',
        'Ngày tham gia',
        'Tiến độ bài học',
        'Số bài nộp',
        ...gb.assessments.map((a) => `${a.title} (/${a.totalScore})`),
        'Điểm TB kỳ',
        'Tình trạng',
        'Ghi chú giảng viên',
      ];
      const rows = gb.students.map((st, idx) => [
        idx + 1,
        st.fullName,
        st.email,
        st.phoneNumber || '',
        st.enrolledAtText,
        `${st.completedLessons}/${st.totalLessons} (${st.progressPercent}%)`,
        `${st.submittedCount}/${gb.assessments.length}`,
        ...gb.assessments.map((a) => {
          const cell = st.scores[a.id];
          return cell && cell.score !== null ? cell.score.toFixed(1) : '--';
        }),
        st.averageScore !== null ? st.averageScore.toFixed(1) : '--',
        st.learningStatusText,
        st.teacherNote,
      ]);
      const periodTag = gb.month ? `thang-${gb.month}` : 'toan-khoa';
      const count = downloadCsvFile(
        headers,
        rows,
        `bang-diem-tong-hop-${periodTag}`,
      );
      toast.success(`Đã xuất bảng điểm tổng hợp của ${count} học sinh.`);
      setShowGradebookModal(false);
    } catch (err: unknown) {
      toast.error(
        err instanceof Error
          ? err.message
          : 'Không thể xuất bảng điểm tổng hợp.',
      );
    } finally {
      setIsExportingGradebook(false);
    }
  }, [gradebookCourseId, gradebookAllMonths, gradebookMonth]);

  return (
    <div className="tku-monitoring-panel">
      {/* 2. KPI Metrics Grid */}
      <section className="tku-students-kpi-grid">
        <div className="tku-students-kpi-card">
          <div className="tku-students-kpi-icon tku-students-kpi-icon--blue">
            <Users size={24} />
          </div>
          <div className="tku-students-kpi-info">
            <span className="tku-students-kpi-label">Tổng số học sinh</span>
            <span className="tku-students-kpi-value">
              {isLoading ? (
                <Loader2 size={20} className="tku-lecturer-spin-icon" />
              ) : (
                summary.totalStudents
              )}
            </span>
            <span className="tku-students-kpi-sub">
              {selectedCourseId === 'ALL'
                ? 'Trong tất cả khóa học'
                : 'Trong khóa học được chọn'}
            </span>
          </div>
        </div>

        <div className="tku-students-kpi-card">
          <div className="tku-students-kpi-icon tku-students-kpi-icon--emerald">
            <TrendingUp size={24} />
          </div>
          <div className="tku-students-kpi-info">
            <span className="tku-students-kpi-label">Đang học</span>
            <span className="tku-students-kpi-value">
              {isLoading ? (
                <Loader2 size={20} className="tku-lecturer-spin-icon" />
              ) : (
                summary.activeStudents
              )}
            </span>
            <span className="tku-students-kpi-sub">
              {summary.totalStudents > 0
                ? `${Math.round((summary.activeStudents / summary.totalStudents) * 100)}% tổng số học sinh`
                : 'Chưa có học sinh'}
            </span>
          </div>
        </div>

        <div className="tku-students-kpi-card">
          <div className="tku-students-kpi-icon tku-students-kpi-icon--cyan">
            <Award size={24} />
          </div>
          <div className="tku-students-kpi-info">
            <span className="tku-students-kpi-label">Tiến độ trung bình</span>
            <span className="tku-students-kpi-value">
              {isLoading ? (
                <Loader2 size={20} className="tku-lecturer-spin-icon" />
              ) : (
                `${summary.averageProgress}%`
              )}
            </span>
            <span className="tku-students-kpi-sub">
              {summary.completedStudents} học sinh đã hoàn thành
            </span>
          </div>
        </div>

        <div className="tku-students-kpi-card">
          <div className="tku-students-kpi-icon tku-students-kpi-icon--rose">
            <AlertCircle size={24} />
          </div>
          <div className="tku-students-kpi-info">
            <span className="tku-students-kpi-label">Cần chú ý / Nhắc nhở</span>
            <span className="tku-students-kpi-value tku-students-kpi-value--danger">
              {isLoading ? (
                <Loader2 size={20} className="tku-lecturer-spin-icon" />
              ) : (
                summary.atRiskStudents
              )}
            </span>
            <span className="tku-students-kpi-sub">
              Tiến độ &lt; 30% hoặc điểm dưới 5.0
            </span>
          </div>
        </div>
      </section>

      {/* 3. Unified Filter & Search Toolbar */}
      <section className="tku-students-filter-card">
        <div className="tku-students-filters-row">
          <div className="tku-students-search">
            <Search size={15} className="tku-students-search-icon" />
            <input
              type="text"
              className="tku-students-search-input"
              placeholder="Tìm học sinh theo họ tên, email hoặc SĐT..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            {searchTerm && (
              <button
                type="button"
                className="tku-students-search-clear"
                onClick={() => setSearchTerm('')}
                title="Xóa tìm kiếm"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <CustomSelect
            value={selectedCourseId}
            onChange={handleCourseChange}
            options={courseOptions}
            icon={<BookOpen size={14} />}
            ariaLabel="Chọn khóa học phụ trách"
            defaultValue="ALL"
            className="tku-students-custom-select"
          />

          <CustomSelect
            value={statusFilter}
            onChange={setStatusFilter}
            options={STATUS_OPTIONS}
            icon={<Filter size={14} />}
            ariaLabel="Lọc theo tình trạng học tập"
            defaultValue="ALL"
            className="tku-students-custom-select"
          />

          <CustomSelect
            value={sortBy}
            onChange={setSortBy}
            options={SORT_OPTIONS}
            icon={<ArrowUpDown size={14} />}
            ariaLabel="Sắp xếp danh sách học sinh"
            defaultValue="ENROLLED_DESC"
            className="tku-students-custom-select"
          />
        </div>
      </section>

      {/* 4. Action Toolbar */}
      <section className="tku-students-toolbar">
        <div className="tku-students-count-badge">
          <span>Danh sách học sinh</span>
          <span className="tku-students-count-number">
            {filteredStudents.length} học sinh
          </span>
        </div>

        <div className="tku-students-toolbar-actions">
          <button
            type="button"
            className="tku-modal-footer-btn tku-modal-footer-btn--secondary"
            onClick={handleExportProgressCsv}
          >
            <Download size={14} />
            <span>Xuất tiến độ CSV</span>
          </button>

          <button
            type="button"
            className="tku-modal-footer-btn tku-modal-footer-btn--primary"
            onClick={handleOpenGradebookModal}
          >
            <FileSpreadsheet size={14} />
            <span>Bảng điểm tổng hợp theo tháng</span>
          </button>
        </div>
      </section>

      {/* 5. Main Content: Table or Loading or Empty State */}
      {isLoading ? (
        <div className="tku-lecturer-loading-wrapper tku-students-loading">
          <Loader2 size={36} className="tku-lecturer-spin-icon" />
          <span>Đang tải danh sách học sinh tham gia khóa học...</span>
        </div>
      ) : filteredStudents.length === 0 ? (
        <section className="tku-students-empty-card">
          <div className="tku-students-empty-graphic">
            <Users size={36} />
          </div>
          <h2 className="tku-students-empty-title">
            {searchTerm || statusFilter !== 'ALL'
              ? 'Không tìm thấy học sinh nào phù hợp'
              : 'Hiện tại chưa có học sinh nào tham gia khóa học này'}
          </h2>
          <p className="tku-students-empty-desc">
            {searchTerm || statusFilter !== 'ALL'
              ? 'Không có kết quả nào khớp với tiêu chí tìm kiếm hoặc bộ lọc hiện tại. Vui lòng thử tìm từ khóa khác.'
              : 'Khóa học này hiện tại chưa có học sinh nào đăng ký tham gia hoặc chưa được kích hoạt tuyển sinh.'}
          </p>
        </section>
      ) : (
        <section className="tku-students-table-card">
          <div className="tku-students-table-responsive">
            <table className="tku-students-table">
              <thead>
                <tr>
                  <th className="tku-col-student">Học sinh</th>
                  <th className="tku-col-course">Khóa học tham gia</th>
                  <th className="tku-col-date">Ngày tham gia</th>
                  <th className="tku-col-progress">Tiến độ học tập</th>
                  <th className="tku-col-score">Bài tập & Điểm TB</th>
                  <th className="tku-col-status">Tình trạng</th>
                  <th className="tku-col-actions">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {filteredStudents.map((s) => (
                  <tr key={`${s.id}_${s.courseId}`}>
                    {/* Học sinh */}
                    <td className="tku-col-student">
                      <button
                        type="button"
                        className="tku-student-profile-cell"
                        onClick={() => handleOpenDetail(s)}
                        title="Bấm để xem hồ sơ và ghi chú nhanh"
                      >
                        <StudentAvatar name={s.fullName} avatarUrl={s.avatarUrl} />
                        <div className="tku-student-info">
                          <span className="tku-student-name">{s.fullName}</span>
                          <span className="tku-student-sub">
                            <Mail size={11} className="tku-student-meta-icon" />
                            <span>{s.email}</span>
                          </span>
                          {s.phoneNumber && (
                            <span className="tku-student-phone">
                              <Phone size={11} className="tku-student-meta-icon" />
                              <span>{s.phoneNumber}</span>
                            </span>
                          )}
                        </div>
                      </button>
                    </td>

                    {/* Khóa học */}
                    <td className="tku-col-course">
                      <div className="tku-course-chip" title={s.courseTitle}>
                        <BookOpen size={13} className="tku-course-chip__icon" />
                        <span className="tku-course-chip__text">{s.courseTitle}</span>
                      </div>
                    </td>

                    {/* Ngày tham gia */}
                    <td className="tku-col-date">
                      <div className="tku-date-cell">
                        <Calendar size={13} className="tku-date-cell__icon" />
                        <span>{s.enrolledAtText}</span>
                      </div>
                    </td>

                    {/* Tiến độ học tập */}
                    <td className="tku-col-progress">
                      <div className="tku-progress-cell">
                        <div className="tku-progress-text">
                          <span>
                            {s.completedLessonsCount} / {s.totalLessonsCount} bài
                          </span>
                          <span className="tku-progress-pct">{s.progressPercent}%</span>
                        </div>
                        <div className="tku-progress-track">
                          <div
                            className={`tku-progress-fill ${getProgressToneClass(s.progressPercent)}`}
                            style={{ width: `${s.progressPercent}%` }}
                          />
                        </div>
                      </div>
                    </td>

                    {/* Bài tập & Điểm TB */}
                    <td className="tku-col-score">
                      <div className="tku-score-cell">
                        <span className="tku-score-sub">
                          Đã làm: <strong>{s.assessmentsSubmitted}</strong> / {s.totalAssessments} bài
                        </span>
                        {s.averageScore !== null ? (
                          <span className={`tku-score-tag ${getScoreToneClass(s.averageScore)}`}>
                            Điểm TB: {s.averageScore.toFixed(1)} / 10
                          </span>
                        ) : (
                          <span className="tku-score-empty">Chưa có điểm</span>
                        )}
                      </div>
                    </td>

                    {/* Tình trạng học tập */}
                    <td className="tku-col-status">
                      <span
                        className={`tku-status-badge ${LEARNING_STATUS_CLASS[s.learningStatus]}`}
                      >
                        {s.learningStatus === 'COMPLETED' && <CheckCircle2 size={13} />}
                        {s.learningStatus === 'NEEDS_ATTENTION' && <AlertCircle size={13} />}
                        {s.learningStatus === 'ON_TRACK' && <TrendingUp size={13} />}
                        {s.learningStatus === 'NOT_STARTED' && <Clock size={13} />}
                        <span>{s.learningStatusText}</span>
                      </span>
                    </td>

                    {/* Thao tác */}
                    <td className="tku-col-actions">
                      <div className="tku-row-btn-group">
                        <button
                          type="button"
                          className="tku-student-action-btn tku-student-action-btn--primary"
                          onClick={() =>
                            navigate(
                              `/lecturer/students/${s.id}/progress?courseId=${s.courseId}`,
                            )
                          }
                          title="Xem chi tiết tiến độ học tập của học sinh"
                        >
                          <TrendingUp size={13} />
                          <span>Tiến độ</span>
                        </button>

                        <button
                          type="button"
                          className="tku-student-action-btn"
                          onClick={() =>
                            navigate(
                              `/lecturer/results?courseId=${s.courseId}&studentId=${s.id}&search=${encodeURIComponent(
                                s.fullName,
                              )}`,
                            )
                          }
                          title={`Xem kết quả kiểm tra của ${s.fullName}`}
                        >
                          <BarChart3 size={13} />
                          <span>Kết quả</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* 6. Student Profile Detail Modal */}
      {selectedStudent && (
        <div
          className="tku-student-modal-backdrop"
          onClick={handleCloseDetail}
          role="dialog"
          aria-modal="true"
          aria-labelledby="tku-modal-student-name"
        >
          <div
            className="tku-student-modal"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="tku-student-modal-header">
              <div className="tku-student-modal-summary">
                <StudentAvatar
                  name={selectedStudent.fullName}
                  avatarUrl={selectedStudent.avatarUrl}
                  className="tku-student-modal-avatar"
                />
                <div>
                  <h3 id="tku-modal-student-name" className="tku-student-modal-name">
                    {selectedStudent.fullName}
                  </h3>
                  <div className="tku-student-modal-meta">
                    <span>{selectedStudent.email}</span>
                    {selectedStudent.phoneNumber && (
                      <span> • {selectedStudent.phoneNumber}</span>
                    )}
                  </div>
                </div>
              </div>

              <button
                type="button"
                className="tku-student-modal-close"
                onClick={handleCloseDetail}
                title="Đóng (ESC)"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="tku-student-modal-body">
              {/* Course Title & Status Pill */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <BookOpen size={16} style={{ color: '#1d68f2' }} />
                  <strong style={{ fontSize: '14px', color: '#1e293b' }}>
                    {selectedStudent.courseTitle}
                  </strong>
                </div>
                <span
                  className={`tku-status-badge ${LEARNING_STATUS_CLASS[selectedStudent.learningStatus]}`}
                >
                  {selectedStudent.learningStatusText}
                </span>
              </div>

              {/* Metrics Grid */}
              <div className="tku-modal-stats-grid">
                <div className="tku-modal-stat-box">
                  <span className="tku-modal-stat-box__label">Tiến độ bài giảng</span>
                  <span className="tku-modal-stat-box__value">
                    {selectedStudent.progressPercent}%
                  </span>
                  <span className="tku-modal-stat-box__sub">
                    Hoàn thành {selectedStudent.completedLessonsCount} / {selectedStudent.totalLessonsCount} bài học
                  </span>
                </div>

                <div className="tku-modal-stat-box">
                  <span className="tku-modal-stat-box__label">Điểm số trung bình</span>
                  <span className="tku-modal-stat-box__value">
                    {selectedStudent.averageScore !== null
                      ? `${selectedStudent.averageScore} / 10`
                      : '--'}
                  </span>
                  <span className="tku-modal-stat-box__sub">
                    Đã nộp {selectedStudent.assessmentsSubmitted} / {selectedStudent.totalAssessments} bài kiểm tra
                  </span>
                </div>

                <div className="tku-modal-stat-box">
                  <span className="tku-modal-stat-box__label">Ngày ghi danh</span>
                  <span className="tku-modal-stat-box__value" style={{ fontSize: '15px' }}>
                    {selectedStudent.enrolledAtText}
                  </span>
                  <span className="tku-modal-stat-box__sub">
                    Thời gian bắt đầu tham gia lớp học
                  </span>
                </div>

                <div className="tku-modal-stat-box">
                  <span className="tku-modal-stat-box__label">Trạng thái hoàn thành</span>
                  <span className="tku-modal-stat-box__value" style={{ fontSize: '15px' }}>
                    {selectedStudent.completedAt
                      ? formatDateParts(selectedStudent.completedAt).date
                      : 'Đang theo học'}
                  </span>
                  <span className="tku-modal-stat-box__sub">
                    {selectedStudent.progressPercent >= 100
                      ? 'Đã đạt 100% chương trình'
                      : 'Chưa hoàn thành toàn bộ khóa'}
                  </span>
                </div>
              </div>

              {/* Teacher Remarks / Notes */}
              <div className="tku-modal-note-section">
                <label className="tku-modal-note-title">
                  <MessageSquare size={15} style={{ color: '#1d68f2' }} />
                  <span>Sổ tay theo dõi & Nhận xét của giảng viên</span>
                </label>
                <textarea
                  className="tku-modal-textarea"
                  placeholder="Ghi chú theo dõi học sinh (ví dụ: Cần nhắc nhở nộp bài tập số 2, tiếp thu bài tốt nhưng cần hỗ trợ phần thực hành)..."
                  value={studentNote}
                  onChange={(e) => setStudentNote(e.target.value)}
                />
              </div>
            </div>

            {/* Modal Footer */}
            <div className="tku-student-modal-footer">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <a
                  href={`mailto:${selectedStudent.email}`}
                  className="tku-modal-footer-btn tku-modal-footer-btn--secondary"
                  title="Gửi email trao đổi trực tiếp với học sinh"
                  style={{ textDecoration: 'none' }}
                >
                  <Mail size={14} />
                  <span>Gửi Email</span>
                </a>

                <button
                  type="button"
                  className="tku-modal-footer-btn tku-modal-footer-btn--primary"
                  onClick={() => {
                    const s = selectedStudent;
                    handleCloseDetail();
                    navigate(
                      `/lecturer/students/${s.id}/progress?courseId=${s.courseId}`,
                    );
                  }}
                  title="Chuyển đến trang theo dõi tiến độ chi tiết của học sinh"
                >
                  <TrendingUp size={14} />
                  <span>Xem tiến độ học tập</span>
                </button>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button
                  type="button"
                  className="tku-modal-footer-btn tku-modal-footer-btn--secondary"
                  onClick={handleCloseDetail}
                >
                  Đóng
                </button>

                <button
                  type="button"
                  className="tku-modal-footer-btn tku-modal-footer-btn--primary"
                  onClick={handleSaveNote}
                >
                  <Send size={14} />
                  <span>Lưu ghi chú</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Xuất Bảng điểm Tổng hợp Lớp theo Tháng */}
      {showGradebookModal && (
        <div
          className="tku-student-modal-backdrop"
          onClick={() => !isExportingGradebook && setShowGradebookModal(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="tku-gradebook-modal-title"
        >
          <div
            className="tku-student-modal tku-student-modal--compact"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="tku-student-modal-header">
              <div className="tku-student-modal-summary">
                <div className="tku-student-modal-icon">
                  <FileSpreadsheet size={22} />
                </div>
                <div>
                  <h3 id="tku-gradebook-modal-title" className="tku-student-modal-name">
                    Xuất Bảng điểm & Tiến độ (CSV)
                  </h3>
                  <p className="tku-student-modal-meta">
                    Tổng hợp toàn bộ bài kiểm tra theo cột để lưu trữ hoặc gửi phụ huynh.
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="tku-student-modal-close"
                onClick={() => !isExportingGradebook && setShowGradebookModal(false)}
                title="Đóng"
              >
                <X size={18} />
              </button>
            </div>

            <div className="tku-student-modal-body tku-gradebook-modal-body">
              <div className="tku-modal-field">
                <label className="tku-modal-field-label" htmlFor="tku-gradebook-course">
                  Chọn khóa học
                </label>
                <select
                  id="tku-gradebook-course"
                  className="tku-modal-input"
                  value={gradebookCourseId}
                  onChange={(e) => setGradebookCourseId(e.target.value)}
                >
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="tku-modal-field">
                <label className="tku-modal-field-label" htmlFor="tku-gradebook-month">
                  Kỳ báo cáo theo tháng
                </label>
                <label className="tku-modal-checkbox">
                  <input
                    type="checkbox"
                    checked={gradebookAllMonths}
                    onChange={(e) => setGradebookAllMonths(e.target.checked)}
                  />
                  <span>Xuất toàn bộ từ đầu khóa học (không giới hạn tháng)</span>
                </label>
                {!gradebookAllMonths && (
                  <input
                    id="tku-gradebook-month"
                    type="month"
                    className="tku-modal-input"
                    value={gradebookMonth}
                    onChange={(e) => setGradebookMonth(e.target.value)}
                  />
                )}
              </div>
            </div>

            <div className="tku-student-modal-footer">
              <div />
              <div className="tku-student-modal-actions">
                <button
                  type="button"
                  className="tku-modal-footer-btn tku-modal-footer-btn--secondary"
                  disabled={isExportingGradebook}
                  onClick={() => setShowGradebookModal(false)}
                >
                  Hủy
                </button>
                <button
                  type="button"
                  className="tku-modal-footer-btn tku-modal-footer-btn--primary"
                  disabled={isExportingGradebook || !gradebookCourseId}
                  onClick={handleExportGradebookCsv}
                >
                  {isExportingGradebook ? (
                    <Loader2 size={14} className="tku-lecturer-spin-icon" />
                  ) : (
                    <Download size={14} />
                  )}
                  <span>Xuất bảng điểm CSV</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default LecturerStudentsPage;
