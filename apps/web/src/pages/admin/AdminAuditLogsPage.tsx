import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Clock,
  History,
  KeyRound,
  Layers,
  RotateCw,
  Search,
  ShieldAlert,
  Users,
  X,
} from 'lucide-react';
import {
  adminService,
  type AdminAuditLogItem,
  type AdminAuditLogsResponse,
} from '../../services/admin.service';
import {
  CustomSelect,
  type CustomSelectOption,
} from '../../components/common/CustomSelect';
import { toast } from '../../context/toastService';
import './adminAuditLogs.css';

const ACTION_OPTIONS: CustomSelectOption[] = [
  { value: 'ALL', label: 'Tất cả hành động' },
  { value: 'USER_SUSPEND', label: 'Khóa tài khoản' },
  { value: 'USER_UNSUSPEND', label: 'Mở khóa tài khoản' },
  { value: 'USER_CREATE', label: 'Tạo tài khoản' },
  { value: 'USER_BULK_CREATE', label: 'Tạo hàng loạt tài khoản' },
  { value: 'COURSE_CREATE', label: 'Tạo khóa học' },
  { value: 'COURSE_UPDATE', label: 'Cập nhật khóa học' },
  { value: 'COURSE_HIDE', label: 'Ẩn khóa học' },
  { value: 'COURSE_SHOW', label: 'Hiển thị khóa học' },
  { value: 'COURSE_TEACHER_CHANGE', label: 'Đổi giảng viên phụ trách' },
  { value: 'COURSE_DELETE', label: 'Xóa khóa học' },
  { value: 'KEY_CREATE', label: 'Phát hành mã Key' },
  { value: 'KEY_DELETE', label: 'Xóa / Thu hồi mã Key' },
];

const TARGET_OPTIONS: CustomSelectOption[] = [
  { value: 'ALL', label: 'Tất cả đối tượng' },
  { value: 'USER', label: 'Người dùng' },
  { value: 'COURSE', label: 'Khóa học' },
  { value: 'ACTIVATION_KEY', label: 'Mã kích hoạt' },
  { value: 'CONTENT', label: 'Nội dung' },
];

const DANGER_ACTIONS = new Set([
  'USER_SUSPEND',
  'COURSE_HIDE',
  'COURSE_DELETE',
  'KEY_DELETE',
]);

const SUCCESS_ACTIONS = new Set([
  'USER_UNSUSPEND',
  'COURSE_SHOW',
  'USER_CREATE',
  'COURSE_CREATE',
  'KEY_CREATE',
]);

const getActionTone = (action: string): 'danger' | 'success' | 'info' => {
  if (DANGER_ACTIONS.has(action)) return 'danger';
  if (SUCCESS_ACTIONS.has(action)) return 'success';
  return 'info';
};

