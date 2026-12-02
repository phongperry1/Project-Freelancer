import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FilePenLine,
  Plus,
  Search,
  X,
  BookOpen,
  Users,
  Clock,
  Calendar,
  Trash2,
  FileQuestion,
  Send,
  Sparkles,
  Filter,
  AlertTriangle,
  AlertCircle,
  Pencil,
  Loader2,
  Layers,
  Award,
  BarChart3,
  Bell,
} from 'lucide-react';
import {
  lecturerService,
  type LecturerCourseItem,
  type AssignmentItem,
} from '../../services/lecturer.service';
import { toast } from '../../context/toastService';
import { CustomSelect, type CustomSelectOption } from '../../components/common/CustomSelect';
import './lecturerAssignments.css';

const TYPE_OPTIONS: CustomSelectOption[] = [
  { value: 'ALL', label: 'Tất cả loại bài' },
  { value: 'QUIZ', label: 'Bài tập ngắn (Quiz)' },
  { value: 'TEST', label: 'Kiểm tra định kỳ (1 tiết)' },
  { value: 'EXAM', label: 'Đề thi học kỳ' },
];

const STATUS_OPTIONS: CustomSelectOption[] = [
  { value: 'ALL', label: 'Tất cả trạng thái' },
  { value: 'ASSIGNED', label: 'Đang mở / Đã giao' },
  { value: 'DRAFT', label: 'Bản nháp' },
  { value: 'CLOSED', label: 'Đã đóng' },
];

