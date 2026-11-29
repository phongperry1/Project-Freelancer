import React, { useCallback, useEffect, useState } from 'react';
import {
  History,
  Loader2,
  RotateCw,
  Search,
  ShieldAlert,
} from 'lucide-react';
import {
  adminService,
  type AdminAuditLogItem,
  type AdminAuditLogsResponse,
} from '../../services/admin.service';
import { toast } from '../../context/toastService';
import './adminAuditLogs.css';

const ACTION_OPTIONS = [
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

const TARGET_OPTIONS = [
  { value: 'ALL', label: 'Tất cả đối tượng' },
  { value: 'USER', label: 'Người dùng' },
  { value: 'COURSE', label: 'Khóa học' },
  { value: 'ACTIVATION_KEY', label: 'Mã kích hoạt' },
  { value: 'CONTENT', label: 'Nội dung' },
];

const getActionTone = (action: string): 'danger' | 'success' | 'info' => {
  if (
    action === 'USER_SUSPEND' ||
    action === 'COURSE_HIDE' ||
    action === 'COURSE_DELETE' ||
    action === 'KEY_DELETE'
  ) {
    return 'danger';
  }
  if (
    action === 'USER_UNSUSPEND' ||
    action === 'COURSE_SHOW' ||
    action === 'USER_CREATE' ||
    action === 'COURSE_CREATE' ||
    action === 'KEY_CREATE'
  ) {
    return 'success';
  }
  return 'info';
};

export const AdminAuditLogsPage: React.FC = () => {
  const [data, setData] = useState<AdminAuditLogsResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [searchKeyword, setSearchKeyword] = useState('');
  const [actionFilter, setActionFilter] = useState('ALL');
  const [targetFilter, setTargetFilter] = useState('ALL');
  const [page, setPage] = useState(1);

  const loadLogs = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await adminService.getAuditLogs({
        action: actionFilter,
        targetType: targetFilter,
        search: searchKeyword,
        page,
        limit: 20,
      });
      setData(res);
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : 'Không thể tải nhật ký hệ thống.',
      );
    } finally {
      setIsLoading(false);
    }
  }, [actionFilter, targetFilter, searchKeyword, page]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadLogs();
    }, 180);
    return () => clearTimeout(timer);
  }, [loadLogs]);

  const stats = data?.stats;
  const logs: AdminAuditLogItem[] = data?.logs || [];

  return (
    <div className="tku-audit-page">
      <header className="tku-admin-header">
        <div className="tku-admin-header__titles">
          <h1 className="tku-admin-header__title">Nhật ký hệ thống (Audit Log)</h1>
          <p className="tku-admin-header__subtitle">
            Lưu vết toàn bộ thao tác quản trị quan trọng để minh bạch và dễ đối soát khi vận hành nhiều Admin.
          </p>
        </div>
      </header>

      <div className="tku-audit-content">
        <section className="tku-audit-stats">
          <div className="tku-audit-stat-card">
            <span className="tku-audit-stat-card__label">Tổng nhật ký ghi nhận</span>
            <span className="tku-audit-stat-card__value">{stats?.totalLogs ?? 0}</span>
          </div>
          <div className="tku-audit-stat-card">
            <span className="tku-audit-stat-card__label">Thao tác trong hôm nay</span>
            <span className="tku-audit-stat-card__value" style={{ color: '#1d68f2' }}>
              {stats?.todayLogs ?? 0}
            </span>
          </div>
          <div className="tku-audit-stat-card">
            <span className="tku-audit-stat-card__label">Quản lý Tài khoản</span>
            <span className="tku-audit-stat-card__value">{stats?.userActionLogs ?? 0}</span>
          </div>
          <div className="tku-audit-stat-card">
            <span className="tku-audit-stat-card__label">Khóa học & Mã Key</span>
            <span className="tku-audit-stat-card__value">
              {(stats?.courseActionLogs ?? 0) + (stats?.keyActionLogs ?? 0)}
            </span>
          </div>
        </section>

        <section className="tku-audit-filters">
          <div className="tku-audit-search">
            <Search size={15} />
            <input
              type="text"
              className="tku-audit-input"
              placeholder="Tìm theo tên Admin, đối tượng hoặc lý do..."
              value={searchKeyword}
              onChange={(e) => {
                setSearchKeyword(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <select
            className="tku-audit-select"
            value={targetFilter}
            onChange={(e) => {
              setTargetFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Lọc theo loại đối tượng"
          >
            {TARGET_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <select
            className="tku-audit-select"
            value={actionFilter}
            onChange={(e) => {
              setActionFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Lọc theo hành động"
          >
            {ACTION_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            className="tku-audit-refresh-btn"
            onClick={() => void loadLogs()}
          >
            <RotateCw size={14} />
            <span>Làm mới</span>
          </button>
        </section>

        <section className="tku-audit-card">
          {isLoading ? (
            <div className="tku-admin-loading-wrapper" style={{ minHeight: '260px' }}>
              <Loader2 size={32} className="tku-admin-spin-icon" />
              <span>Đang tải nhật ký hệ thống...</span>
            </div>
          ) : logs.length === 0 ? (
            <div className="tku-audit-empty">
              <History size={34} />
              <strong>Chưa có nhật ký nào khớp bộ lọc</strong>
              <span style={{ fontSize: '13px' }}>
                Các thao tác khóa tài khoản, ẩn khóa học, phát hành hoặc thu hồi key sẽ tự động được ghi lại tại đây.
              </span>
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
                      <th>Lý do & Ghi chú đối soát</th>
                    </tr>
                  </thead>
                  <tbody>
                    {logs.map((log) => {
                      const tone = getActionTone(log.action);
                      return (
                        <tr key={log.id}>
                          <td style={{ whiteSpace: 'nowrap' }}>
                            <div style={{ fontWeight: 600 }}>{log.formattedCreatedAt}</div>
                            <div style={{ fontSize: '12px', color: '#64748b' }}>
                              {log.timeAgo}
                            </div>
                          </td>
                          <td>
                            <div style={{ fontWeight: 700 }}>{log.actorName}</div>
                            <div style={{ fontSize: '12px', color: '#64748b' }}>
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
                            <div style={{ fontSize: '11.5px', fontWeight: 700, color: '#64748b' }}>
                              {log.targetTypeLabel}
                            </div>
                            <div style={{ fontWeight: 600 }}>
                              {log.targetLabel || log.targetId || '—'}
                            </div>
                          </td>
                          <td>
                            {log.reason ? (
                              <div className="tku-audit-reason-pill">
                                Lý do: {log.reason}
                              </div>
                            ) : (
                              <span style={{ color: '#94a3b8', fontSize: '12.5px' }}>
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
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                      type="button"
                      className="tku-audit-refresh-btn"
                      disabled={data.page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      Trước
                    </button>
                    <button
                      type="button"
                      className="tku-audit-refresh-btn"
                      disabled={data.page >= data.totalPages}
                      onClick={() => setPage((p) => Math.min(data.totalPages, p + 1))}
                    >
                      Sau
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
};

export default AdminAuditLogsPage;
