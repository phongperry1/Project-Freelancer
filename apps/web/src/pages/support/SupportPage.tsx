import React, { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  FileText,
  Headphones,
  HelpCircle,
  Home,
  KeyRound,
  MessageSquare,
  PlayCircle,
  Search,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import '../course/coursesPage.css';
import '../qa/qaPage.css';
import './supportPage.css';
import {
  SUPPORT_FAQS as FAQ_DATA,
  type FAQItem,
  type SpecificCategory,
  type SupportCategory,
} from '../../data/supportFaq.data';
import { SITE_BRAND_NAME, SITE_CONTACT } from '../../data/seo.data';

export type { SupportCategory };

const TOPIC_HUBS: Array<{
  key: SpecificCategory;
  title: string;
  desc: string;
  tone: 'blue' | 'emerald' | 'amber' | 'purple';
  Icon: React.ComponentType<{ size?: number }>;
}> = [
  {
    key: 'activation',
    title: 'Kích hoạt khóa học',
    desc: 'Hướng dẫn nhập mã Key bản quyền, kiểm tra thời hạn và mở khóa toàn bộ bài giảng.',
    tone: 'blue',
    Icon: KeyRound,
  },
  {
    key: 'learning',
    title: 'Bài giảng & Học tập',
    desc: 'Xem video theo lộ trình, ghi chú mốc thời gian, tải tài liệu PDF và theo dõi tiến độ.',
    tone: 'emerald',
    Icon: PlayCircle,
  },
  {
    key: 'exam',
    title: 'Kiểm tra & Đề thi',
    desc: 'Quy trình làm bài thi trắc nghiệm trực tuyến, nộp bài, xem lời giải và kho câu sai.',
    tone: 'amber',
    Icon: FileText,
  },
  {
    key: 'account',
    title: 'Tài khoản & Kỹ thuật',
    desc: 'Quản lý mật khẩu, đăng nhập nhiều thiết bị, bảo mật và khắc phục sự cố phát video.',
    tone: 'purple',
    Icon: UserCheck,
  },
];

const CATEGORY_TABS: Array<{
  key: SupportCategory;
  label: string;
  Icon: React.ComponentType<{ size?: number }>;
}> = [
  { key: 'all', label: 'Tất cả câu hỏi', Icon: HelpCircle },
  ...TOPIC_HUBS.map((topic) => ({
    key: topic.key,
    label: topic.title,
    Icon: topic.Icon,
  })),
];

const FAQ_ITEMS_WITH_SEARCH = FAQ_DATA.map((item) => ({
  item,
  searchText: [
    item.question,
    item.tag,
    item.categoryLabel,
    ...item.answerParagraphs,
    ...(item.bulletPoints || []),
    item.note || '',
  ]
    .join('\n')
    .toLowerCase(),
}));

const TOPIC_ICON_BY_KEY: Record<SpecificCategory, React.ComponentType<{ size?: number }>> = {
  activation: KeyRound,
  learning: PlayCircle,
  exam: FileText,
  account: UserCheck,
};

const HERO_STATS: Array<{
  tone: 'blue' | 'emerald' | 'amber' | 'purple';
  num: string;
  lbl: string;
  Icon: React.ComponentType<{ size?: number }>;
}> = [
  { tone: 'blue', num: '< 15 phút', lbl: 'Phản hồi trung bình', Icon: Clock },
  { tone: 'emerald', num: '100%', lbl: 'Tỷ lệ giải đáp yêu cầu', Icon: CheckCircle2 },
  { tone: 'amber', num: `${FAQ_DATA.length}`, lbl: 'Chủ đề hướng dẫn', Icon: HelpCircle },
  { tone: 'purple', num: SITE_CONTACT.supportHours, lbl: 'Hỗ trợ trực tuyến', Icon: Headphones },
];

const TAB_COUNTS: Record<SupportCategory, number> = FAQ_DATA.reduce(
  (counts, item) => {
    counts[item.category] += 1;
    return counts;
  },
  {
    all: FAQ_DATA.length,
    activation: 0,
    learning: 0,
    exam: 0,
    account: 0,
  } as Record<SupportCategory, number>,
);

interface SupportFaqCardProps {
  faq: FAQItem;
  isOpen: boolean;
  onToggle: (id: string) => void;
}

const SupportFaqCard: React.FC<SupportFaqCardProps> = React.memo(({ faq, isOpen, onToggle }) => {
  const answerId = `faq-answer-${faq.id}`;
  const FaqIcon = TOPIC_ICON_BY_KEY[faq.category];

  return (
    <div className={`tku-support-faq-card ${isOpen ? 'is-open' : ''}`}>
      <button
        type="button"
        onClick={() => onToggle(faq.id)}
        className="tku-support-faq-question-btn"
        aria-expanded={isOpen}
        aria-controls={answerId}
      >
        <div className="tku-support-faq-q-left">
          <span className={`tku-support-faq-q-icon is-cat-${faq.category}`} aria-hidden="true">
            <FaqIcon size={18} />
          </span>

          <div className="tku-support-faq-q-content">
            <div className="tku-support-faq-meta-row">
              <span className={`tku-support-faq-badge is-cat-${faq.category}`}>
                {faq.categoryLabel}
              </span>
              <span className="tku-support-faq-tag">{faq.tag}</span>
            </div>
            <h3 className="tku-support-faq-question-text">{faq.question}</h3>
          </div>
        </div>

        <div className="tku-support-faq-toggle-icon" aria-hidden="true">
          <ChevronDown size={18} />
        </div>
      </button>

      {isOpen && (
        <div id={answerId} className="tku-support-faq-answer">
          {faq.answerParagraphs.map((para, pIdx) => (
            <p key={pIdx}>{para}</p>
          ))}

          {faq.bulletPoints && faq.bulletPoints.length > 0 && (
            <ul className="tku-support-faq-bullets">
              {faq.bulletPoints.map((b, bIdx) => (
                <li key={bIdx}>{b}</li>
              ))}
            </ul>
          )}

          {faq.note && (
            <div className="tku-support-faq-note">
              <AlertCircle size={16} className="tku-support-faq-note__icon" />
              <span>{faq.note}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
});
SupportFaqCard.displayName = 'SupportFaqCard';

export const SupportPage: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<SupportCategory>('all');
  const [openFaqIds, setOpenFaqIds] = useState<Set<string>>(() => new Set());

  const filteredFaqs = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const results: FAQItem[] = [];

    for (const entry of FAQ_ITEMS_WITH_SEARCH) {
      if (selectedCategory !== 'all' && entry.item.category !== selectedCategory) continue;
      if (query && !entry.searchText.includes(query)) continue;
      results.push(entry.item);
    }

    return results;
  }, [selectedCategory, searchQuery]);

  const handleToggleFaq = useCallback((id: string) => {
    setOpenFaqIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const handleSelectCategory = useCallback((cat: SupportCategory) => {
    setSelectedCategory(cat);
    setOpenFaqIds((prev) => (prev.size === 0 ? prev : new Set()));
  }, []);

  const handleTabClick = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      const cat = e.currentTarget.dataset.category as SupportCategory | undefined;
      if (cat) handleSelectCategory(cat);
    },
    [handleSelectCategory],
  );

  const handleTopicCardClick = useCallback((e: React.MouseEvent<HTMLButtonElement>) => {
    const cat = e.currentTarget.dataset.category as SpecificCategory | undefined;
    if (!cat) return;
    setSelectedCategory((prev) => (prev === cat ? 'all' : cat));
    setOpenFaqIds((prev) => (prev.size === 0 ? prev : new Set()));
    const el = document.getElementById('support-faq-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  const handleResetFilters = useCallback(() => {
    setSearchQuery('');
    setSelectedCategory('all');
    setOpenFaqIds((prev) => (prev.size === 0 ? prev : new Set()));
  }, []);

  return (
    <div className="tku-courses-page-wrapper">
      <main className="tku-courses-page-main">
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
              <span className="tku-hero-breadcrumb-current">Trung tâm Hỗ trợ Học sinh</span>
            </nav>

            <div className="tku-courses-hub-hero__grid">
              <div className="tku-courses-hub-hero__main">
                <div className="tku-courses-hub-hero__tag-wrap">
                  <span className="tku-courses-hub-hero__tag">
                    <Sparkles size={14} />
                    <span>TRUNG TÂM HỖ TRỢ & HỌC VỤ TKU</span>
                  </span>
                  <span className="tku-courses-hub-hero__subtag">
                    Đồng hành cùng học sinh 24/7
                  </span>
                </div>

                <h1 className="tku-courses-hub-hero__title">
                  Trung tâm Hỗ trợ & Chăm sóc Học sinh
                </h1>

                <p className="tku-courses-hub-hero__desc">
                  Giải đáp chi tiết thắc mắc về kích hoạt khóa học, phương pháp học tập trực tuyến, hướng dẫn làm bài kiểm tra và xử lý các vấn đề kỹ thuật nhanh chóng.
                </p>
              </div>

              <div className="tku-courses-hub-stats-grid">
                {HERO_STATS.map(({ tone, num, lbl, Icon }) => (
                  <div key={lbl} className="tku-hub-glass-card">
                    <div className={`tku-hub-glass-card__icon tku-hub-glass-card__icon--${tone}`}>
                      <Icon size={20} />
                    </div>
                    <div className="tku-hub-glass-card__content">
                      <span className="tku-hub-glass-card__num">{num}</span>
                      <span className="tku-hub-glass-card__lbl">{lbl}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <div className="tku-container tku-courses-hub-container">
          {/* ================================================================
              2. 4 KHỐI CHỦ ĐỀ HỖ TRỢ CHÍNH (TOPIC HUBS)
              ================================================================ */}
          <div className="tku-support-topics-grid">
            {TOPIC_HUBS.map((topic) => {
              const isSelected = selectedCategory === topic.key;
              return (
                <button
                  key={topic.key}
                  type="button"
                  data-category={topic.key}
                  onClick={handleTopicCardClick}
                  className={`tku-support-topic-card is-tone-${topic.tone} ${
                    isSelected ? 'is-active' : ''
                  }`}
                >
                  <div className="tku-support-topic-card__top">
                    <div
                      className={`tku-support-topic-card__icon-box tku-support-topic-card__icon-box--${topic.tone}`}
                    >
                      <topic.Icon size={21} />
                    </div>
                    <span className="tku-support-topic-card__count-pill">
                      {TAB_COUNTS[topic.key]} hướng dẫn
                    </span>
                  </div>

                  <h3 className="tku-support-topic-card__title">{topic.title}</h3>
                  <p className="tku-support-topic-card__desc">{topic.desc}</p>

                  <span className="tku-support-topic-card__meta">
                    <span>{isSelected ? 'Đang lọc nhóm này' : 'Xem hướng dẫn'}</span>
                    <ArrowRight size={14} className="tku-support-topic-card__meta-arrow" />
                  </span>
                </button>
              );
            })}
          </div>

          {/* ================================================================
              3. FAQ SECTION VỚI UNIFIED TOOLBAR ĐỒNG BỘ QAPage & Notifications
              ================================================================ */}
          <section id="support-faq-section" className="tku-support-faq-section">
            <div className="tku-support-section-header">
              <div className="tku-support-section-header__left">
                <span className="tku-support-section-header__badge">
                  <HelpCircle size={13} />
                  <span>Câu hỏi thường gặp</span>
                </span>
                <h2 className="tku-support-section-header__title">
                  Giải đáp Thắc mắc Phổ biến
                </h2>
                <p className="tku-support-section-header__subtitle">
                  Tìm nhanh hướng dẫn cho các thao tác kích hoạt khóa học, xem bài giảng và làm bài kiểm tra trên TKU.
                </p>
              </div>
            </div>

            {/* Unified White Toolbar Card (đồng bộ chuẩn TKU Hub) */}
            <div className="tku-support-toolbar-card">
              <div className="tku-support-toolbar-top">
                <div className="tku-courses-search-wrap">
                  <Search size={18} className="tku-courses-search-icon" aria-hidden="true" />
                  <input
                    type="text"
                    placeholder="Tìm kiếm câu hỏi (ví dụ: mã kích hoạt, xem lại video, đổi mật khẩu, nộp bài thi...)"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="tku-courses-search-input"
                    aria-label="Tìm kiếm câu hỏi hỗ trợ"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="tku-courses-search-clear"
                      aria-label="Xóa tìm kiếm"
                    >
                      <X size={16} />
                    </button>
                  )}
                </div>

                <span className="tku-support-toolbar-count">
                  {filteredFaqs.length} / {FAQ_DATA.length} câu hỏi hướng dẫn
                </span>
              </div>

              <div className="tku-support-tabs-row" role="tablist" aria-label="Lọc câu hỏi theo chủ đề">
                {CATEGORY_TABS.map((tab) => {
                  const count = TAB_COUNTS[tab.key];
                  const isActive = tab.key === selectedCategory;

                  return (
                    <button
                      key={tab.key}
                      type="button"
                      role="tab"
                      data-category={tab.key}
                      aria-selected={isActive}
                      onClick={handleTabClick}
                      className={`tku-support-tab-btn ${isActive ? 'is-active' : ''}`}
                    >
                      <tab.Icon size={14} />
                      <span>{tab.label}</span>
                      <span className="tku-support-tab-count">{count}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* FAQ Accordion List */}
            {filteredFaqs.length > 0 ? (
              <div className="tku-support-faq-list">
                {filteredFaqs.map((faq) => (
                  <SupportFaqCard
                    key={faq.id}
                    faq={faq}
                    isOpen={openFaqIds.has(faq.id)}
                    onToggle={handleToggleFaq}
                  />
                ))}
              </div>
            ) : (
              <div className="tku-qa-empty-state">
                <div className="tku-qa-empty-icon">
                  <HelpCircle size={32} />
                </div>
                <h3 className="tku-qa-empty-title">Không tìm thấy câu hỏi phù hợp</h3>
                <p className="tku-qa-empty-desc">
                  Không có nội dung hướng dẫn nào khớp với từ khóa &ldquo;{searchQuery}&rdquo;. Hãy thử tìm với từ khóa khác!
                </p>
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="tku-qa-ask-btn tku-support-empty-reset-btn"
                >
                  <span>Xem tất cả câu hỏi</span>
                </button>
              </div>
            )}
          </section>

          {/* ================================================================
              4. BOTTOM CALLOUT BANNER: CHUYỂN TIẾP SANG HỎI ĐÁP & HỌC TẬP
              ================================================================ */}
          <section className="tku-support-cta-banner" aria-label="Kênh hỗ trợ học tập khác">
            <div className="tku-support-cta-banner__left">
              <div className="tku-support-cta-banner__icon">
                <MessageSquare size={22} />
              </div>
              <div>
                <h3 className="tku-support-cta-banner__title">
                  Vẫn còn thắc mắc về bài giảng hoặc bài tập Hóa học?
                </h3>
                <p className="tku-support-cta-banner__desc">
                  Đặt câu hỏi trực tiếp cho Giảng viên tại mục Hỏi đáp hoặc liên hệ {SITE_BRAND_NAME} ({SITE_CONTACT.city}) qua Hotline/Zalo <strong>{SITE_CONTACT.phoneDisplay}</strong> ({SITE_CONTACT.supportHours} hằng ngày).
                </p>
              </div>
            </div>

            <div className="tku-support-cta-banner__actions">
              <Link to="/courses" className="tku-support-cta-btn-secondary">
                <BookOpen size={15} />
                <span>Xem khóa học</span>
              </Link>
              <Link to="/qa" className="tku-support-cta-btn-primary">
                <span>Đến mục Hỏi đáp</span>
                <ArrowRight size={15} />
              </Link>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
};

export default SupportPage;
