import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Globe,
  Loader2,
  Lock,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  lecturerService,
  type LecturerCourseItem,
  type QuestionBankItem,
  type QuestionBankResponse,
  type QuestionDifficultyLevel,
  type QuestionType,
} from '../../services/lecturer.service';
import { MathText } from '../../components/common/MathText';
import { toast } from '../../context/toastService';
import './lecturerQuestionBank.css';

const DIFFICULTY_META: Array<{
  value: QuestionDifficultyLevel;
  label: string;
}> = [
  { value: 'RECOGNITION', label: 'Nhận biết' },
  { value: 'UNDERSTANDING', label: 'Thông hiểu' },
  { value: 'APPLICATION', label: 'Vận dụng' },
  { value: 'HIGH_APPLICATION', label: 'Vận dụng cao' },
];

const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  SINGLE_CHOICE: 'Trắc nghiệm 1 đáp án',
  MULTIPLE_CHOICE: 'Trắc nghiệm nhiều đáp án',
  TRUE_FALSE: 'Đúng / Sai',
  TEXT: 'Tự luận',
};

interface FormOptionRow {
  content: string;
  isCorrect: boolean;
}

interface QuestionBankModalState {
  mode: 'create' | 'edit';
  itemId?: string;
  courseId: string;
  topic: string;
  difficulty: QuestionDifficultyLevel;
  type: QuestionType;
  content: string;
  solutionText: string;
  isShared: boolean;
  options: FormOptionRow[];
}

const buildDefaultOptions = (type: QuestionType): FormOptionRow[] => {
  if (type === 'TRUE_FALSE') {
    return [
      { content: 'Đúng', isCorrect: true },
      { content: 'Sai', isCorrect: false },
    ];
  }
  if (type === 'TEXT') return [];
  return [
    { content: '', isCorrect: true },
    { content: '', isCorrect: false },
    { content: '', isCorrect: false },
    { content: '', isCorrect: false },
  ];
};