export const LecturerAssignmentsPage: React.FC = () => {
  const navigate = useNavigate();

  // Assignments loaded from PostgreSQL database
  const [assignments, setAssignments] = useState<AssignmentItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [courses, setCourses] = useState<LecturerCourseItem[]>([]);

  // Filter & Search states
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCourseFilter, setSelectedCourseFilter] = useState('ALL');
  const [selectedTypeFilter, setSelectedTypeFilter] = useState('ALL');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState('ALL');

  const courseOptions = useMemo<CustomSelectOption[]>(
    () => [
      { value: 'ALL', label: 'Tất cả khóa học' },
      ...courses.map((c) => ({
        value: c.id,
        label: c.title,
      })),
    ],
    [courses]
  );

  const handleCourseFilterChange = useCallback((val: string) => {
    setSelectedCourseFilter(val);
  }, []);

  const handleTypeFilterChange = useCallback((val: string) => {
    setSelectedTypeFilter(val);
  }, []);

  const handleStatusFilterChange = useCallback((val: string) => {
    setSelectedStatusFilter(val);
  }, []);

  // Delete Confirmation Modal State
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  const targetAssignment = useMemo(
    () => assignments.find((a) => a.id === deleteTargetId),
    [assignments, deleteTargetId]
  );

  // Notify Students Loading State
  const [isNotifyingId, setIsNotifyingId] = useState<string | null>(null);

  const handleNotifyStudents = useCallback(async (asg: AssignmentItem) => {
    setIsNotifyingId(asg.id);
    try {
      const res = await lecturerService.notifyStudentsAboutAssessment(asg.id, { force: true });
      if (res.notifiedCount > 0) {
        toast.success(`Đã gửi thông báo nhắc nhở tới ${res.notifiedCount} học sinh!`);
      } else {
        toast.info(res.message || 'Không có học sinh mới nào cần gửi thông báo.');
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Có lỗi khi gửi thông báo';
      toast.error(message);
    } finally {
      setIsNotifyingId(null);
    }
  }, []);

  // Load assignments from PostgreSQL database
  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const list = await lecturerService.getAssessments();
      setAssignments(list);
    } catch {
      toast.error('Không thể tải danh sách bài tập từ cơ sở dữ liệu');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;
    const fetchCoursesAndAssignments = async () => {
      try {
        const [courseRes, assignmentList] = await Promise.all([
          lecturerService.getMyCourses(),
          lecturerService.getAssessments(),
        ]);
        if (isMounted) {
          const list = courseRes.courses || [];
          setCourses(list);
          setAssignments(assignmentList);
        }
      } catch {
        // Fallback gracefully
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };
    fetchCoursesAndAssignments();
    return () => {
      isMounted = false;
    };
  }, []);

  // Handle ESC key to close modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (deleteTargetId) setDeleteTargetId(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [deleteTargetId]);

  // Dynamic Metrics Calculation memoized
  const stats = useMemo(() => {
    const total = assignments.length;
    const assigned = assignments.filter((a) => a.status === 'ASSIGNED').length;
    const draft = assignments.filter((a) => a.status === 'DRAFT').length;
    const totalSubmissions = assignments.reduce((sum, a) => sum + (a.submittedCount || 0), 0);
    return { total, assigned, draft, totalSubmissions };
  }, [assignments]);

  // Filtered List memoized
  const filteredAssignments = useMemo(() => {
    return assignments.filter((item) => {
      if (searchTerm) {
        const term = searchTerm.toLowerCase();
        const matchTitle = item.title.toLowerCase().includes(term);
        const matchCourse = item.courseTitle.toLowerCase().includes(term);
        if (!matchTitle && !matchCourse) return false;
      }
      if (selectedCourseFilter !== 'ALL' && item.courseId !== selectedCourseFilter) {
        return false;
      }
      if (selectedTypeFilter !== 'ALL' && item.type !== selectedTypeFilter) {
        return false;
      }
      if (selectedStatusFilter !== 'ALL' && item.status !== selectedStatusFilter) {
        return false;
      }
      return true;
    });
  }, [assignments, searchTerm, selectedCourseFilter, selectedTypeFilter, selectedStatusFilter]);


  // Handle Delete
  const handleConfirmDelete = useCallback(async () => {
    if (!deleteTargetId) return;
    const targetId = deleteTargetId;
    setDeleteTargetId(null);

    try {
      const success = await lecturerService.deleteAssessment(targetId);
      if (success) {
        toast.success('Đã xóa bài tập');
        setAssignments((prev) => prev.filter((a) => a.id !== targetId));
      } else {
        toast.error('Có lỗi khi xóa bài tập');
        await loadData();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Có lỗi khi xóa bài tập';
      toast.error(msg);
      await loadData();
    }
  }, [deleteTargetId, loadData]);

  return (
    <div className="tku-assignments-page">
      {/* 1. Academic Header Banner */}
      <section className="tku-assignments-banner">
        <div className="tku-assignments-banner__content">
          <div className="tku-banner-pill">
            <Sparkles size={14} />
            <span>Khảo thí & Đánh giá năng lực học sinh</span>
          </div>
          <h1 className="tku-assignments-banner__title">
            Quản lý Bài tập & Đề kiểm tra
          </h1>
          <p className="tku-assignments-banner__desc">
            Quy trình biên soạn độc lập chia theo từng trang chuyên biệt: Tạo câu hỏi → Thiết lập đáp án, lời giải & thang điểm → Giao bài cho học sinh.
          </p>
        </div>

        <div className="tku-assignments-banner__action">
          <button
            type="button"
            className="tku-btn-create-assignment"
            onClick={() => navigate('/lecturer/assignments/create')}
          >
            <Plus size={18} />
            <span>Tạo bài tập / kiểm tra mới</span>
          </button>
        </div>
      </section>

      {/* 2. Stats Metric Cards */}
      <section className="tku-assignments-stats-grid">
        <div className="tku-assignments-stat-card">
          <div className="tku-assignments-stat-icon tku-assignments-stat-icon--blue">
            <FilePenLine size={24} />
          </div>
          <div className="tku-assignments-stat-info">
            <span className="tku-assignments-stat-label">Tổng số bài</span>
            <span className="tku-assignments-stat-value">{stats.total}</span>
          </div>
        </div>

        <div className="tku-assignments-stat-card">
          <div className="tku-assignments-stat-icon tku-assignments-stat-icon--emerald">
            <Send size={24} />
          </div>
          <div className="tku-assignments-stat-info">
            <span className="tku-assignments-stat-label">Đang mở / Đã giao</span>
            <span className="tku-assignments-stat-value">{stats.assigned}</span>
          </div>
        </div>

        <div className="tku-assignments-stat-card">
          <div className="tku-assignments-stat-icon tku-assignments-stat-icon--purple">
            <FileQuestion size={24} />
          </div>
          <div className="tku-assignments-stat-info">
            <span className="tku-assignments-stat-label">Bản nháp</span>
            <span className="tku-assignments-stat-value">{stats.draft}</span>
          </div>
        </div>

        <div className="tku-assignments-stat-card">
          <div className="tku-assignments-stat-icon tku-assignments-stat-icon--amber">
            <Users size={24} />
          </div>
          <div className="tku-assignments-stat-info">
            <span className="tku-assignments-stat-label">Lượt nộp bài</span>
            <span className="tku-assignments-stat-value">{stats.totalSubmissions}</span>
          </div>
        </div>
      </section>

      {/* 3. Search & Filter Bar */}
      <section className="tku-assignments-filter-bar">
        <div className="tku-assignments-search-wrap">
          <Search size={16} className="tku-assignments-search-icon" />
          <input
            type="text"
            className="tku-assignments-search-input"
            placeholder="Tìm kiếm bài tập theo tên hoặc khóa học..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          {searchTerm && (
            <button
              type="button"
              className="tku-assignments-search-clear"
              onClick={() => setSearchTerm('')}
              title="Xóa tìm kiếm"
            >
              <X size={14} />
            </button>
          )}
        </div>

        <CustomSelect
          value={selectedCourseFilter}
          onChange={handleCourseFilterChange}
          options={courseOptions}
          icon={<BookOpen size={14} />}
          ariaLabel="Lọc theo khóa học"
          defaultValue="ALL"
          className="tku-assignments-custom-select"
        />

        <CustomSelect
          value={selectedTypeFilter}
          onChange={handleTypeFilterChange}
          options={TYPE_OPTIONS}
          icon={<FilePenLine size={14} />}
          ariaLabel="Lọc theo loại bài tập"
          defaultValue="ALL"
          className="tku-assignments-custom-select"
        />

        <CustomSelect
          value={selectedStatusFilter}
          onChange={handleStatusFilterChange}
          options={STATUS_OPTIONS}
          icon={<Filter size={14} />}
          ariaLabel="Lọc theo trạng thái"
          defaultValue="ALL"
          className="tku-assignments-custom-select"
        />
      </section>

      {/* 4. Assignments Content: Loading State OR Empty State OR Rich Table */}
      {isLoading ? (
        <div className="tku-lecturer-loading-wrapper" style={{ minHeight: '320px' }} role="status" aria-live="polite">
          <Loader2 size={36} className="tku-lecturer-spin-icon" />
          <span>Đang tải danh sách bài tập từ hệ thống...</span>
        </div>
      ) : assignments.length === 0 ? (
        <section className="tku-assignments-empty-box">
          <div className="tku-assignments-empty-graphic">
            <FilePenLine size={44} className="tku-empty-icon" />
          </div>
          <h2 className="tku-assignments-empty-title">
            Chưa có bài tập hoặc đề kiểm tra nào
          </h2>
          <p className="tku-assignments-empty-desc">
            Hiện tại trong hệ thống chưa có dữ liệu bài tập hoặc bài kiểm tra. Hãy bắt đầu bằng cách bấm vào nút <strong>"Tạo bài tập / kiểm tra mới"</strong> ở góc trên bên phải để soạn đề thi.
          </p>
        </section>
      ) : filteredAssignments.length === 0 ? (
        <section className="tku-assignments-empty-box">
          <div className="tku-assignments-empty-graphic">
            <Search size={36} className="tku-empty-icon" />
          </div>
          <h2 className="tku-assignments-empty-title">
            Không tìm thấy bài tập phù hợp
          </h2>
          <p className="tku-assignments-empty-desc">
            Không có kết quả nào khớp với bộ lọc tìm kiếm hiện tại. Hãy thử thay đổi từ khóa hoặc bộ lọc của bạn.
          </p>
        </section>
      ) : (
        <section className="tku-assignments-table-card">
          <div className="tku-table-responsive">
            <table className="tku-assignments-table">
              <thead>
                <tr>
                  <th className="tku-asg-th-title">Tên bài tập & Khóa học</th>
                  <th className="tku-asg-th-type">Phân loại</th>
                  <th className="tku-asg-th-metric">Quy mô & Thang điểm</th>
                  <th className="tku-asg-th-time">Thời lượng & Hạn nộp</th>
                  <th className="tku-asg-th-status">Trạng thái</th>
                  <th className="tku-asg-th-actions">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {filteredAssignments.map((asg) => (
                  <tr key={asg.id}>
                    <td className="tku-asg-td-title">
                      <div className="tku-asg-title-cell">
                        <span className="tku-asg-title-text" title={asg.title}>
                          {asg.title}
                        </span>
                        <div className="tku-asg-course-sub">
                          <BookOpen size={12} />
                          <span>{asg.courseTitle}</span>
                        </div>
                      </div>
                    </td>

                    <td className="tku-asg-td-type">
                      <span
                        className={`tku-asg-type-badge ${
                          asg.type === 'EXAM'
                            ? 'tku-asg-type-badge--exam'
                            : asg.type === 'TEST'
                            ? 'tku-asg-type-badge--test'
                            : 'tku-asg-type-badge--quiz'
                        }`}
                      >
                        {asg.type === 'QUIZ' && 'Bài tập (Quiz)'}
                        {asg.type === 'TEST' && 'Kiểm tra 1 tiết'}
                        {asg.type === 'EXAM' && 'Thi học kỳ'}
                      </span>
                    </td>

                    <td className="tku-asg-td-metric">
                      <div className="tku-asg-metric-cell">
                        {/* Badges số câu hỏi và thang điểm */}
                        <div className="tku-asg-metric-badges">
                          <span className="tku-asg-stat-tag tku-asg-stat-tag--questions">
                            <FileQuestion size={12} className="tku-asg-tag-icon" />
                            <span><strong>{asg.questionCount ?? asg.questions?.length ?? 0}</strong> câu</span>
                          </span>
                          <span className="tku-asg-stat-tag tku-asg-stat-tag--score">
                            <Award size={12} className="tku-asg-tag-icon" />
                            <span><strong>{asg.totalScore}</strong> điểm</span>
                          </span>
                        </div>

                        {/* Số lần nộp bài của học sinh */}
                        {asg.assignedStudentsCount > 0 || (asg.submittedCount || 0) > 0 ? (
                          <div
                            className="tku-asg-submission-tag"
                            onClick={() =>
                              navigate(`/lecturer/results?assessmentId=${asg.id}`)
                            }
                            title={
                              asg.assignedStudentsCount > 0
                                ? `Số lần nộp: ${asg.submittedCount || 0} (${asg.assignedStudentsCount} học sinh). Bấm để xem kết quả chi tiết`
                                : `Số lần nộp: ${asg.submittedCount || 0}. Bấm để xem kết quả chi tiết`
                            }
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                navigate(`/lecturer/results?assessmentId=${asg.id}`);
                              }
                            }}
                          >
                            <Users size={12} className="tku-asg-submission-tag-icon" />
                            <span>
                              Lần nộp: <strong>{asg.submittedCount || 0}</strong>
                            </span>
                          </div>
                        ) : (
                          <div className="tku-asg-unassigned-tag">
                            <Users size={12} className="tku-asg-unassigned-icon" />
                            <span>Chưa giao học sinh</span>
                          </div>
                        )}
                      </div>
                    </td>

                    <td className="tku-asg-td-time">
                      <div className="tku-asg-time-cell">
                        <div className="tku-time-item tku-time-item--duration">
                          <Clock size={13} className="tku-time-icon-clock" />
                          <span>
                            {asg.durationMinutes
                              ? `${asg.durationMinutes} phút`
                              : 'Không giới hạn'}
                          </span>
                        </div>
                        {asg.dueDate ? (
                          <div className="tku-time-item tku-time-item--due">
                            <Calendar size={13} className="tku-time-icon-calendar" />
                            <span>
                              <span className="tku-time-due-label">Hạn:</span>{' '}
                              <strong className="tku-time-due-date">
                                {new Date(asg.dueDate).toLocaleDateString('vi-VN')}
                              </strong>
                            </span>
                          </div>
                        ) : (
                          <div className="tku-time-item tku-time-item--nodue">
                            <Calendar size={13} className="tku-time-icon-muted" />
                            <span>Không thời hạn</span>
                          </div>
                        )}
                      </div>
                    </td>

                    <td className="tku-asg-td-status">
                      <span
                        className={`tku-badge-status ${
                          asg.status === 'ASSIGNED'
                            ? 'tku-badge-status--assigned'
                            : asg.status === 'CLOSED'
                            ? 'tku-badge-status--closed'
                            : 'tku-badge-status--draft'
                        }`}
                      >
                        {asg.statusText ||
                          (asg.status === 'ASSIGNED'
                            ? 'Đang mở'
                            : asg.status === 'CLOSED'
                            ? 'Đã đóng'
                            : 'Bản nháp')}
                      </span>
                    </td>

                    <td className="tku-asg-td-actions">
                      <div className="tku-asg-row-actions">
                        {/* Quy trình biên soạn & thiết lập đề thi 3 bước (cho bài chưa mở / bản nháp / đã đóng) */}
                        {asg.status !== 'ASSIGNED' && (
                          <button
                            type="button"
                            className="tku-row-btn tku-row-btn--primary"
                            title="Biên soạn đề thi (Soạn câu hỏi → Thiết lập đáp án & thang điểm → Giao bài)"
                            onClick={() =>
                              navigate(`/lecturer/assignments/${asg.id}/questions`)
                            }
                          >
                            <Layers size={14} />
                            <span>Biên soạn đề thi</span>
                          </button>
                        )}

                        {/* Gửi thông báo / Nhắc nhở học sinh làm bài (cho bài tập đang mở) */}
                        {asg.status === 'ASSIGNED' && (
                          <button
                            type="button"
                            className="tku-row-btn-icon tku-row-btn-icon--notify"
                            title="Gửi thông báo / Nhắc nhở học sinh vào làm bài"
                            aria-label="Gửi thông báo nhắc nhở học sinh"
                            onClick={() => handleNotifyStudents(asg)}
                            disabled={isNotifyingId === asg.id}
                          >
                            {isNotifyingId === asg.id ? (
                              <Loader2 size={15} className="tku-spin-icon" />
                            ) : (
                              <Bell size={15} />
                            )}
                          </button>
                        )}

                        {/* Xem kết quả & thống kê */}
                        <button
                          type="button"
                          className="tku-row-btn tku-row-btn--results"
                          title="Xem kết quả làm bài & thống kê phổ điểm"
                          onClick={() =>
                            navigate(`/lecturer/results?assessmentId=${asg.id}`)
                          }
                        >
                          <BarChart3 size={14} />
                          <span>Thống kê kết quả</span>
                        </button>

                        {/* Chỉnh sửa thông tin cơ bản: Tên, khóa học, loại đề, thời lượng */}
                        <button
                          type="button"
                          className="tku-row-btn-icon tku-row-btn-icon--edit"
                          title="Chỉnh sửa thông tin bài tập (Tên, Loại bài, Thời lượng...)"
                          aria-label="Chỉnh sửa thông tin bài tập"
                          onClick={() =>
                            navigate(`/lecturer/assignments/${asg.id}/edit`)
                          }
                        >
                          <Pencil size={15} />
                        </button>

                        {/* Xóa bài tập */}
                        <button
                          type="button"
                          className="tku-row-btn-icon tku-row-btn-icon--danger"
                          title="Xóa bài tập này"
                          aria-label="Xóa bài tập này"
                          onClick={() => setDeleteTargetId(asg.id)}
                        >
                          <Trash2 size={15} />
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


      {/* Delete Confirmation Modal (Enhanced Academic UI) */}
      {deleteTargetId && (
        <div
          className="tku-modal-backdrop"
          onClick={() => setDeleteTargetId(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="tku-delete-modal-title"
        >
          <div
            className="tku-modal-card tku-modal-card--danger"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="tku-delete-modal-header">
              <div className="tku-delete-modal-icon-wrap">
                <AlertTriangle size={22} />
              </div>
              <div className="tku-delete-modal-heading">
                <h3 id="tku-delete-modal-title" className="tku-delete-modal-title">
                  Xác nhận xóa bài tập
                </h3>
                <p className="tku-delete-modal-subtitle">
                  Thao tác này sẽ gỡ bỏ dữ liệu vĩnh viễn khỏi khóa học.
                </p>
              </div>
              <button
                type="button"
                className="tku-modal-close"
                onClick={() => setDeleteTargetId(null)}
                aria-label="Đóng hộp thoại"
              >
                <X size={18} />
              </button>
            </div>

            <div className="tku-modal-body tku-delete-modal-body">
              {targetAssignment && (
                <div className="tku-delete-item-preview">
                  <div className="tku-delete-item-preview__badge">
                    <BookOpen size={12} />
                    <span>{targetAssignment.courseTitle || 'Khóa học'}</span>
                  </div>
                  <h4 className="tku-delete-item-preview__title" title={targetAssignment.title}>
                    {targetAssignment.title}
                  </h4>
                  <div className="tku-delete-item-preview__meta">
                    <span>{targetAssignment.questionCount || 0} câu hỏi</span>
                    <span className="tku-delete-item-sep">•</span>
                    <span>Lần nộp: <strong>{targetAssignment.submittedCount || 0}</strong></span>
                    {targetAssignment.statusText && (
                      <>
                        <span className="tku-delete-item-sep">•</span>
                        <span className="tku-delete-item-status">{targetAssignment.statusText}</span>
                      </>
                    )}
                  </div>
                </div>
              )}

              <div className="tku-delete-warning-callout">
                <AlertCircle size={16} className="tku-delete-warning-icon" />
                <p className="tku-delete-warning-text">
                  <strong>Cảnh báo học vụ:</strong> Sau khi xóa, học sinh sẽ không còn thấy bài tập này và toàn bộ kết quả bài nộp, điểm số, lịch sử làm bài sẽ không thể khôi phục.
                </p>
              </div>
            </div>

            <div className="tku-modal-footer">
              <button
                type="button"
                className="tku-btn-cancel-modal"
                onClick={() => setDeleteTargetId(null)}
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                className="tku-btn-danger-modal"
                onClick={handleConfirmDelete}
              >
                <Trash2 size={14} />
                <span>Xóa vĩnh viễn</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default LecturerAssignmentsPage;