export const AdminAuditLogsPage: React.FC = () => {
  const [data, setData] = useState<AdminAuditLogsResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchKeyword, setSearchKeyword] = useState('');
  const [actionFilter, setActionFilter] = useState('ALL');
  const [targetFilter, setTargetFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const requestSeqRef = useRef(0);

  const loadLogs = useCallback(async () => {
    const seq = ++requestSeqRef.current;
    setError(null);
    try {
      const res = await adminService.getAuditLogs({
        action: actionFilter,
        targetType: targetFilter,
        search: searchKeyword,
        page,
        limit: 20,
      });
      if (seq !== requestSeqRef.current) return;
      setData(res);
    } catch (err: unknown) {
      if (seq !== requestSeqRef.current) return;
      const msg =
        err instanceof Error ? err.message : 'Không thể tải nhật ký hệ thống.';
      setError(msg);
      toast.error(msg);
    } finally {
      if (seq === requestSeqRef.current) {
        setIsLoading(false);
      }
    }
  }, [actionFilter, targetFilter, searchKeyword, page]);

  useEffect(() => {
    const delayMs = searchKeyword.trim() ? 180 : 0;
    const timer = setTimeout(() => {
      void loadLogs();
    }, delayMs);
    return () => {
      clearTimeout(timer);
    };
  }, [loadLogs, searchKeyword]);

  const handleTargetChange = useCallback((value: string) => {
    setTargetFilter(value);
    setPage(1);
  }, []);

  const handleActionChange = useCallback((value: string) => {
    setActionFilter(value);
    setPage(1);
  }, []);

  const handleClearSearch = useCallback(() => {
    setSearchKeyword('');
    setPage(1);
  }, []);

  const handleRetry = useCallback(() => {
    setIsLoading(true);
    void loadLogs();
  }, [loadLogs]);

  const stats = data?.stats;
  const logs: AdminAuditLogItem[] = data?.logs || [];

  const statCards = useMemo(
    () => [
      {
        key: 'total',
        label: 'Tổng nhật ký ghi nhận',
        value: stats?.totalLogs ?? 0,
        tone: 'blue',
        icon: <History size={22} />,
      },
      {
        key: 'today',
        label: 'Thao tác hôm nay',
        value: stats?.todayLogs ?? 0,
        tone: 'cyan',
        icon: <Clock size={22} />,
      },
      {
        key: 'users',
        label: 'Quản lý tài khoản',
        value: stats?.userActionLogs ?? 0,
        tone: 'purple',
        icon: <Users size={22} />,
      },
      {
        key: 'coursesAndKeys',
        label: 'Khóa học & Mã Key',
        value: (stats?.courseActionLogs ?? 0) + (stats?.keyActionLogs ?? 0),
        tone: 'emerald',
        icon: <KeyRound size={22} />,
      },
    ],
    [stats],
  );

  return (
    <div className="tku-audit-page">
      <header className="tku-admin-header">
        <div className="tku-admin-header__titles">
          <h1 className="tku-admin-header__title">Nhật ký hệ thống</h1>
          <p className="tku-admin-header__subtitle">
            Theo dõi và đối soát toàn bộ thao tác quản trị trên nền tảng học tập TKU.
          </p>
        </div>
      </header>

      <div className="tku-audit-content">
        {isLoading && data === null ? (
          <div className="tku-admin-loading-wrapper">
            <div className="tku-admin-spinner" />
            <span>Đang tải nhật ký hệ thống...</span>
          </div>
        ) : error && data === null ? (
          <div className="tku-audit-card">
            <div className="tku-audit-empty">
              <div className="tku-audit-empty__icon tku-audit-empty__icon--error">
                <AlertCircle size={28} />
              </div>
              <h3 className="tku-audit-empty__title">Không thể tải dữ liệu</h3>
              <p className="tku-audit-empty__desc">{error}</p>
              <button
                type="button"
                className="tku-audit-empty__btn"
                onClick={handleRetry}
              >
                <RotateCw size={15} />
                <span>Thử lại</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            <section className="tku-audit-banner">
              <div className="tku-audit-banner__content">
                <h2 className="tku-audit-banner__title">
                  Nhật ký thao tác quản trị (Audit Log)
                </h2>
                <p className="tku-audit-banner__desc">
                  Lưu vết toàn bộ thao tác khóa tài khoản, quản lý khóa học và mã kích hoạt để minh bạch và dễ đối soát.
                </p>
              </div>
            </section>

            <div className="tku-audit-stats-grid">
              {statCards.map((card) => (
                <div key={card.key} className="tku-audit-stat-card">
                  <div
                    className={`tku-audit-stat-card__icon tku-audit-stat-card__icon--${card.tone}`}
                  >
                    {card.icon}
                  </div>
                  <div className="tku-audit-stat-card__info">
                    <span className="tku-audit-stat-card__label">
                      {card.label}
                    </span>
                    <span className="tku-audit-stat-card__value">
                      {card.value.toLocaleString('vi-VN')}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="tku-audit-filter-bar">
              <div className="tku-audit-search-wrap">
                <Search size={16} className="tku-audit-search-icon" />
                <input
                  type="text"
                  className="tku-audit-search-input"
                  placeholder="Tìm theo tên Admin, đối tượng hoặc lý do..."
                  value={searchKeyword}
                  onChange={(e) => {
                    setSearchKeyword(e.target.value);
                    setPage(1);
                  }}
                />
                {searchKeyword && (
                  <button
                    type="button"
                    className="tku-audit-search-clear"
                    onClick={handleClearSearch}
                    title="Xóa tìm kiếm"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              <CustomSelect
                value={targetFilter}
                onChange={handleTargetChange}
                options={TARGET_OPTIONS}
                icon={<Layers size={14} />}
                ariaLabel="Lọc theo loại đối tượng"
                defaultValue="ALL"
                className="tku-audit-custom-select"
              />

              <CustomSelect
                value={actionFilter}
                onChange={handleActionChange}
                options={ACTION_OPTIONS}
                icon={<ShieldAlert size={14} />}
                ariaLabel="Lọc theo hành động"
                defaultValue="ALL"
                className="tku-audit-custom-select tku-audit-custom-select--wide"
              />
            </div>

            <div className="tku-audit-card">
              {logs.length === 0 ? (
                <div className="tku-audit-empty">
                  <div className="tku-audit-empty__icon">
                    <History size={28} />
                  </div>
                  <h3 className="tku-audit-empty__title">
                    Chưa có nhật ký nào khớp bộ lọc
                  </h3>
                  <p className="tku-audit-empty__desc">
                    Các thao tác khóa tài khoản, ẩn khóa học, phát hành hoặc thu hồi key sẽ tự động được ghi lại tại đây.
                  </p>
                </div>
              ) : (
                <>
                  <div className="tku-audit-table-wrap">
                    <table className="tku-audit-table">
                      <thead>
                        <tr>
                          <th>Thời gian</th>
                          <th>Quản trị viên thực hiện</th>
                          <th>Hành động</th>
                          <th>Đối tượng tác động</th>
                          <th>Lý do &amp; Ghi chú đối soát</th>
                        </tr>
                      </thead>
                      <tbody>
                        {logs.map((log) => {
                          const tone = getActionTone(log.action);
                          return (
                            <tr key={log.id}>
                              <td className="tku-audit-cell-nowrap">
                                <div className="tku-audit-primary-text">
                                  {log.formattedCreatedAt}
                                </div>
                                <div className="tku-audit-sub-text">
                                  {log.timeAgo}
                                </div>
                              </td>
                              <td>
                                <div className="tku-audit-primary-text">
                                  {log.actorName}
                                </div>
                                <div className="tku-audit-sub-text">
                                  {log.actorEmail}
                                </div>
                              </td>
                              <td>
                                <span
                                  className={`tku-audit-action-badge tku-audit-action-badge--${tone}`}
                                >
                                  {tone === 'danger' && <ShieldAlert size={12} />}
                                  <span>{log.actionLabel}</span>
                                </span>
                              </td>
                              <td>
                                <div className="tku-audit-target-type">
                                  {log.targetTypeLabel}
                                </div>
                                <div className="tku-audit-primary-text">
                                  {log.targetLabel || log.targetId || '—'}
                                </div>
                              </td>
                              <td>
                                {log.reason ? (
                                  <div className="tku-audit-reason-pill">
                                    Lý do: {log.reason}
                                  </div>
                                ) : (
                                  <span className="tku-audit-muted-note">
                                    Không có ghi chú bổ sung
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {data && data.totalPages > 1 && (
                    <div className="tku-audit-pagination">
                      <span>
                        Trang {data.page} / {data.totalPages} ({data.total} bản ghi)
                      </span>
                      <div className="tku-audit-pagination-actions">
                        <button
                          type="button"
                          className="tku-audit-page-btn"
                          disabled={data.page <= 1}
                          onClick={() => setPage((p) => Math.max(1, p - 1))}
                        >
                          Trước
                        </button>
                        <button
                          type="button"
                          className="tku-audit-page-btn"
                          disabled={data.page >= data.totalPages}
                          onClick={() =>
                            setPage((p) => Math.min(data.totalPages, p + 1))
                          }
                        >
                          Sau
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default AdminAuditLogsPage;
