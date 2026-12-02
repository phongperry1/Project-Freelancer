import {
  ArrowRight,
  Award,
  Bell,
  BellOff,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  FileCheck,
  Home,
  Loader2,
  MessageSquare,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from '../../context/useToast';
import {
  notificationService,
  type NotificationItem,
} from '../../services/notification.service';
import { formatRelativeTime } from '../../utils/dateFormat';
import '../course/coursesPage.css';
import './studentNotifications.css';

type TabType = 'ALL' | 'UNREAD' | 'QA' | 'EVALUATION' | 'EXAM';
type NotificationCategory = 'EXAM' | 'QA' | 'EVALUATION' | 'GENERAL';

const INITIAL_VISIBLE_COUNT = 10;

const getStartOfTodayMs = (): number => {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
};

const formatDateGroupLabel = (dateStr: string, startOfToday: number): string => {
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return 'Gần đây';
  const startOfItem = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const diffDays = Math.floor((startOfToday - startOfItem) / 86_400_000);

  if (diffDays <= 0) return 'Hôm nay';
  if (diffDays === 1) return 'Hôm qua';
  if (diffDays < 7) return '7 ngày qua';
  return 'Trước đó';
};

type CategorizedNotification = {
  item: NotificationItem;
  category: NotificationCategory;
};

const getNotificationCategory = (
  item: NotificationItem,
): NotificationCategory => {
  const t = (item.title || '').toLowerCase();
  const c = (item.content || '').toLowerCase();
  const url = (item.targetUrl || '').toLowerCase();

  if (
    url.includes('focus=teacher-evaluations') ||
    t.includes('nhận xét học tập') ||
    t.includes('đánh giá') ||
    c.includes('đánh giá học tập')
  ) {
    return 'EVALUATION';
  }

  if (
    t.includes('kiểm tra') ||
    t.includes('bài nộp') ||
    t.includes('bài làm') ||
    t.includes('chấm') ||
    t.includes('kết quả') ||
    c.includes('bài nộp') ||
    c.includes('kiểm tra') ||
    url.includes('/exams') ||
    url.includes('/results')
  ) {
    return 'EXAM';
  }

  if (
    t.includes('câu hỏi') ||
    t.includes('bình luận') ||
    t.includes('thảo luận') ||
    t.includes('phản hồi') ||
    t.includes('ghim') ||
    c.includes('bình luận') ||
    c.includes('câu hỏi') ||
    url.includes('/discussions') ||
    url.includes('tab=discussion')
  ) {
    return 'QA';
  }

  return 'GENERAL';
};

const CATEGORY_META: Record<
  NotificationCategory,
  {
    label: string;
    badgeClass: string;
    iconClass: string;
    Icon: React.ComponentType<{ size?: number }>;
  }
> = {
  QA: {
    label: 'Hỏi đáp & Thảo luận',
    badgeClass: 'is-qa',
    iconClass: 'tku-notif-card__icon-box--qa',
    Icon: MessageSquare,
  },
  EVALUATION: {
    label: 'Đánh giá giảng viên',
    badgeClass: 'is-evaluation',
    iconClass: 'tku-notif-card__icon-box--evaluation',
    Icon: Award,
  },
  EXAM: {
    label: 'Bài kiểm tra',
    badgeClass: 'is-exam',
    iconClass: 'tku-notif-card__icon-box--exam',
    Icon: FileCheck,
  },
  GENERAL: {
    label: 'Tin học vụ',
    badgeClass: 'is-general',
    iconClass: 'tku-notif-card__icon-box--general',
    Icon: Bell,
  },
};

const FILTER_TAB_CONFIG: Array<{
  key: TabType;
  label: string;
  Icon: React.ComponentType<{ size?: number }>;
}> = [
  { key: 'ALL', label: 'Tất cả', Icon: Sparkles },
  { key: 'UNREAD', label: 'Chưa đọc', Icon: Bell },
  { key: 'QA', label: 'Hỏi đáp & Thảo luận', Icon: MessageSquare },
  { key: 'EVALUATION', label: 'Đánh giá giảng viên', Icon: Award },
  { key: 'EXAM', label: 'Bài kiểm tra', Icon: FileCheck },
];

export const StudentNotificationsPage: React.FC = () => {
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<TabType>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isMarkingAll, setIsMarkingAll] = useState<boolean>(false);
  const [visibleLimit, setVisibleLimit] = useState<number>(INITIAL_VISIBLE_COUNT);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const isMountedRef = useRef<boolean>(true);
  const lastRefreshAtRef = useRef<number>(0);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const fetchNotifications = useCallback(
    (isInitialLoad: boolean, bypassCooldown = false) => {
      const now = Date.now();
      if (!isInitialLoad && !bypassCooldown && now - lastRefreshAtRef.current < 1500) {
        return Promise.resolve();
      }
      lastRefreshAtRef.current = now;
      return notificationService
        .getNotifications(50)
        .then((res) => {
          if (!isMountedRef.current) return;
          setNotifications(res.notifications || []);
          setUnreadCount(res.unreadCount || 0);
        })
        .catch((err: unknown) => {
          if (isInitialLoad && isMountedRef.current) {
            const message =
              err instanceof Error ? err.message : 'Không thể tải thông báo học tập';
            toast.error(message);
          }
        })
        .finally(() => {
          if (isInitialLoad && isMountedRef.current) {
            setIsLoading(false);
          }
        });
    },
    [],
  );

  useEffect(() => {
    void fetchNotifications(true, true);
  }, [fetchNotifications]);

  // Đồng bộ tự động danh sách khi nhận thông báo mới hoặc quay lại tab
  useEffect(() => {
    const handleNewNotification = () => {
      if (!document.hidden) {
        void fetchNotifications(false, true);
      }
    };
    const handleTabReturn = () => {
      if (!document.hidden) {
        void fetchNotifications(false, false);
      }
    };
    window.addEventListener('tku:new-notification', handleNewNotification);
    window.addEventListener('focus', handleTabReturn);
    document.addEventListener('visibilitychange', handleTabReturn);
    return () => {
      window.removeEventListener('tku:new-notification', handleNewNotification);
      window.removeEventListener('focus', handleTabReturn);
      document.removeEventListener('visibilitychange', handleTabReturn);
    };
  }, [fetchNotifications]);

  const handleSelectTab = (tab: TabType) => {
    setActiveTab(tab);
    setVisibleLimit(INITIAL_VISIBLE_COUNT);
  };

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    setVisibleLimit(INITIAL_VISIBLE_COUNT);
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setActiveTab('ALL');
    setVisibleLimit(INITIAL_VISIBLE_COUNT);
  };

  const unreadCountRef = useRef(unreadCount);
  useEffect(() => {
    unreadCountRef.current = unreadCount;
  }, [unreadCount]);

  const markSingleAsReadLocally = useCallback((item: NotificationItem) => {
    if (item.isRead) return;
    const nextCount = Math.max(0, unreadCountRef.current - 1);
    unreadCountRef.current = nextCount;
    setNotifications((prev) =>
      prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n)),
    );
    setUnreadCount(nextCount);
    window.dispatchEvent(
      new CustomEvent('tku:notification-read', {
        detail: { id: item.id, count: nextCount },
      }),
    );
    void notificationService.markAsRead(item.id).catch(() => {});
  }, []);

  const handleMarkAllAsRead = async () => {
    if (unreadCount === 0 || isMarkingAll) return;
    try {
      setIsMarkingAll(true);
      await notificationService.markAllAsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
      toast.success('Đã đánh dấu tất cả thông báo là đã đọc');
      window.dispatchEvent(
        new CustomEvent('tku:notification-read', {
          detail: { all: true, count: 0 },
        }),
      );
    } catch {
      toast.error('Không thể đánh dấu đã đọc. Vui lòng thử lại.');
    } finally {
      setIsMarkingAll(false);
    }
  };

  const handleNotificationClick = (item: NotificationItem) => {
    markSingleAsReadLocally(item);
    if (item.targetUrl) {
      navigate(item.targetUrl);
    }
  };

  const handleQuickMarkRead = (
    e: React.MouseEvent<HTMLButtonElement>,
    item: NotificationItem,
  ) => {
    e.stopPropagation();
    markSingleAsReadLocally(item);
  };

  // Phân loại danh mục 1 lần cho mỗi lần danh sách notifications thay đổi
  const categorizedNotifications = useMemo<CategorizedNotification[]>(
    () =>
      notifications.map((item) => ({
        item,
        category: getNotificationCategory(item),
      })),
    [notifications],
  );

  // Thống kê danh mục
  const categoryStats = useMemo(() => {
    let exam = 0;
    let qa = 0;
    let evaluation = 0;

    for (const { category } of categorizedNotifications) {
      if (category === 'EXAM') exam++;
      else if (category === 'QA') qa++;
      else if (category === 'EVALUATION') evaluation++;
    }

    return { exam, qa, evaluation };
  }, [categorizedNotifications]);

  // Lọc theo Tab & Từ khóa tìm kiếm
  const filteredNotifications = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return categorizedNotifications.filter(({ item, category }) => {
      if (activeTab === 'UNREAD' && item.isRead) return false;
      if (activeTab === 'EXAM' && category !== 'EXAM') return false;
      if (activeTab === 'QA' && category !== 'QA') return false;
      if (activeTab === 'EVALUATION' && category !== 'EVALUATION') return false;

      if (q) {
        const title = (item.title || '').toLowerCase();
        const content = (item.content || '').toLowerCase();
        return title.includes(q) || content.includes(q);
      }

      return true;
    });
  }, [categorizedNotifications, activeTab, searchQuery]);

  const displayedNotifications = useMemo(
    () => filteredNotifications.slice(0, visibleLimit),
    [filteredNotifications, visibleLimit],
  );

  const groupedNotifications = useMemo(() => {
    const startOfToday = getStartOfTodayMs();
    const groupsMap = new Map<string, CategorizedNotification[]>();
    for (const entry of displayedNotifications) {
      const label = formatDateGroupLabel(entry.item.createdAt, startOfToday);
      const bucket = groupsMap.get(label);
      if (bucket) {
        bucket.push(entry);
      } else {
        groupsMap.set(label, [entry]);
      }
    }
    return Array.from(groupsMap.entries()).map(([label, items]) => ({
      label,
      items,
    }));
  }, [displayedNotifications]);

  const hasMore = filteredNotifications.length > displayedNotifications.length;
  const remainingCount = filteredNotifications.length - displayedNotifications.length;

  const resolveActionLabel = (
    item: NotificationItem,
    category: NotificationCategory,
  ): string => {
    if (category === 'EXAM') return 'Vào làm bài kiểm tra';
    if (category === 'QA') {
      return (item.title || '').toLowerCase().includes('ghim')
        ? 'Xem lời giải được ghim'
        : 'Xem phản hồi thảo luận';
    }
    if (category === 'EVALUATION') return 'Xem nhận xét từ giảng viên';
    return 'Xem chi tiết';
  };

  return (
    <div className="tku-notif-page">
      <main className="tku-notif-page__main">
        {/* ================================================================
            1. ACADEMIC HERO BANNER (ĐỒNG BỘ 100% TOÀN HỆ THỐNG TKU)
            ================================================================ */}
        <section className="tku-courses-hub-hero">
          <div className="tku-container">
            <nav className="tku-hero-breadcrumbs" aria-label="Đường dẫn điều hướng">
              <Link to="/" className="tku-hero-breadcrumb-link">
                <Home size={14} />
                <span>Trang chủ</span>
              </Link>
              <ChevronRight size={13} className="tku-hero-breadcrumb-sep" />
              <span className="tku-hero-breadcrumb-current">Thông báo của tôi</span>
            </nav>

            <div className="tku-courses-hub-hero__grid">
              <div className="tku-courses-hub-hero__main">
                <div className="tku-courses-hub-hero__tag-wrap">
                  <span className="tku-courses-hub-hero__tag">
                    <Bell size={14} />
                    <span>TRUNG TÂM THÔNG BÁO HỌC TẬP</span>
                  </span>
                  <span className="tku-courses-hub-hero__subtag">
                    Cập nhật trực tiếp từ Giảng viên
                  </span>
                </div>

                <h1 className="tku-courses-hub-hero__title">
                  Trung tâm thông báo học tập
                </h1>

                <p className="tku-courses-hub-hero__desc">
                  Theo dõi kịp thời phản hồi thảo luận bài học, đánh giá học tập từ giảng viên, bài kiểm tra mới và tin tức học vụ quan trọng.
                </p>
              </div>

              <div className="tku-courses-hub-stats-grid">
                <div className="tku-hub-glass-card">
                  <div className="tku-hub-glass-card__icon tku-hub-glass-card__icon--blue">
                    <Bell size={20} />
                  </div>
                  <div className="tku-hub-glass-card__content">
                    <span className="tku-hub-glass-card__num">{notifications.length}</span>
                    <span className="tku-hub-glass-card__lbl">Tổng thông báo</span>
                  </div>
                </div>

                <div className="tku-hub-glass-card">
                  <div className="tku-hub-glass-card__icon tku-hub-glass-card__icon--amber">
                    <Sparkles size={20} />
                  </div>
                  <div className="tku-hub-glass-card__content">
                    <span className="tku-hub-glass-card__num">{unreadCount}</span>
                    <span className="tku-hub-glass-card__lbl">Cần xem ngay</span>
                  </div>
                </div>

                <div className="tku-hub-glass-card">
                  <div className="tku-hub-glass-card__icon tku-hub-glass-card__icon--purple">
                    <MessageSquare size={20} />
                  </div>
                  <div className="tku-hub-glass-card__content">
                    <span className="tku-hub-glass-card__num">{categoryStats.qa}</span>
                    <span className="tku-hub-glass-card__lbl">Hỏi đáp & Thảo luận</span>
                  </div>
                </div>

                <div className="tku-hub-glass-card">
                  <div className="tku-hub-glass-card__icon tku-hub-glass-card__icon--emerald">
                    <Award size={20} />
                  </div>
                  <div className="tku-hub-glass-card__content">
                    <span className="tku-hub-glass-card__num">
                      {categoryStats.evaluation + categoryStats.exam}
                    </span>
                    <span className="tku-hub-glass-card__lbl">Đánh giá & Kiểm tra</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================
            2. BODY CONTENT (ĐỒNG BỘ TOOLBAR & CARD CHUẨN QAPage / LessonsPage)
            ================================================================ */}
        <div className="tku-container tku-notif-container">
          {/* Unified Toolbar Card */}
          <div className="tku-courses-hub__toolbar tku-notif-toolbar-card">
            <div className="tku-notif-toolbar-top">
              {/* Ô tìm kiếm */}
              <div className="tku-courses-search-wrap">
                <Search size={18} className="tku-courses-search-icon" aria-hidden="true" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  placeholder="Tìm kiếm thông báo theo tiêu đề, bài giảng, khóa học..."
                  className="tku-courses-search-input"
                  aria-label="Tìm kiếm thông báo"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => handleSearchChange('')}
                    className="tku-courses-search-clear"
                    aria-label="Xóa từ khóa tìm kiếm"
                  >
                    <X size={16} />
                  </button>
                )}
              </div>

              {/* Trạng thái & nút Đánh dấu tất cả đã đọc */}
              <div className="tku-notif-toolbar-actions">
                {unreadCount > 0 ? (
                  <button
                    type="button"
                    onClick={handleMarkAllAsRead}
                    disabled={isMarkingAll}
                    className="tku-notif-mark-all-btn"
                    title="Đánh dấu tất cả thông báo là đã đọc"
                  >
                    {isMarkingAll ? (
                      <Loader2 size={15} className="tku-notif-spinner" />
                    ) : (
                      <CheckCheck size={15} />
                    )}
                    <span>Đánh dấu tất cả đã đọc ({unreadCount})</span>
                  </button>
                ) : notifications.length > 0 ? (
                  <span className="tku-notif-all-read-pill">
                    <CheckCircle2 size={14} />
                    <span>Đã xem tất cả thông báo</span>
                  </span>
                ) : null}
              </div>
            </div>

            {/* Hàng chip lọc đồng bộ QAPage */}
            <div className="tku-notif-filter-row">
              <div
                className="tku-notif-filter-chips"
                role="tablist"
                aria-label="Phân loại thông báo"
              >
                {FILTER_TAB_CONFIG.map(({ key, label, Icon }) => {
                  const isActive = activeTab === key;
                  const count =
                    key === 'ALL'
                      ? notifications.length
                      : key === 'UNREAD'
                      ? unreadCount
                      : key === 'QA'
                      ? categoryStats.qa
                      : key === 'EVALUATION'
                      ? categoryStats.evaluation
                      : categoryStats.exam;
                  const unreadHighlight = key === 'UNREAD' && unreadCount > 0 && !isActive;

                  return (
                    <button
                      key={key}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => handleSelectTab(key)}
                      className={`tku-notif-filter-chip ${isActive ? 'is-active' : ''}`}
                    >
                      <Icon size={14} />
                      <span>{label}</span>
                      <span
                        className={`tku-notif-chip-count ${
                          unreadHighlight ? 'is-unread' : ''
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>

              <span className="tku-notif-summary-count">
                {filteredNotifications.length} thông báo phù hợp
              </span>
            </div>
          </div>

          {/* Danh sách thông báo */}
          {isLoading ? (
            <div className="tku-notif-loading-box">
              <Loader2 size={32} className="tku-notif-spinner" />
              <span>Đang tải thông báo học tập...</span>
            </div>
          ) : filteredNotifications.length === 0 ? (
            <div className="tku-notif-empty-state">
              <div className="tku-notif-empty-icon-box">
                <BellOff size={32} />
              </div>
              <h3 className="tku-notif-empty-title">
                {searchQuery.trim()
                  ? 'Không tìm thấy thông báo phù hợp'
                  : activeTab === 'UNREAD'
                  ? 'Bạn đã đọc hết tất cả thông báo!'
                  : 'Chưa có thông báo nào trong mục này.'}
              </h3>
              <p className="tku-notif-empty-desc">
                {searchQuery.trim()
                  ? `Không có thông báo nào khớp với từ khóa "${searchQuery.trim()}".`
                  : activeTab === 'UNREAD'
                  ? 'Tuyệt vời! Hiện không còn thông báo học tập nào chưa được xử lý.'
                  : 'Mọi thông báo về bài kiểm tra mới, đánh giá giảng viên và phản hồi thảo luận sẽ hiển thị tại đây.'}
              </p>
              {(searchQuery.trim() || activeTab !== 'ALL') && (
                <button
                  type="button"
                  className="tku-notif-empty-reset-btn"
                  onClick={handleResetFilters}
                >
                  Xem tất cả thông báo
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="tku-notif-groups">
                {groupedNotifications.map((group) => (
                  <section key={group.label} className="tku-notif-group">
                    <div className="tku-notif-group__header">
                      <span className="tku-notif-group__label">{group.label}</span>
                      <span className="tku-notif-group__count">{group.items.length}</span>
                    </div>

                    <div className="tku-notif-list">
                      {group.items.map(({ item, category }) => {
                        const categoryMeta = CATEGORY_META[category];
                        const CategoryIcon = categoryMeta.Icon;

                        return (
                          <article
                            key={item.id}
                            className={`tku-notif-card ${!item.isRead ? 'is-unread' : ''}`}
                            onClick={() => handleNotificationClick(item)}
                          >
                            {/* Cột Trái: Icon + Nội dung ngắn gọn, cân đối */}
                            <div className="tku-notif-card__main">
                              <div className={`tku-notif-card__icon-box ${categoryMeta.iconClass}`}>
                                <CategoryIcon size={20} />
                              </div>

                              <div className="tku-notif-card__body">
                                <div className="tku-notif-card__top-line">
                                  <h3 className="tku-notif-card__title">{item.title}</h3>
                                  {!item.isRead && (
                                    <span className="tku-notif-status-badge">
                                      <span className="tku-notif-unread-dot" />
                                      <span>Mới</span>
                                    </span>
                                  )}
                                  <span className={`tku-notif-cat-badge ${categoryMeta.badgeClass}`}>
                                    {categoryMeta.label}
                                  </span>
                                  <span className="tku-notif-time-inline">
                                    <Clock size={12} />
                                    <span>{formatRelativeTime(item.createdAt)}</span>
                                  </span>
                                  {item.isRead && (
                                    <span className="tku-notif-read-indicator">
                                      <Check size={12} />
                                      <span>Đã xem</span>
                                    </span>
                                  )}
                                </div>

                                <p className="tku-notif-card__content">{item.content}</p>
                              </div>
                            </div>

                            {/* Cột Phải: Nút đánh dấu đã đọc nhanh + Nút hành động */}
                            <div className="tku-notif-card__actions">
                              {!item.isRead && (
                                <button
                                  type="button"
                                  className="tku-notif-quick-read-btn"
                                  onClick={(e) => handleQuickMarkRead(e, item)}
                                  title="Đánh dấu đã đọc"
                                >
                                  <Check size={13} />
                                  <span>Đã đọc</span>
                                </button>
                              )}

                              {item.targetUrl && (
                                <button
                                  type="button"
                                  className="tku-notif-cta-pill"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleNotificationClick(item);
                                  }}
                                >
                                  <span>{resolveActionLabel(item, category)}</span>
                                  <ArrowRight size={14} className="tku-notif-card__arrow" />
                                </button>
                              )}
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>

              {hasMore && (
                <div className="tku-notif-load-more-wrap">
                  <button
                    type="button"
                    className="tku-notif-load-more-btn"
                    onClick={() => setVisibleLimit((prev) => prev + INITIAL_VISIBLE_COUNT)}
                  >
                    <span>
                      Xem thêm {Math.min(remainingCount, INITIAL_VISIBLE_COUNT)} thông báo ({remainingCount} còn lại)
                    </span>
                    <ChevronDown size={16} />
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
};

export default StudentNotificationsPage;
