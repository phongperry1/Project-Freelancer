import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Database,
  Globe,
  ImagePlus,
  Layers,
  ListFilter,
  Loader2,
  Lock,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { CustomSelect, type CustomSelectOption } from '../../components/common/CustomSelect';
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
  tone: 'emerald' | 'blue' | 'amber' | 'rose';
  icon: React.ComponentType<{ size?: number }>;
}> = [
  { value: 'RECOGNITION', label: 'Nhận biết', tone: 'emerald', icon: BookOpen },
  { value: 'UNDERSTANDING', label: 'Thông hiểu', tone: 'blue', icon: Sparkles },
  { value: 'APPLICATION', label: 'Vận dụng', tone: 'amber', icon: Layers },
  { value: 'HIGH_APPLICATION', label: 'Vận dụng cao', tone: 'rose', icon: Award },
];

const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  SINGLE_CHOICE: 'Trắc nghiệm 1 đáp án',
  MULTIPLE_CHOICE: 'Trắc nghiệm nhiều đáp án',
  TRUE_FALSE: 'Đúng / Sai',
  TEXT: 'Tự luận',
};

interface FormOptionRow {
  content: string;
  imageUrl?: string | null;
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
  imageUrl: string | null;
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
  const [uploadingImageKey, setUploadingImageKey] = useState<string | null>(null);
  const requestIdRef = useRef(0);
  const prevSearchRef = useRef(searchKeyword);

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
    const reqId = ++requestIdRef.current;
    try {
      const bankRes = await lecturerService.getQuestionBank({
        scope,
        courseId: courseFilter,
        topic: topicFilter,
        difficulty: difficultyFilter,
        type: typeFilter,
        search: searchKeyword,
      });
      if (reqId === requestIdRef.current) {
        setBankData(bankRes);
      }
    } catch (err: unknown) {
      if (reqId === requestIdRef.current) {
        toast.error(
          err instanceof Error ? err.message : 'Không thể tải ngân hàng câu hỏi.',
        );
      }
    } finally {
      if (reqId === requestIdRef.current) {
        setIsLoading(false);
      }
    }
  }, [scope, courseFilter, topicFilter, difficultyFilter, typeFilter, searchKeyword]);

  useEffect(() => {
    const isSearchTyping = prevSearchRef.current !== searchKeyword;
    prevSearchRef.current = searchKeyword;

    if (!isSearchTyping) {
      void loadData();
      return;
    }

    const timer = setTimeout(() => {
      void loadData();
    }, 150);
    return () => clearTimeout(timer);
  }, [loadData, searchKeyword]);

  const openCreateModal = useCallback(() => {
    setModal({
      mode: 'create',
      courseId: courseFilter !== 'ALL' && courseFilter !== 'GENERAL' ? courseFilter : '',
      topic: topicFilter !== 'ALL' ? topicFilter : '',
      difficulty: 'UNDERSTANDING',
      type: 'SINGLE_CHOICE',
      content: '',
      imageUrl: null,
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
      imageUrl: item.imageUrl || null,
      solutionText: item.solutionText || '',
      isShared: item.isShared,
      options:
        item.options.length > 0
          ? item.options.map((o) => ({
              content: o.content,
              imageUrl: o.imageUrl || null,
              isCorrect: o.isCorrect,
            }))
          : buildDefaultOptions(item.type),
    });
  }, []);

  const updateModalField = useCallback(
    (patch: Partial<QuestionBankModalState>) => {
      setModal((prev) => (prev ? { ...prev, ...patch } : prev));
    },
    [],
  );

  const updateModalOption = useCallback(
    (optionIndex: number, patch: Partial<FormOptionRow>) => {
      setModal((prev) =>
        prev
          ? {
              ...prev,
              options: prev.options.map((opt, idx) =>
                idx === optionIndex ? { ...opt, ...patch } : opt,
              ),
            }
          : prev,
      );
    },
    [],
  );

  const toggleModalOptionCorrect = useCallback((optionIndex: number) => {
    setModal((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        options: prev.options.map((opt, idx) =>
          prev.type === 'MULTIPLE_CHOICE'
            ? idx === optionIndex
              ? { ...opt, isCorrect: !opt.isCorrect }
              : opt
            : { ...opt, isCorrect: idx === optionIndex },
        ),
      };
    });
  }, []);

  const handleUploadBankImage = useCallback(
    async (file: File | undefined, targetKey: 'question' | number) => {
      if (!file) return;
      const keyStr = targetKey === 'question' ? 'question' : `opt-${targetKey}`;
      setUploadingImageKey(keyStr);
      try {
        const { url } = await lecturerService.uploadQuestionImage(file);
        setModal((prev) => {
          if (!prev) return prev;
          if (targetKey === 'question') {
            return { ...prev, imageUrl: url };
          }
          return {
            ...prev,
            options: prev.options.map((o, idx) =>
              idx === targetKey ? { ...o, imageUrl: url } : o,
            ),
          };
        });
        toast.success('Đã tải ảnh minh họa lên thành công.');
      } catch (err: unknown) {
        toast.error(err instanceof Error ? err.message : 'Không thể tải ảnh minh họa.');
      } finally {
        setUploadingImageKey(null);
      }
    },
    [],
  );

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
        imageUrl: modal.imageUrl || null,
        solutionText: modal.solutionText.trim() || null,
        isShared: modal.isShared,
        options:
          modal.type === 'TEXT'
            ? []
            : modal.options
                .filter((o) => o.content.trim().length > 0 || Boolean(o.imageUrl))
                .map((o, idx) => ({
                  content: o.content.trim() || (o.imageUrl ? `Hình ${String.fromCharCode(65 + idx)}` : ''),
                  imageUrl: o.imageUrl || null,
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

  const courseOptions = useMemo<CustomSelectOption[]>(
    () => [
      { value: 'ALL', label: 'Tất cả khóa học' },
      { value: 'GENERAL', label: 'Kho chung mọi khóa' },
      ...courses.map((c) => ({ value: c.id, label: c.title })),
    ],
    [courses],
  );

  const topicOptions = useMemo<CustomSelectOption[]>(
    () => [
      { value: 'ALL', label: 'Tất cả chuyên đề' },
      ...(bankData?.topics || []).map((t) => ({ value: t, label: t })),
    ],
    [bankData?.topics],
  );

  const modalCourseOptions = useMemo<CustomSelectOption[]>(
    () => [
      { value: '', label: 'Kho chung toàn hệ thống' },
      ...courses.map((c) => ({ value: c.id, label: c.title })),
    ],
    [courses],
  );

  const modalDifficultyOptions = useMemo<CustomSelectOption[]>(
    () => DIFFICULTY_META.map((d) => ({ value: d.value, label: d.label })),
    [],
  );

  const modalTypeOptions = useMemo<CustomSelectOption[]>(
    () =>
      (Object.keys(QUESTION_TYPE_LABELS) as QuestionType[]).map((key) => ({
        value: key,
        label: QUESTION_TYPE_LABELS[key],
      })),
    [],
  );

  const difficultyOptions = useMemo<CustomSelectOption[]>(
    () => [{ value: 'ALL', label: 'Tất cả mức độ' }, ...modalDifficultyOptions],
    [modalDifficultyOptions],
  );

  const typeOptions = useMemo<CustomSelectOption[]>(
    () => [{ value: 'ALL', label: 'Tất cả dạng câu hỏi' }, ...modalTypeOptions],
    [modalTypeOptions],
  );

  return (
    <div className="tku-qbank-page">
      <section className="tku-qbank-banner">
        <div className="tku-qbank-banner__content">
          <div className="tku-qbank-banner__pill">
            <Sparkles size={13} />
            <span>Kho học liệu &amp; Chuẩn hóa đề thi</span>
          </div>
          <h1 className="tku-qbank-banner__title">Ngân hàng câu hỏi dùng chung</h1>
          <p className="tku-qbank-banner__desc">
            Phân loại câu hỏi theo chuyên đề và 4 mức độ nhận thức để bốc nhanh khi tạo đề thi.
          </p>
        </div>

        <button
          type="button"
          className="tku-qbank-banner-btn"
          onClick={openCreateModal}
        >
          <Plus size={16} />
          <span>Thêm câu hỏi vào kho</span>
        </button>
      </section>

      <section className="tku-qbank-stats">
        <div className="tku-qbank-stat">
          <div className="tku-qbank-stat__icon tku-qbank-stat__icon--slate">
            <Database size={20} />
          </div>
          <div className="tku-qbank-stat__info">
            <span className="tku-qbank-stat__label">Tổng câu hỏi hiển thị</span>
            <span className="tku-qbank-stat__value">{stats?.total ?? 0}</span>
          </div>
        </div>
        {DIFFICULTY_META.map((d) => {
          const IconComp = d.icon;
          return (
            <div key={d.value} className="tku-qbank-stat">
              <div className={`tku-qbank-stat__icon tku-qbank-stat__icon--${d.tone}`}>
                <IconComp size={20} />
              </div>
              <div className="tku-qbank-stat__info">
                <span className="tku-qbank-stat__label">{d.label}</span>
                <span className="tku-qbank-stat__value">
                  {stats?.byDifficulty?.[d.value] ?? 0}
                </span>
              </div>
            </div>
          );
        })}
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
            <Search size={16} className="tku-qbank-search-icon" />
            <input
              type="text"
              className="tku-qbank-input"
              placeholder="Tìm nội dung hoặc chuyên đề..."
              value={searchKeyword}
              onChange={(e) => setSearchKeyword(e.target.value)}
            />
            {searchKeyword && (
              <button
                type="button"
                className="tku-qbank-search-clear"
                onClick={() => setSearchKeyword('')}
                aria-label="Xóa từ khóa tìm kiếm"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <CustomSelect
            value={courseFilter}
            onChange={setCourseFilter}
            options={courseOptions}
            icon={<BookOpen size={14} />}
            ariaLabel="Lọc theo khóa học"
            defaultValue="ALL"
            className="tku-qbank-custom-select"
          />

          <CustomSelect
            value={topicFilter}
            onChange={setTopicFilter}
            options={topicOptions}
            icon={<Tag size={14} />}
            ariaLabel="Lọc theo chuyên đề"
            defaultValue="ALL"
            className="tku-qbank-custom-select"
          />

          <CustomSelect
            value={difficultyFilter}
            onChange={setDifficultyFilter}
            options={difficultyOptions}
            icon={<Layers size={14} />}
            ariaLabel="Lọc theo mức độ"
            defaultValue="ALL"
            className="tku-qbank-custom-select"
          />

          <CustomSelect
            value={typeFilter}
            onChange={setTypeFilter}
            options={typeOptions}
            icon={<ListFilter size={14} />}
            ariaLabel="Lọc theo loại câu hỏi"
            defaultValue="ALL"
            className="tku-qbank-custom-select"
          />
        </div>
      </section>

      {isLoading && !bankData ? (
        <div className="tku-lecturer-loading-wrapper" style={{ minHeight: '260px' }}>
          <Loader2 size={32} className="tku-lecturer-spin-icon" />
          <span>Đang tải ngân hàng câu hỏi...</span>
        </div>
      ) : items.length === 0 ? (
        <div className="tku-qbank-empty">
          <div className="tku-qbank-empty__icon" aria-hidden="true">
            <Database size={28} />
          </div>
          <strong>Chưa có câu hỏi nào phù hợp trong ngân hàng</strong>
          <p className="tku-qbank-empty__desc">
            Bạn có thể thêm trực tiếp câu hỏi mới hoặc bấm &ldquo;Lưu vào ngân hàng&rdquo; ngay trong màn hình soạn đề.
          </p>
          <button
            type="button"
            className="tku-qbank-primary-btn"
            onClick={openCreateModal}
          >
            <Plus size={15} />
            <span>Thêm câu hỏi vào kho</span>
          </button>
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
                {item.imageUrl && (
                  <img
                    src={item.imageUrl}
                    alt="Hình minh họa câu hỏi"
                    className="tku-qbank-question-img"
                  />
                )}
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
                        {opt.imageUrl && (
                          <img
                            src={opt.imageUrl}
                            alt={`Hình đáp án ${String.fromCharCode(65 + idx)}`}
                            className="tku-qbank-opt-img"
                          />
                        )}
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
                <span className="tku-qbank-footer-meta">
                  <Sparkles size={12} />
                  <span>Đã sử dụng trong {item.usageCount} lượt tạo đề</span>
                </span>
              </div>
            </article>
          ))}
        </div>
      )}

      {modal && (
        <div
          className="tku-qbank-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="tku-qbank-modal-title"
          onClick={() => !isSaving && setModal(null)}
        >
          <div className="tku-qbank-modal" onClick={(e) => e.stopPropagation()}>
            <div className="tku-qbank-modal__header">
              <div className="tku-qbank-modal__title-wrap">
                <div className="tku-qbank-modal__icon">
                  {modal.mode === 'create' ? <Database size={18} /> : <Pencil size={18} />}
                </div>
                <div>
                  <h3 id="tku-qbank-modal-title">
                    {modal.mode === 'create'
                      ? 'Thêm câu hỏi mới vào Ngân hàng'
                      : 'Chỉnh sửa câu hỏi trong Ngân hàng'}
                  </h3>
                  <p className="tku-qbank-modal__subtitle">
                    Phân loại theo chuyên đề, mức độ Bloom và hỗ trợ công thức LaTeX.
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="tku-qbank-modal__close"
                aria-label="Đóng hộp thoại"
                disabled={isSaving}
                onClick={() => !isSaving && setModal(null)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="tku-qbank-modal__body">
              <div className="tku-qbank-form-grid">
                <div className="tku-qbank-field">
                  <label>
                    Chuyên đề / Chương <span className="tku-qbank-required">*</span>
                  </label>
                  <input
                    type="text"
                    className="tku-qbank-input"
                    placeholder="Ví dụ: Este - Lipit, Hidrocacbon..."
                    value={modal.topic}
                    onChange={(e) => updateModalField({ topic: e.target.value })}
                  />
                </div>

                <div className="tku-qbank-field">
                  <label>Mức độ nhận thức</label>
                  <CustomSelect
                    className="tku-qbank-custom-select tku-qbank-modal-select"
                    icon={<Layers size={14} />}
                    ariaLabel="Mức độ nhận thức"
                    defaultValue={modal.difficulty}
                    value={modal.difficulty}
                    options={modalDifficultyOptions}
                    onChange={(value) =>
                      updateModalField({ difficulty: value as QuestionDifficultyLevel })
                    }
                  />
                </div>

                <div className="tku-qbank-field">
                  <label>Khóa học gắn kèm</label>
                  <CustomSelect
                    className="tku-qbank-custom-select tku-qbank-modal-select"
                    icon={<BookOpen size={14} />}
                    ariaLabel="Khóa học gắn kèm"
                    defaultValue={modal.courseId}
                    value={modal.courseId}
                    options={modalCourseOptions}
                    onChange={(value) => updateModalField({ courseId: value })}
                  />
                </div>

                <div className="tku-qbank-field">
                  <label>Loại câu hỏi</label>
                  <CustomSelect
                    className="tku-qbank-custom-select tku-qbank-modal-select"
                    icon={<ListFilter size={14} />}
                    ariaLabel="Loại câu hỏi"
                    defaultValue={modal.type}
                    value={modal.type}
                    options={modalTypeOptions}
                    onChange={(value) => {
                      const nextType = value as QuestionType;
                      updateModalField({
                        type: nextType,
                        options: buildDefaultOptions(nextType),
                      });
                    }}
                  />
                </div>
              </div>

              <div className="tku-qbank-field">
                <div className="tku-qbank-field__header">
                  <label>
                    Nội dung câu hỏi <span className="tku-qbank-required">*</span>
                  </label>
                  <span className="tku-qbank-hint-pill">Hỗ trợ LaTeX $...$</span>
                </div>
                <textarea
                  rows={3}
                  className="tku-qbank-textarea"
                  placeholder="Nhập đề bài câu hỏi (ví dụ: Cho $m$ gam Fe tác dụng với dung dịch $HNO_3$ loãng...)"
                  value={modal.content}
                  onChange={(e) => updateModalField({ content: e.target.value })}
                />
                <div className="tku-qbank-media-toolbar">
                  <label className="tku-qbank-media-btn">
                    {uploadingImageKey === 'question' ? (
                      <Loader2 size={14} className="tku-lecturer-spin-icon" />
                    ) : (
                      <ImagePlus size={14} />
                    )}
                    <span>{modal.imageUrl ? 'Đổi ảnh đề bài' : 'Chèn ảnh thí nghiệm / đồ thị'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      style={{ display: 'none' }}
                      disabled={uploadingImageKey !== null}
                      onChange={(e) => {
                        void handleUploadBankImage(e.target.files?.[0], 'question');
                        e.target.value = '';
                      }}
                    />
                  </label>
                  {modal.imageUrl && (
                    <button
                      type="button"
                      className="tku-qbank-media-btn tku-qbank-media-btn--danger"
                      onClick={() => updateModalField({ imageUrl: null })}
                    >
                      <X size={14} />
                      <span>Xóa ảnh</span>
                    </button>
                  )}
                </div>
                {modal.imageUrl && (
                  <div className="tku-qbank-media-preview">
                    <img src={modal.imageUrl} alt="Preview đề bài" />
                  </div>
                )}
              </div>

              {modal.type !== 'TEXT' && (
                <div className="tku-qbank-field">
                  <div className="tku-qbank-field__header">
                    <label>Đáp án trắc nghiệm</label>
                    <span className="tku-qbank-field__hint">
                      {modal.type === 'MULTIPLE_CHOICE'
                        ? 'Tích chọn các đáp án đúng — hỗ trợ kèm ảnh'
                        : 'Chọn 1 đáp án đúng — hỗ trợ kèm ảnh'}
                    </span>
                  </div>
                  <div className="tku-qbank-opt-editor">
                    {modal.options.map((opt, idx) => {
                      const letter = String.fromCharCode(65 + idx);
                      return (
                        <div
                          key={idx}
                          className={`tku-qbank-opt-card ${opt.isCorrect ? 'is-correct' : ''}`}
                        >
                          <div className="tku-qbank-opt-row">
                            <label
                              className="tku-qbank-opt-check"
                              title={
                                opt.isCorrect ? 'Đáp án đúng' : `Đánh dấu đáp án ${letter} đúng`
                              }
                            >
                              <input
                                type={modal.type === 'MULTIPLE_CHOICE' ? 'checkbox' : 'radio'}
                                name="qbank-correct-opt"
                                checked={opt.isCorrect}
                                onChange={() => toggleModalOptionCorrect(idx)}
                              />
                              <span className="tku-qbank-opt-letter">{letter}</span>
                            </label>
                            <input
                              type="text"
                              className="tku-qbank-opt-input"
                              placeholder={`Nhập nội dung đáp án ${letter}...`}
                              value={opt.content}
                              onChange={(e) => updateModalOption(idx, { content: e.target.value })}
                            />
                            <label
                              title="Chèn ảnh minh họa cho đáp án này"
                              className="tku-qbank-opt-action-btn"
                            >
                              {uploadingImageKey === `opt-${idx}` ? (
                                <Loader2 size={14} className="tku-lecturer-spin-icon" />
                              ) : (
                                <ImagePlus size={14} />
                              )}
                              <input
                                type="file"
                                accept="image/*"
                                style={{ display: 'none' }}
                                disabled={uploadingImageKey !== null}
                                onChange={(e) => {
                                  void handleUploadBankImage(e.target.files?.[0], idx);
                                  e.target.value = '';
                                }}
                              />
                            </label>
                            {opt.imageUrl && (
                              <button
                                type="button"
                                title="Xóa ảnh đáp án"
                                className="tku-qbank-opt-action-btn tku-qbank-opt-action-btn--danger"
                                onClick={() => updateModalOption(idx, { imageUrl: null })}
                              >
                                <X size={14} />
                              </button>
                            )}
                          </div>
                          {opt.imageUrl && (
                            <div className="tku-qbank-opt-preview">
                              <img src={opt.imageUrl} alt={`Ảnh đáp án ${letter}`} />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="tku-qbank-field">
                <div className="tku-qbank-field__header">
                  <label>Lời giải chi tiết</label>
                  <span className="tku-qbank-field__hint">Tùy chọn</span>
                </div>
                <textarea
                  rows={2}
                  className="tku-qbank-textarea"
                  placeholder="Hướng dẫn giải nhanh hoặc phương trình phản ứng để dùng lại khi bốc vào đề..."
                  value={modal.solutionText}
                  onChange={(e) => updateModalField({ solutionText: e.target.value })}
                />
              </div>

              <label className={`tku-qbank-share-card ${modal.isShared ? 'is-active' : ''}`}>
                <div className="tku-qbank-share-card__left">
                  <div className="tku-qbank-share-card__icon">
                    {modal.isShared ? <Globe size={16} /> : <Lock size={16} />}
                  </div>
                  <div className="tku-qbank-share-card__text">
                    <strong>Chia sẻ vào Ngân hàng dùng chung</strong>
                    <span>
                      Cho phép các giảng viên khác tìm kiếm và sử dụng lại câu hỏi này khi tạo đề.
                    </span>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={modal.isShared}
                  onChange={(e) => updateModalField({ isShared: e.target.checked })}
                />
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
                {isSaving ? (
                  <Loader2 size={15} className="tku-lecturer-spin-icon" />
                ) : (
                  <CheckCircle2 size={15} />
                )}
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