export const LecturerQuestionBankPage: React.FC = () => {
  const [courses, setCourses] = useState<LecturerCourseItem[]>([]);
  const [bankData, setBankData] = useState<QuestionBankResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const [scope, setScope] = useState<'ALL' | 'MINE' | 'SHARED'>('ALL');
  const [courseFilter, setCourseFilter] = useState<string>('ALL');
  const [topicFilter, setTopicFilter] = useState<string>('ALL');
  const [difficultyFilter, setDifficultyFilter] = useState<string>('ALL');
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [searchKeyword, setSearchKeyword] = useState<string>('');

  const [modal, setModal] = useState<QuestionBankModalState | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Fetch teacher's courses once on mount
  useEffect(() => {
    let mounted = true;
    lecturerService
      .getMyCourses()
      .then((res) => {
        if (mounted) setCourses(res.courses || []);
      })
      .catch(() => {
        // Bỏ qua nếu không tải được danh sách khóa lọc phụ
      });
    return () => {
      mounted = false;
    };
  }, []);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const bankRes = await lecturerService.getQuestionBank({
        scope,
        courseId: courseFilter,
        topic: topicFilter,
        difficulty: difficultyFilter,
        type: typeFilter,
        search: searchKeyword,
      });
      setBankData(bankRes);
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : 'Không thể tải ngân hàng câu hỏi.',
      );
    } finally {
      setIsLoading(false);
    }
  }, [scope, courseFilter, topicFilter, difficultyFilter, typeFilter, searchKeyword]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadData();
    }, 150);
    return () => clearTimeout(timer);
  }, [loadData]);

  const openCreateModal = useCallback(() => {
    setModal({
      mode: 'create',
      courseId: courseFilter !== 'ALL' && courseFilter !== 'GENERAL' ? courseFilter : '',
      topic: topicFilter !== 'ALL' ? topicFilter : '',
      difficulty: 'UNDERSTANDING',
      type: 'SINGLE_CHOICE',
      content: '',
      solutionText: '',
      isShared: true,
      options: buildDefaultOptions('SINGLE_CHOICE'),
    });
  }, [courseFilter, topicFilter]);

  const openEditModal = useCallback((item: QuestionBankItem) => {
    setModal({
      mode: 'edit',
      itemId: item.id,
      courseId: item.courseId || '',
      topic: item.topic,
      difficulty: item.difficulty,
      type: item.type,
      content: item.content,
      solutionText: item.solutionText || '',
      isShared: item.isShared,
      options:
        item.options.length > 0
          ? item.options.map((o) => ({ content: o.content, isCorrect: o.isCorrect }))
          : buildDefaultOptions(item.type),
    });
  }, []);

  const handleSaveModal = useCallback(async () => {
    if (!modal) return;
    if (!modal.topic.trim()) {
      toast.warning('Vui lòng nhập tên chương hoặc chuyên đề.');
      return;
    }
    if (!modal.content.trim()) {
      toast.warning('Nội dung câu hỏi không được để trống.');
      return;
    }

    setIsSaving(true);
    try {
      const payload = {
        courseId: modal.courseId || null,
        topic: modal.topic.trim(),
        difficulty: modal.difficulty,
        type: modal.type,
        content: modal.content.trim(),
        solutionText: modal.solutionText.trim() || null,
        isShared: modal.isShared,
        options:
          modal.type === 'TEXT'
            ? []
            : modal.options
                .filter((o) => o.content.trim().length > 0)
                .map((o, idx) => ({
                  content: o.content.trim(),
                  isCorrect: o.isCorrect,
                  sortOrder: idx + 1,
                })),
      };

      if (modal.mode === 'edit' && modal.itemId) {
        await lecturerService.updateQuestionBankItem(modal.itemId, payload);
        toast.success('Đã cập nhật câu hỏi trong ngân hàng.');
      } else {
        await lecturerService.createQuestionBankItem(payload);
        toast.success('Đã thêm câu hỏi vào ngân hàng câu hỏi.');
      }
      setModal(null);
      await loadData();
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : 'Không thể lưu câu hỏi.',
      );
    } finally {
      setIsSaving(false);
    }
  }, [modal, loadData]);

  const handleDelete = useCallback(
    async (item: QuestionBankItem) => {
      if (!window.confirm('Bạn có chắc chắn muốn xóa câu hỏi này khỏi ngân hàng không?')) {
        return;
      }
      try {
        await lecturerService.deleteQuestionBankItem(item.id);
        toast.success('Đã xóa câu hỏi khỏi ngân hàng.');
        await loadData();
      } catch (err: unknown) {
        toast.error(err instanceof Error ? err.message : 'Không thể xóa câu hỏi.');
      }
    },
    [loadData],
  );

  const items = useMemo(() => bankData?.items || [], [bankData]);
  const stats = bankData?.stats;

  return (
    <div className="tku-qbank-page">
      <header className="tku-qbank-header">
        <div>
          <h1 className="tku-qbank-title">Ngân hàng câu hỏi dùng chung</h1>
          <p className="tku-qbank-subtitle">
            Phân loại câu hỏi theo chuyên đề và 4 mức độ nhận thức để bốc nhanh khi tạo đề thi.
          </p>
        </div>

        <button
          type="button"
          className="tku-qbank-primary-btn"
          onClick={openCreateModal}
        >
          <Plus size={16} />
          <span>Thêm câu hỏi vào kho</span>
        </button>
      </header>

      <section className="tku-qbank-stats">
        <div className="tku-qbank-stat">
          <span className="tku-qbank-stat__label">Tổng câu hỏi hiển thị</span>
          <span className="tku-qbank-stat__value">{stats?.total ?? 0}</span>
        </div>
        {DIFFICULTY_META.map((d) => (
          <div key={d.value} className="tku-qbank-stat">
            <span className="tku-qbank-stat__label">{d.label}</span>
            <span className="tku-qbank-stat__value">
              {stats?.byDifficulty?.[d.value] ?? 0}
            </span>
          </div>
        ))}
      </section>

      <section className="tku-qbank-filters">
        <div className="tku-qbank-scope-tabs">
          {(
            [
              { key: 'ALL', label: 'Tất cả kho khả dụng' },
              { key: 'MINE', label: 'Câu hỏi tôi tạo' },
              { key: 'SHARED', label: 'Kho dùng chung toàn hệ thống' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              className={`tku-qbank-scope-btn ${scope === tab.key ? 'is-active' : ''}`}
              onClick={() => setScope(tab.key)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="tku-qbank-filter-row">
          <div className="tku-qbank-search-box">
            <Search size={15} />
            <input
              type="text"
              className="tku-qbank-input"
              placeholder="Tìm nội dung hoặc chuyên đề..."
              value={searchKeyword}
              onChange={(e) => setSearchKeyword(e.target.value)}
            />
          </div>

          <select
            className="tku-qbank-select"
            value={courseFilter}
            onChange={(e) => setCourseFilter(e.target.value)}
            aria-label="Lọc theo khóa học"
          >
            <option value="ALL">Tất cả khóa học</option>
            <option value="GENERAL">Kho chung mọi khóa</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>

          <select
            className="tku-qbank-select"
            value={topicFilter}
            onChange={(e) => setTopicFilter(e.target.value)}
            aria-label="Lọc theo chuyên đề"
          >
            <option value="ALL">Tất cả chuyên đề</option>
            {(bankData?.topics || []).map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <select
            className="tku-qbank-select"
            value={difficultyFilter}
            onChange={(e) => setDifficultyFilter(e.target.value)}
            aria-label="Lọc theo mức độ"
          >
            <option value="ALL">Tất cả mức độ</option>
            {DIFFICULTY_META.map((d) => (
              <option key={d.value} value={d.value}>
                {d.label}
              </option>
            ))}
          </select>

          <select
            className="tku-qbank-select"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            aria-label="Lọc theo loại câu hỏi"
          >
            <option value="ALL">Tất cả dạng câu hỏi</option>
            {(Object.keys(QUESTION_TYPE_LABELS) as QuestionType[]).map((key) => (
              <option key={key} value={key}>
                {QUESTION_TYPE_LABELS[key]}
              </option>
            ))}
          </select>
        </div>
      </section>

      {isLoading ? (
        <div className="tku-lecturer-loading-wrapper" style={{ minHeight: '260px' }}>
          <Loader2 size={32} className="tku-lecturer-spin-icon" />
          <span>Đang tải ngân hàng câu hỏi...</span>
        </div>
      ) : items.length === 0 ? (
        <div className="tku-qbank-empty">
          <Database size={34} />
          <strong>Chưa có câu hỏi nào phù hợp trong ngân hàng</strong>
          <p style={{ margin: 0, fontSize: '13px' }}>
            Bạn có thể thêm trực tiếp câu hỏi mới hoặc bấm "Lưu vào ngân hàng" ngay trong màn hình soạn đề.
          </p>
        </div>
      ) : (
        <div className="tku-qbank-list">
          {items.map((item) => (
            <article key={item.id} className="tku-qbank-card">
              <div className="tku-qbank-card__top">
                <div className="tku-qbank-badges">
                  <span className="tku-qbank-badge tku-qbank-badge--topic">
                    {item.topic}
                  </span>
                  <span className={`tku-qbank-badge tku-qbank-badge--${item.difficulty}`}>
                    {item.difficultyText}
                  </span>
                  <span className="tku-qbank-badge tku-qbank-badge--neutral">
                    {QUESTION_TYPE_LABELS[item.type]}
                  </span>
                  <span className="tku-qbank-badge tku-qbank-badge--neutral">
                    {item.isShared ? (
                      <>
                        <Globe size={11} />
                        <span>Dùng chung</span>
                      </>
                    ) : (
                      <>
                        <Lock size={11} />
                        <span>Riêng tư</span>
                      </>
                    )}
                  </span>
                </div>

                {item.isOwner && (
                  <div className="tku-qbank-card__actions">
                    <button
                      type="button"
                      className="tku-qbank-icon-btn"
                      onClick={() => openEditModal(item)}
                    >
                      <Pencil size={13} />
                      <span>Sửa</span>
                    </button>
                    <button
                      type="button"
                      className="tku-qbank-icon-btn tku-qbank-icon-btn--danger"
                      onClick={() => void handleDelete(item)}
                    >
                      <Trash2 size={13} />
                      <span>Xóa</span>
                    </button>
                  </div>
                )}
              </div>

              <div className="tku-qbank-question-text">
                <MathText content={item.content} />
              </div>

              {item.options.length > 0 && (
                <div className="tku-qbank-options">
                  {item.options.map((opt, idx) => (
                    <div
                      key={opt.id}
                      className={`tku-qbank-option ${opt.isCorrect ? 'is-correct' : ''}`}
                    >
                      {opt.isCorrect && <CheckCircle2 size={14} />}
                      <span>
                        <strong>{String.fromCharCode(65 + idx)}.</strong>{' '}
                        <MathText content={opt.content} />
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div className="tku-qbank-card__footer">
                <span>
                  Tác giả: <strong>{item.teacherName}</strong>
                  {item.courseTitle ? ` • Khóa: ${item.courseTitle}` : ' • Kho chung'}
                </span>
                <span>
                  <Sparkles size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                  Đã sử dụng trong {item.usageCount} lượt tạo đề
                </span>
              </div>
            </article>
          ))}
        </div>
      )}

      {modal && (
        <div
          className="tku-qbank-modal-overlay"
          onClick={() => !isSaving && setModal(null)}
        >
          <div className="tku-qbank-modal" onClick={(e) => e.stopPropagation()}>
            <div className="tku-qbank-modal__header">
              <h3>
                {modal.mode === 'create'
                  ? 'Thêm câu hỏi mới vào Ngân hàng'
                  : 'Chỉnh sửa câu hỏi trong Ngân hàng'}
              </h3>
              <button
                type="button"
                className="tku-qbank-icon-btn"
                onClick={() => !isSaving && setModal(null)}
              >
                <X size={16} />
              </button>
            </div>

            <div className="tku-qbank-modal__body">
              <div className="tku-qbank-form-grid">
                <div className="tku-qbank-field">
                  <label>Chuyên đề / Chương *</label>
                  <input
                    type="text"
                    className="tku-qbank-input"
                    placeholder="Ví dụ: Este - Lipit, Hidrocacbon..."
                    value={modal.topic}
                    onChange={(e) => setModal({ ...modal, topic: e.target.value })}
                  />
                </div>

                <div className="tku-qbank-field">
                  <label>Mức độ nhận thức</label>
                  <select
                    className="tku-qbank-select"
                    value={modal.difficulty}
                    onChange={(e) =>
                      setModal({
                        ...modal,
                        difficulty: e.target.value as QuestionDifficultyLevel,
                      })
                    }
                  >
                    {DIFFICULTY_META.map((d) => (
                      <option key={d.value} value={d.value}>
                        {d.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="tku-qbank-field">
                  <label>Khóa học gắn kèm</label>
                  <select
                    className="tku-qbank-select"
                    value={modal.courseId}
                    onChange={(e) => setModal({ ...modal, courseId: e.target.value })}
                  >
                    <option value="">Kho chung toàn hệ thống</option>
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="tku-qbank-field">
                  <label>Loại câu hỏi</label>
                  <select
                    className="tku-qbank-select"
                    value={modal.type}
                    onChange={(e) => {
                      const nextType = e.target.value as QuestionType;
                      setModal({
                        ...modal,
                        type: nextType,
                        options: buildDefaultOptions(nextType),
                      });
                    }}
                  >
                    {(Object.keys(QUESTION_TYPE_LABELS) as QuestionType[]).map((key) => (
                      <option key={key} value={key}>
                        {QUESTION_TYPE_LABELS[key]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="tku-qbank-field">
                <label>Nội dung câu hỏi (Hỗ trợ LaTeX $...$) *</label>
                <textarea
                  rows={3}
                  className="tku-qbank-textarea"
                  placeholder="Nhập đề bài câu hỏi..."
                  value={modal.content}
                  onChange={(e) => setModal({ ...modal, content: e.target.value })}
                />
              </div>

              {modal.type !== 'TEXT' && (
                <div className="tku-qbank-field">
                  <label>Đáp án trắc nghiệm (tích vào đáp án đúng)</label>
                  <div className="tku-qbank-opt-editor">
                    {modal.options.map((opt, idx) => (
                      <div key={idx} className="tku-qbank-opt-row">
                        <input
                          type={modal.type === 'MULTIPLE_CHOICE' ? 'checkbox' : 'radio'}
                          name="qbank-correct-opt"
                          checked={opt.isCorrect}
                          onChange={() => {
                            const nextOpts = modal.options.map((o, oIdx) => {
                              if (modal.type === 'MULTIPLE_CHOICE') {
                                return oIdx === idx ? { ...o, isCorrect: !o.isCorrect } : o;
                              }
                              return { ...o, isCorrect: oIdx === idx };
                            });
                            setModal({ ...modal, options: nextOpts });
                          }}
                        />
                        <input
                          type="text"
                          className="tku-qbank-input"
                          placeholder={`Đáp án ${String.fromCharCode(65 + idx)}`}
                          value={opt.content}
                          onChange={(e) => {
                            const nextOpts = modal.options.map((o, oIdx) =>
                              oIdx === idx ? { ...o, content: e.target.value } : o,
                            );
                            setModal({ ...modal, options: nextOpts });
                          }}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="tku-qbank-field">
                <label>Lời giải chi tiết (tùy chọn)</label>
                <textarea
                  rows={2}
                  className="tku-qbank-textarea"
                  placeholder="Hướng dẫn giải nhanh để dùng lại khi bốc vào đề..."
                  value={modal.solutionText}
                  onChange={(e) => setModal({ ...modal, solutionText: e.target.value })}
                />
              </div>

              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  fontSize: '13.5px',
                  fontWeight: 600,
                  color: '#1e293b',
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={modal.isShared}
                  onChange={(e) => setModal({ ...modal, isShared: e.target.checked })}
                />
                <span>Chia sẻ câu hỏi này vào Ngân hàng dùng chung cho các giảng viên khác</span>
              </label>
            </div>

            <div className="tku-qbank-modal__footer">
              <button
                type="button"
                className="tku-qbank-secondary-btn"
                disabled={isSaving}
                onClick={() => setModal(null)}
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                className="tku-qbank-primary-btn"
                disabled={isSaving}
                onClick={() => void handleSaveModal()}
              >
                {isSaving ? <Loader2 size={15} className="tku-lecturer-spin-icon" /> : null}
                <span>{modal.mode === 'create' ? 'Lưu vào ngân hàng' : 'Cập nhật câu hỏi'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default LecturerQuestionBankPage;
