import {
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  KeyRound,
  Lock,
  Plus,
  RotateCw,
  Search,
  Sparkles,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from '../../context/toastService';
import {
  adminService,
  type AdminActivationKeyItem,
  type AdminAllActivationKeysResponse,
} from '../../services/admin.service';
import {
  notificationService,
  type ActivationKeyUsedEvent,
} from '../../services/notification.service';
import { CustomSelect, type CustomSelectOption } from '../../components/common/CustomSelect';
import { downloadCsvFile } from '../../utils/csvExport';
import { formatDateParts, formatDateTime } from '../../utils/dateFormat';
import './adminActivationKeys.css';

type KeyRowItem = AdminActivationKeyItem & { courseTitle: string };

const DURATION_PRESETS: ReadonlyArray<{ hours: number; label: string }> = [
  { hours: 24, label: '24 Giờ (1 ngày)' },
  { hours: 72, label: '3 Ngày (72h)' },
  { hours: 168, label: '7 Ngày (1 tuần)' },
  { hours: 336, label: '14 Ngày (2 tuần)' },
  { hours: 720, label: '30 Ngày (1 tháng)' },
];

const QUANTITY_PRESETS: readonly number[] = [1, 10, 30, 50];

const KEY_STATUS_OPTIONS: CustomSelectOption[] = [
  { value: 'ALL', label: 'Tất cả trạng thái' },
  {
    value: 'ACTIVE',
    label: 'Chưa dùng (Còn hạn)',
    icon: <CheckCircle2 size={14} style={{ color: '#10b981' }} />,
  },
  {
    value: 'USED',
    label: 'Đã kích hoạt',
    icon: <KeyRound size={14} style={{ color: '#3b82f6' }} />,
  },
  {
    value: 'EXPIRED',
    label: 'Đã hết hạn',
    icon: <Clock size={14} style={{ color: '#f59e0b' }} />,
  },
];

const formatTimeRemaining = (expiresAtStr: string, status: string): string => {
  if (status === 'USED') return 'Đã sử dụng';
  const exp = new Date(expiresAtStr).getTime();
  if (Number.isNaN(exp)) return '—';
  const diffMs = exp - Date.now();

  if (diffMs <= 0) return 'Đã hết hạn';

  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  const diffDays = Math.floor(diffHours / 24);
  const remHours = diffHours % 24;

  if (diffDays > 0) {
    return `Còn ${diffDays} ngày ${remHours}h`;
  }
  const remMinutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
  return `Còn ${diffHours}h ${remMinutes}m`;
};

const KEY_CSV_STATUS_LABELS: Record<string, string> = {
  USED: 'Đã kích hoạt',
  EXPIRED: 'Đã hết hạn',
  ACTIVE: 'Chưa dùng (Còn hạn)',
};

function exportActivationKeysCsv(
  rows: Array<AdminActivationKeyItem & { courseTitle?: string }>,
  fallbackCourseTitle?: string,
  filenamePrefix = 'danh-sach-ma-key',
): void {
  if (rows.length === 0) {
    toast.warning('Không có dữ liệu mã key để xuất.');
    return;
  }

  const headers = [
    'STT',
    'Mã kích hoạt',
    'Khóa học',
    'Trạng thái',
    'Thời hạn hiệu lực',
    'Học sinh kích hoạt',
    'Email',
    'Ngày tạo',
  ];

  const dataRows = rows.map((item, idx) => [
    idx + 1,
    item.key,
    item.courseTitle || fallbackCourseTitle || '',
    KEY_CSV_STATUS_LABELS[item.status] || 'Chưa dùng (Còn hạn)',
    formatDateTime(item.expiresAt),
    item.usedBy?.fullName || '',
    item.usedBy?.email || '',
    formatDateTime(item.createdAt),
  ]);

  const count = downloadCsvFile(headers, dataRows, filenamePrefix);
  toast.success(`Đã xuất ${count} mã key ra file CSV (mở trực tiếp bằng Excel).`);
}

interface ActivationKeyRowProps {
  keyItem: KeyRowItem;
  isCopied: boolean;
  onCopy: (keyCode: string, keyId: string) => void;
  onDelete: (keyId: string) => void;
}

const ActivationKeyRow: React.FC<ActivationKeyRowProps> = memo(
  ({ keyItem, isCopied, onCopy, onDelete }) => {
    const expiryParts = formatDateParts(keyItem.expiresAt);
    const createdParts = formatDateParts(keyItem.createdAt);

    return (
      <tr>
        <td className="tku-keys-col-code">
          <div className="tku-key-code-box">
            <span className="tku-key-code-str">{keyItem.key}</span>
            <button
              type="button"
              onClick={() => onCopy(keyItem.key, keyItem.id)}
              className={`tku-key-copy-icon-btn ${
                isCopied ? 'tku-key-copy-icon-btn--copied' : ''
              }`}
              title="Sao chép mã"
            >
              {isCopied ? <Check size={13} /> : <Copy size={13} />}
            </button>
          </div>
        </td>

        <td className="tku-keys-col-course">
          <div className="tku-key-course-badge" title={keyItem.courseTitle}>
            <BookOpen size={13} className="tku-key-course-badge__icon" />
            <span className="tku-key-course-badge__text">{keyItem.courseTitle}</span>
          </div>
        </td>

        <td className="tku-keys-col-expiry">
          <div className="tku-key-expiry-cell">
            <span className="tku-key-expiry-date">
              {expiryParts.date}
              {expiryParts.time ? ` • ${expiryParts.time}` : ''}
            </span>
            <span
              className={`tku-key-expiry-countdown ${
                keyItem.status === 'EXPIRED'
                  ? 'tku-key-expiry-countdown--expired'
                  : keyItem.status === 'USED'
                    ? 'tku-key-expiry-countdown--used'
                    : 'tku-key-expiry-countdown--active'
              }`}
            >
              {formatTimeRemaining(keyItem.expiresAt, keyItem.status)}
            </span>
          </div>
        </td>

        <td className="tku-keys-col-status">
          {keyItem.status === 'ACTIVE' && (
            <span className="tku-key-badge tku-key-badge--active">
              <span className="tku-key-badge__dot" />
              <span>Chưa dùng</span>
            </span>
          )}
          {keyItem.status === 'USED' && (
            <span className="tku-key-badge tku-key-badge--used">
              <span className="tku-key-badge__dot" />
              <span>Đã kích hoạt</span>
            </span>
          )}
          {keyItem.status === 'EXPIRED' && (
            <span className="tku-key-badge tku-key-badge--expired">
              <span className="tku-key-badge__dot" />
              <span>Đã hết hạn</span>
            </span>
          )}
        </td>

        <td className="tku-keys-col-student">
          {keyItem.usedBy ? (
            <div className="tku-key-user-info">
              <div className="tku-key-user-avatar-circle">
                {keyItem.usedBy.fullName.slice(0, 1).toUpperCase()}
              </div>
              <div className="tku-key-user-text">
                <span className="tku-key-user-name" title={keyItem.usedBy.fullName}>
                  {keyItem.usedBy.fullName}
                </span>
                <span className="tku-key-user-email" title={keyItem.usedBy.email}>
                  {keyItem.usedBy.email}
                </span>
              </div>
            </div>
          ) : (
            <span className="tku-key-user-empty">Chưa có</span>
          )}
        </td>

        <td className="tku-keys-col-created">
          <div className="tku-key-created-cell">
            <span className="tku-key-created-date">{createdParts.date}</span>
            {createdParts.time && (
              <span className="tku-key-created-time">{createdParts.time}</span>
            )}
          </div>
        </td>

        <td className="tku-keys-col-actions">
          {keyItem.status !== 'USED' ? (
            <button
              type="button"
              onClick={() => onDelete(keyItem.id)}
              className="tku-key-delete-action"
              title="Xóa mã key này"
            >
              <Trash2 size={15} />
            </button>
          ) : (
            <span
              className="tku-key-locked-badge"
              title="Key đã được sử dụng nên không thể xóa"
            >
              <Lock size={12} />
              <span>Đã khóa</span>
            </span>
          )}
        </td>
      </tr>
    );
  },
);

ActivationKeyRow.displayName = 'ActivationKeyRow';

export const AdminActivationKeysPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const queryCourseId = searchParams.get('courseId');

  const [initialCache] = useState<AdminAllActivationKeysResponse | null>(() =>
    adminService.peekAllActivationKeys(),
  );

  const [data, setData] = useState<AdminAllActivationKeysResponse | null>(initialCache);
  const [isLoading, setIsLoading] = useState<boolean>(() => !initialCache);

  // Bộ lọc
  const [searchKeyword, setSearchKeyword] = useState<string>('');
  const [selectedCourseFilter, setSelectedCourseFilter] = useState<string>(
    () => queryCourseId || 'ALL',
  );
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<string>('ALL');

  // Copy state
  const [copiedKeyId, setCopiedKeyId] = useState<string | null>(null);

  // Modal tạo key
  const [isCreateModalOpen, setIsCreateModalOpen] = useState<boolean>(false);
  const [modalCourseId, setModalCourseId] = useState<string>(
    () => queryCourseId || initialCache?.courses?.[0]?.id || '',
  );
  const [selectedHours, setSelectedHours] = useState<number>(72);
  const [customHours, setCustomHours] = useState<string>('');
  const [isCustomDuration, setIsCustomDuration] = useState<boolean>(false);
  const [quantity, setQuantity] = useState<number>(1);
  const [isCreating, setIsCreating] = useState<boolean>(false);
  const [batchCreatedResult, setBatchCreatedResult] = useState<{
    courseTitle: string;
    keys: AdminActivationKeyItem[];
  } | null>(null);

  const lastSyncAtRef = useRef(0);
  const copyTimerRef = useRef<number | null>(null);
  const isMountedRef = useRef(true);
  const keysRef = useRef<KeyRowItem[] | undefined>(undefined);

  useEffect(() => {
    keysRef.current = data?.keys;
  }, [data?.keys]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const syncActivationKeys = useCallback(
    (forceRefresh: boolean, isCancelled?: () => boolean) => {
      lastSyncAtRef.current = Date.now();
      return adminService
        .getAllActivationKeys(undefined, { forceRefresh })
        .then((res) => {
          if (isCancelled?.()) return;
          setData(res);
          if (res.courses.length > 0) {
            setModalCourseId((prev) => prev || res.courses[0].id);
          }
        })
        .catch((err: unknown) => {
          if (isCancelled?.()) return;
          const msg =
            err instanceof Error
              ? err.message
              : 'Không thể tải danh sách mã kích hoạt.';
          toast.error(msg);
        })
        .finally(() => {
          if (!isCancelled?.()) {
            setIsLoading(false);
          }
        });
    },
    [],
  );

  // Tải danh sách key từ backend khi mount + làm mới ngay khi quay lại tab
  useEffect(() => {
    let isMounted = true;
    void syncActivationKeys(true, () => !isMounted);

    const handleVisibilityOrFocus = () => {
      if (
        document.visibilityState === 'visible' &&
        Date.now() - lastSyncAtRef.current >= 2_000
      ) {
        void syncActivationKeys(true, () => !isMounted);
      }
    };

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      isMounted = false;
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [syncActivationKeys]);

  // Lắng nghe SSE real-time khi có học sinh kích hoạt khóa học để cập nhật bảng ngay lập tức
  useEffect(() => {
    let isDisposed = false;
    let activeController: AbortController | null = null;
    let reconnectTimer: number | null = null;
    let attempt = 0;
    let hasConnectedOnce = false;

    const applyRealtimeActivation = (evt: ActivationKeyUsedEvent) => {
      const hadKeyInList = Boolean(keysRef.current?.some((item) => item.id === evt.keyId));
      setData((prev) => {
        if (!prev) return prev;
        const targetItem = prev.keys.find((item) => item.id === evt.keyId);
        if (!targetItem) return prev;

        const nextKeys = prev.keys.map((item) =>
          item.id === evt.keyId
            ? {
                ...item,
                status: 'USED' as const,
                usedBy: evt.usedBy,
              }
            : item,
        );

        const nextStats = { ...prev.stats };
        if (targetItem.status !== 'USED') {
          nextStats.usedCount += 1;
          if (targetItem.status === 'EXPIRED' && nextStats.expiredCount > 0) {
            nextStats.expiredCount -= 1;
          } else if (nextStats.activeCount > 0) {
            nextStats.activeCount -= 1;
          }
        }

        return {
          ...prev,
          stats: nextStats,
          keys: nextKeys,
        };
      });

      adminService.invalidateActivationKeysCache();
      if (!hadKeyInList) {
        void syncActivationKeys(true, () => isDisposed);
      }
      toast.info(
        `${evt.usedBy.fullName} vừa kích hoạt mã ${evt.key} (${evt.courseTitle}).`,
      );
    };

    const connectStream = async () => {
      if (isDisposed) return;
      const controller = new AbortController();
      activeController = controller;

      try {
        await notificationService.subscribeToStream(
          controller.signal,
          (streamEvent) => {
            if (isDisposed) return;
            if (
              streamEvent.type === 'activation_key_used' &&
              streamEvent.activationKey
            ) {
              applyRealtimeActivation(streamEvent.activationKey);
            }
          },
          (connected) => {
            if (connected) {
              attempt = 0;
              if (hasConnectedOnce) {
                void syncActivationKeys(true, () => isDisposed);
              } else {
                hasConnectedOnce = true;
              }
            }
          },
        );
      } catch {
        // Kết nối lại theo backoff bên dưới
      }

      if (isDisposed || controller.signal.aborted) return;

      const delayMs = Math.min(15_000, 2_000 * 2 ** Math.min(attempt, 3));
      attempt += 1;
      reconnectTimer = window.setTimeout(() => {
        void connectStream();
      }, delayMs);
    };

    void connectStream();

    return () => {
      isDisposed = true;
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
      }
      activeController?.abort();
    };
  }, [syncActivationKeys]);

  // Làm mới dữ liệu khi người dùng tạo hoặc xóa key
  const refreshData = useCallback(async () => {
    await syncActivationKeys(true, () => !isMountedRef.current);
  }, [syncActivationKeys]);

  const coursesList = data?.courses;
  const courseOptions = useMemo<CustomSelectOption[]>(() => {
    const defaultOption: CustomSelectOption = {
      value: 'ALL',
      label: 'Tất cả khóa học',
      icon: <BookOpen size={14} />,
    };
    if (!coursesList) return [defaultOption];
    return [
      defaultOption,
      ...coursesList.map((c) => ({
        value: c.id,
        label: c.title,
      })),
    ];
  }, [coursesList]);

  const allKeys = data?.keys;

  // Lọc dữ liệu keys tức thì theo từ khóa, khóa học và trạng thái
  const filteredKeys = useMemo<Array<AdminActivationKeyItem & { courseTitle: string }>>(() => {
    if (!allKeys) return [];
    const keyword = searchKeyword.trim().toLowerCase();

    return allKeys.filter((k: AdminActivationKeyItem & { courseTitle: string }) => {
      // 1. Lọc theo khóa học
      if (selectedCourseFilter !== 'ALL' && k.courseId !== selectedCourseFilter) {
        return false;
      }

      // 2. Lọc theo trạng thái
      if (selectedStatusFilter !== 'ALL' && k.status !== selectedStatusFilter) {
        return false;
      }

      // 3. Tìm kiếm theo mã key, tên học sinh, email hoặc tên khóa học
      if (keyword) {
        const matchKey = k.key.toLowerCase().includes(keyword);
        const matchStudent =
          Boolean(k.usedBy?.fullName && k.usedBy.fullName.toLowerCase().includes(keyword)) ||
          Boolean(k.usedBy?.email && k.usedBy.email.toLowerCase().includes(keyword));
        const matchCourse = k.courseTitle.toLowerCase().includes(keyword);
        return matchKey || matchStudent || matchCourse;
      }

      return true;
    });
  }, [allKeys, searchKeyword, selectedCourseFilter, selectedStatusFilter]);

  // Sao chép 1 key
  const handleCopyKey = useCallback((keyCode: string, keyId: string) => {
    navigator.clipboard
      .writeText(keyCode)
      .then(() => {
        if (!isMountedRef.current) return;
        setCopiedKeyId(keyId);
        toast.success(`Đã sao chép: ${keyCode}`);
        if (copyTimerRef.current !== null) {
          window.clearTimeout(copyTimerRef.current);
        }
        copyTimerRef.current = window.setTimeout(() => {
          if (isMountedRef.current) {
            setCopiedKeyId(null);
          }
        }, 2000);
      })
      .catch(() => {
        toast.info(`Mã: ${keyCode}`);
      });
  }, []);

  // Xóa key chưa dùng
  const handleDeleteKey = useCallback(async (keyId: string) => {
    if (!window.confirm('Bạn có chắc chắn muốn xóa mã key này không?')) return;
    try {
      await adminService.deleteActivationKey(keyId);
      if (!isMountedRef.current) return;
      toast.success('Đã xóa mã key thành công.');
      void refreshData();
    } catch (err: unknown) {
      if (!isMountedRef.current) return;
      const msg = err instanceof Error ? err.message : 'Không thể xóa mã key.';
      toast.error(msg);
    }
  }, [refreshData]);

  // Mở modal tạo key
  const handleOpenCreateModal = useCallback((preselectedCourseId?: string) => {
    if (preselectedCourseId && preselectedCourseId !== 'ALL') {
      setModalCourseId(preselectedCourseId);
    } else if (coursesList && coursesList.length > 0) {
      setModalCourseId(coursesList[0].id);
    }
    setSelectedHours(72);
    setIsCustomDuration(false);
    setCustomHours('');
    setQuantity(1);
    setIsCreateModalOpen(true);
  }, [coursesList]);

  // Xác nhận tạo mã Key
  const handleCreateKeys = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalCourseId) {
      toast.error('Vui lòng chọn khóa học để tạo mã key.');
      return;
    }

    let hours = selectedHours;
    if (isCustomDuration) {
      const parsed = parseInt(customHours, 10);
      if (isNaN(parsed) || parsed <= 0) {
        toast.error('Vui lòng nhập số giờ hợp lệ (lớn hơn 0).');
        return;
      }
      hours = parsed;
    }

    const safeQuantity = Math.min(100, Math.max(1, Math.floor(Number(quantity) || 1)));

    setIsCreating(true);
    try {
      const res = await adminService.createCourseActivationKeys(modalCourseId, {
        expiresInHours: hours,
        quantity: safeQuantity,
      });
      if (!isMountedRef.current) return;

      const targetCourseTitle =
        coursesList?.find((c) => c.id === modalCourseId)?.title || 'Khóa học';

      toast.success(res.message || 'Đã tạo mã key thành công!');
      setIsCreateModalOpen(false);
      if (res.keys && res.keys.length > 1) {
        setBatchCreatedResult({
          courseTitle: targetCourseTitle,
          keys: res.keys,
        });
      }
      void refreshData();
    } catch (err: unknown) {
      if (!isMountedRef.current) return;
      const msg = err instanceof Error ? err.message : 'Không thể tạo mã key.';
      toast.error(msg);
    } finally {
      if (isMountedRef.current) {
        setIsCreating(false);
      }
    }
  }, [modalCourseId, selectedHours, isCustomDuration, customHours, quantity, coursesList, refreshData]);

  const hasActiveFilters = Boolean(
    searchKeyword.trim() ||
      selectedCourseFilter !== 'ALL' ||
      selectedStatusFilter !== 'ALL',
  );

  return (
    <div className="tku-keys-page">
      <header className="tku-admin-header">
        <div className="tku-admin-header__titles">
          <h1 className="tku-admin-header__title">Mã kích hoạt khóa học</h1>
          <p className="tku-admin-header__subtitle">
            Cấp phát mã kích hoạt một lần, theo dõi thời hạn hiệu lực và quản lý lượt sử dụng.
          </p>
        </div>
      </header>

      <div className="tku-keys-content">
        {/* Banner đầu trang */}
        <div className="tku-keys-page-banner">
          <div className="tku-keys-page-banner__content">
            <span className="tku-keys-page-banner__pill">
              <Sparkles size={13} />
              <span>Cấp phát &amp; Kiểm soát quyền học</span>
            </span>
            <h2 className="tku-keys-page-banner__title">
              Quản lý mã kích hoạt khóa học
            </h2>
            <p className="tku-keys-page-banner__desc">
              Khởi tạo và quản trị các mã key tham gia khóa học dùng một lần,
              thiết lập thời hạn hiệu lực tự động và kiểm soát học sinh đã kích
              hoạt.
            </p>
          </div>
          <button
            type="button"
            className="tku-keys-page-banner__btn"
            onClick={() => handleOpenCreateModal(selectedCourseFilter)}
          >
            <Plus size={18} />
            <span>Tạo mã Key mới</span>
          </button>
        </div>

        {/* 4 Thẻ thống kê */}
        <div className="tku-keys-stats-grid">
          <div className="tku-keys-stat-card">
            <div className="tku-keys-stat-card__icon tku-keys-stat-card__icon--blue">
              <KeyRound size={22} />
            </div>
            <div className="tku-keys-stat-card__body">
              <span className="tku-keys-stat-card__label">Tổng số mã key</span>
              <span className="tku-keys-stat-card__value">
                {data?.stats?.totalKeys ?? 0}
              </span>
            </div>
          </div>

          <div className="tku-keys-stat-card">
            <div className="tku-keys-stat-card__icon tku-keys-stat-card__icon--emerald">
              <CheckCircle2 size={22} />
            </div>
            <div className="tku-keys-stat-card__body">
              <span className="tku-keys-stat-card__label">Chưa dùng (Còn hạn)</span>
              <span className="tku-keys-stat-card__value">
                {data?.stats?.activeCount ?? 0}
              </span>
            </div>
          </div>

          <div className="tku-keys-stat-card">
            <div className="tku-keys-stat-card__icon tku-keys-stat-card__icon--purple">
              <UserCheck size={22} />
            </div>
            <div className="tku-keys-stat-card__body">
              <span className="tku-keys-stat-card__label">Đã kích hoạt</span>
              <span className="tku-keys-stat-card__value">
                {data?.stats?.usedCount ?? 0}
              </span>
            </div>
          </div>

          <div className="tku-keys-stat-card">
            <div className="tku-keys-stat-card__icon tku-keys-stat-card__icon--amber">
              <Clock size={22} />
            </div>
            <div className="tku-keys-stat-card__body">
              <span className="tku-keys-stat-card__label">Đã hết hạn</span>
              <span className="tku-keys-stat-card__value">
                {data?.stats?.expiredCount ?? 0}
              </span>
            </div>
          </div>
        </div>

        {/* Thanh công cụ tìm kiếm và lọc */}
        <section className="tku-keys-filter-card">
          <div className="tku-keys-filter-bar">
            <div className="tku-keys-search-wrap">
              <Search size={16} className="tku-keys-search-icon" />
              <input
                type="text"
                className="tku-keys-search-input"
                placeholder="Tìm theo mã key, tên học sinh hoặc khóa học..."
                value={searchKeyword}
                onChange={(e) => setSearchKeyword(e.target.value)}
              />
              {searchKeyword && (
                <button
                  type="button"
                  className="tku-keys-search-clear"
                  onClick={() => setSearchKeyword('')}
                  title="Xóa tìm kiếm"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {/* Lọc theo khóa học */}
            <CustomSelect
              value={selectedCourseFilter}
              onChange={setSelectedCourseFilter}
              options={courseOptions}
              icon={<BookOpen size={14} />}
              ariaLabel="Lọc theo khóa học"
              defaultValue="ALL"
              className="tku-keys-custom-select tku-keys-custom-select--course"
            />

            {/* Lọc theo trạng thái */}
            <CustomSelect
              value={selectedStatusFilter}
              onChange={setSelectedStatusFilter}
              options={KEY_STATUS_OPTIONS}
              icon={<CheckCircle2 size={14} />}
              ariaLabel="Lọc theo trạng thái"
              defaultValue="ALL"
              className="tku-keys-custom-select"
            />

            <button
              type="button"
              className="tku-keys-export-btn"
              onClick={() => exportActivationKeysCsv(filteredKeys)}
              disabled={isLoading || filteredKeys.length === 0}
              title="Xuất danh sách mã key đang lọc ra file CSV/Excel gửi lớp"
            >
              <Download size={15} />
              <span>Xuất CSV ({filteredKeys.length})</span>
            </button>
          </div>
        </section>

        {/* Danh sách mã Key */}
        <div className="tku-keys-table-card">
          {isLoading ? (
            <div className="tku-keys-loading-box">
              <RotateCw size={28} className="tku-admin-spinner tku-keys-loading-icon" />
              <span className="tku-keys-loading-text">
                Đang tải dữ liệu mã kích hoạt...
              </span>
            </div>
          ) : !data || filteredKeys.length === 0 ? (
            <div className="tku-keys-empty-box">
              <div className="tku-keys-empty-icon">
                <KeyRound size={28} />
              </div>
              <h3 className="tku-keys-empty-title">
                {hasActiveFilters
                  ? 'Không tìm thấy mã key phù hợp với bộ lọc'
                  : 'Chưa có mã key nào trên hệ thống'}
              </h3>
              <p className="tku-keys-empty-desc">
                {hasActiveFilters
                  ? 'Hãy thử điều chỉnh lại từ khóa tìm kiếm hoặc bỏ chọn các bộ lọc trạng thái.'
                  : 'Hãy bấm nút "Tạo mã Key mới" ở trên để khởi tạo mã tham gia khóa học gửi cho học sinh.'}
              </p>
            </div>
          ) : (
            <div className="tku-keys-table-responsive">
              <table className="tku-keys-main-table">
                <thead>
                  <tr>
                    <th className="tku-keys-col-code">Mã Key kích hoạt</th>
                    <th className="tku-keys-col-course">Khóa học áp dụng</th>
                    <th className="tku-keys-col-expiry">Thời hạn hiệu lực</th>
                    <th className="tku-keys-col-status">Trạng thái</th>
                    <th className="tku-keys-col-student">Học sinh kích hoạt</th>
                    <th className="tku-keys-col-created">Ngày tạo</th>
                    <th className="tku-keys-col-actions">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredKeys.map((keyItem) => (
                    <ActivationKeyRow
                      key={keyItem.id}
                      keyItem={keyItem}
                      isCopied={copiedKeyId === keyItem.id}
                      onCopy={handleCopyKey}
                      onDelete={handleDeleteKey}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* MODAL TẠO MÃ KEY MỚI */}
      {isCreateModalOpen && (
        <div
          className="tku-keys-create-modal-backdrop"
          onClick={() => !isCreating && setIsCreateModalOpen(false)}
        >
          <div
            className="tku-keys-create-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="tku-keys-modal-head">
              <h3 className="tku-keys-modal-head-title">
                <KeyRound size={20} style={{ color: '#1d68f2' }} />
                <span>Khởi tạo mã Key kích hoạt (Dùng 1 lần)</span>
              </h3>
              <button
                type="button"
                className="tku-keys-modal-close-btn"
                onClick={() => !isCreating && setIsCreateModalOpen(false)}
                disabled={isCreating}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateKeys}>
              <div className="tku-keys-modal-body">
                {/* 1. Chọn khóa học */}
                <div className="tku-keys-form-group">
                  <label className="tku-keys-form-label">
                    Khóa học áp dụng mã key:
                  </label>
                  <select
                    className="tku-keys-form-select"
                    value={modalCourseId}
                    onChange={(e) => setModalCourseId(e.target.value)}
                    required
                  >
                    {data?.courses?.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                </div>

                {/* 2. Chọn thời hạn hiệu lực */}
                <div className="tku-keys-form-group">
                  <label className="tku-keys-form-label">
                    Thời hạn hiệu lực của Key (Tự động hết hạn):
                  </label>
                  <div className="tku-keys-pills-grid">
                    {DURATION_PRESETS.map((opt) => (
                      <button
                        key={opt.hours}
                        type="button"
                        onClick={() => {
                          setSelectedHours(opt.hours);
                          setIsCustomDuration(false);
                        }}
                        className={`tku-keys-pill-btn ${
                          !isCustomDuration && selectedHours === opt.hours
                            ? 'tku-keys-pill-btn--active'
                            : ''
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setIsCustomDuration(true)}
                      className={`tku-keys-pill-btn ${
                        isCustomDuration ? 'tku-keys-pill-btn--active' : ''
                      }`}
                    >
                      Tùy chỉnh giờ...
                    </button>
                  </div>

                  {isCustomDuration && (
                    <div style={{ marginTop: '8px' }}>
                      <input
                        type="number"
                        min="1"
                        max="8760"
                        value={customHours}
                        onChange={(e) => setCustomHours(e.target.value)}
                        placeholder="Nhập số giờ hết hạn (ví dụ: 48, 120...)"
                        className="tku-keys-input"
                        autoFocus
                      />
                    </div>
                  )}
                </div>

                {/* 3. Số lượng key tạo đồng loạt */}
                <div className="tku-keys-form-group">
                  <label className="tku-keys-form-label" htmlFor="tku-keys-quantity-input">
                    Số lượng mã Key tạo đồng loạt (1 – 100 mã):
                  </label>
                  <div className="tku-keys-pills-grid tku-keys-pills-grid--4col">
                    {QUANTITY_PRESETS.map((presetQty) => (
                      <button
                        key={presetQty}
                        type="button"
                        onClick={() => setQuantity(presetQty)}
                        className={`tku-keys-pill-btn ${
                          quantity === presetQty ? 'tku-keys-pill-btn--active' : ''
                        }`}
                      >
                        {presetQty} mã
                      </button>
                    ))}
                  </div>
                  <input
                    id="tku-keys-quantity-input"
                    type="number"
                    min="1"
                    max="100"
                    value={quantity}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10);
                      setQuantity(Number.isNaN(val) ? 1 : Math.min(100, Math.max(1, val)));
                    }}
                    className="tku-keys-input"
                    placeholder="Hoặc nhập số lượng từ 1 đến 100"
                  />
                </div>
              </div>

              <div className="tku-keys-modal-foot">
                <button
                  type="button"
                  className="tku-keys-btn-cancel"
                  onClick={() => setIsCreateModalOpen(false)}
                  disabled={isCreating}
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  className="tku-keys-btn-submit"
                  disabled={isCreating}
                >
                  {isCreating ? (
                    <>
                      <RotateCw size={15} className="tku-admin-spinner" />
                      <span>Đang khởi tạo mã Key...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles size={16} />
                      <span>Xác nhận tạo {quantity} mã Key</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL KẾT QUẢ TẠO HÀNG LOẠT ĐỂ COPY / XUẤT CSV GỬI LỚP */}
      {batchCreatedResult && (
        <div
          className="tku-keys-create-modal-backdrop"
          onClick={() => setBatchCreatedResult(null)}
        >
          <div
            className="tku-keys-create-modal tku-keys-batch-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="tku-keys-modal-head">
              <h3 className="tku-keys-modal-head-title">
                <CheckCircle2 size={20} style={{ color: '#10b981' }} />
                <span>
                  Đã tạo {batchCreatedResult.keys.length} mã Key — {batchCreatedResult.courseTitle}
                </span>
              </h3>
              <button
                type="button"
                className="tku-keys-modal-close-btn"
                onClick={() => setBatchCreatedResult(null)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="tku-keys-modal-body">
              <div className="tku-keys-security-alert">
                <Sparkles size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>
                  Danh sách mã bên dưới sẵn sàng gửi cho cả lớp. Bạn có thể xuất trực tiếp ra file Excel/CSV hoặc sao chép nhanh toàn bộ mã.
                </span>
              </div>

              <div className="tku-keys-batch-list">
                {batchCreatedResult.keys.map((item, idx) => (
                  <div key={item.id} className="tku-keys-batch-row">
                    <span className="tku-keys-batch-idx">#{idx + 1}</span>
                    <code className="tku-keys-batch-code">{item.key}</code>
                      <button
                        type="button"
                        className={`tku-key-copy-icon-btn ${
                          copiedKeyId === item.id ? 'tku-key-copy-icon-btn--copied' : ''
                        }`}
                        onClick={() => handleCopyKey(item.key, item.id)}
                        title="Sao chép mã này"
                      >
                        {copiedKeyId === item.id ? <Check size={14} /> : <Copy size={14} />}
                      </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="tku-keys-modal-foot">
              <button
                type="button"
                className="tku-keys-btn-cancel"
                onClick={() => {
                  const text = batchCreatedResult.keys.map((k) => k.key).join('\n');
                  navigator.clipboard
                    .writeText(text)
                    .then(() =>
                      toast.success(`Đã sao chép ${batchCreatedResult.keys.length} mã key!`),
                    )
                    .catch(() => toast.error('Không thể truy cập clipboard.'));
                }}
              >
                <Copy size={14} style={{ marginRight: 6, verticalAlign: '-2px' }} />
                Sao chép tất cả
              </button>
              <button
                type="button"
                className="tku-keys-btn-submit"
                onClick={() =>
                  exportActivationKeysCsv(
                    batchCreatedResult.keys,
                    batchCreatedResult.courseTitle,
                    'ma-key-gui-lop',
                  )
                }
              >
                <Download size={15} />
                <span>Xuất Excel / CSV gửi lớp</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminActivationKeysPage;
