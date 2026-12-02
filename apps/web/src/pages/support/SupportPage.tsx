import React, { useMemo, useState } from 'react';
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

export type SupportCategory = 'all' | 'activation' | 'learning' | 'exam' | 'account';
type SpecificCategory = Exclude<SupportCategory, 'all'>;

interface FAQItem {
  id: string;
  category: SpecificCategory;
  categoryLabel: string;
  question: string;
  answerParagraphs: string[];
  bulletPoints?: string[];
  note?: string;
  tag: string;
}

const FAQ_DATA: FAQItem[] = [
  {
    id: 'faq-1',
    category: 'activation',
    categoryLabel: 'Kích hoạt khóa học',
    question: 'Làm thế nào để kích hoạt khóa học bằng mã bản quyền (Key)?',
    answerParagraphs: [
      'Để kích hoạt khóa học bằng mã bản quyền (Key) được cung cấp bởi Ban tuyển sinh hoặc Giảng viên TKU, bạn thực hiện theo các bước chuẩn sau:',
      'Sau khi kích hoạt thành công, khóa học sẽ ngay lập tức được thêm vào danh sách "Khóa học của tôi", cho phép bạn học toàn bộ các bài giảng, làm bài tập và tải tài liệu không giới hạn.',
    ],
    bulletPoints: [
      'Bước 1: Đăng nhập vào tài khoản học sinh TKU của bạn.',
      'Bước 2: Truy cập trang chi tiết của khóa học bạn muốn đăng ký tham gia.',
      'Bước 3: Nhấn vào nút "Kích hoạt khóa học", nhập chính xác mã kích hoạt 16 ký tự được cấp.',
      'Bước 4: Nhấn "Xác nhận kích hoạt" để hoàn tất.',
    ],
    note: 'Lưu ý: Bạn cần kiểm tra kỹ ký tự viết hoa và số để tránh nhập sai mã.',
    tag: 'Mã kích hoạt Key',
  },
  {
    id: 'faq-2',
    category: 'activation',
    categoryLabel: 'Kích hoạt khóa học',
    question: 'Một mã kích hoạt có thể sử dụng cho nhiều tài khoản hoặc dùng lại được không?',
    answerParagraphs: [
      'Mỗi mã kích hoạt chỉ có giá trị sử dụng duy nhất một (01) lần và sẽ được liên kết trực tiếp với tài khoản học sinh kích hoạt đầu tiên.',
      'Toàn bộ lộ trình học tập, lịch sử nộp bài kiểm tra và điểm số tích lũy sẽ được bảo lưu trọn đời trên tài khoản đó. Nếu bạn nhập mã mà hệ thống báo "Mã đã được kích hoạt" hoặc "Mã không hợp lệ", hãy liên hệ Ban học vụ để được kiểm tra đối soát.',
    ],
    tag: 'Chính sách bản quyền',
  },
  {
    id: 'faq-3',
    category: 'learning',
    categoryLabel: 'Bài giảng & Học tập',
    question: 'Tôi có thể xem lại video bài giảng bao nhiêu lần và hệ thống có lưu tiến độ không?',
    answerParagraphs: [
      'Nền tảng học tập TKU không giới hạn số lần xem bài giảng của học sinh trong suốt thời hạn khóa học.',
      'Hệ thống tích hợp công nghệ ghi nhớ tiến độ thông minh, giúp bạn tiếp thu kiến thức khoa học và thuận tiện nhất.',
    ],
    bulletPoints: [
      'Không giới hạn lượt xem: Bạn có thể xem lại các phần lý thuyết hoặc dạng bài tập khó nhiều lần.',
      'Lưu mốc thời gian tự động: Hệ thống lưu chính xác giây xem dở để bạn tiếp tục bài học trên điện thoại hoặc máy tính.',
      'Tùy chỉnh tốc độ: Bạn có thể điều chỉnh tốc độ phát từ 0.75x đến 2.0x để phù hợp với nhịp độ tiếp thu của mình.',
      'Đánh dấu hoàn thành: Bài học sẽ tự động được đánh dấu hoàn thành khi bạn học đủ nội dung theo lộ trình.',
    ],
    tag: 'Video bài giảng',
  },
  {
    id: 'faq-4',
    category: 'learning',
    categoryLabel: 'Bài giảng & Học tập',
    question: 'Làm cách nào để tải tài liệu PDF bài tập và ghi chú khi đang xem bài giảng?',
    answerParagraphs: [
      'Trong phòng học trực tuyến của mỗi bài giảng, học sinh có thể tiếp cận tài liệu bổ trợ ngay bên cạnh video:',
    ],
    bulletPoints: [
      'Tài liệu đính kèm: Nhấp vào tab "Tài liệu & Tệp đính kèm" để tải về file PDF đề bài, tóm tắt lý thuyết chất lượng cao.',
      'Tính năng Ghi chú: Sử dụng khung ghi chú trực tiếp trong phòng học để lưu lại mẹo giải nhanh, công thức gắn liền với mốc thời gian của bài giảng.',
    ],
    tag: 'Tài liệu & Ghi chú',
  },
  {
    id: 'faq-5',
    category: 'learning',
    categoryLabel: 'Bài giảng & Học tập',
    question: 'Khi gặp câu hỏi khó hoặc chưa hiểu bản chất lý thuyết, tôi trao đổi với Giảng viên ở đâu?',
    answerParagraphs: [
      'Học sinh TKU được hỗ trợ giải đáp học thuật thông qua 2 kênh chính thức:',
    ],
    bulletPoints: [
      'Mục Hỏi đáp chuyên sâu: Nhấn vào mục "Hỏi đáp" trên thanh Menu điều hướng, chọn khóa học và bài học liên quan để đặt câu hỏi. Đội ngũ Giảng viên TKU sẽ giải đáp chi tiết.',
      'Bình luận dưới bài học: Đặt câu hỏi trực tiếp tại khung thảo luận trong phòng học để được phản hồi nhanh theo đúng ngữ cảnh bài giảng.',
    ],
    tag: 'Hỗ trợ học vụ',
  },
  {
    id: 'faq-6',
    category: 'exam',
    categoryLabel: 'Kiểm tra & Đề thi',
    question: 'Quy trình làm bài kiểm tra trắc nghiệm online và nộp bài diễn ra như thế nào?',
    answerParagraphs: [
      'Hệ thống phòng thi trực tuyến của TKU được thiết kế chuẩn mực theo đúng cấu trúc thi tốt nghiệp THPT và ĐGNL:',
    ],
    bulletPoints: [
      'Bắt đầu làm bài: Chọn bài kiểm tra trong khóa học, nhấn "Bắt đầu làm bài" để hệ thống khởi tạo đề thi và đồng hồ đếm ngược.',
      'Bảng điều hướng câu hỏi: Ma trận câu hỏi giúp bạn dễ dàng theo dõi các câu đã làm, chưa làm hoặc đánh dấu xem lại.',
      'Tự động lưu bài làm: Mỗi khi bạn chọn đáp án, hệ thống lập tức ghi nhận dữ liệu an toàn.',
      'Thu bài tự động: Khi hết giờ, bài thi sẽ tự động được nộp nếu bạn chưa nhấn nút "Nộp bài".',
    ],
    tag: 'Phòng thi online',
  },
  {
    id: 'faq-7',
    category: 'exam',
    categoryLabel: 'Kiểm tra & Đề thi',
    question: 'Sau khi nộp bài thi, tôi có thể xem lại lời giải chi tiết và đáp án đúng không?',
    answerParagraphs: [
      'Có. Ngay sau khi nhấn Nộp bài, hệ thống sẽ chuyển đến trang Kết quả thi toàn diện:',
      'Bạn có thể rà soát lại từng câu hỏi, đối chiếu đáp án đã chọn với đáp án chuẩn kèm lời giải chi tiết từ Giảng viên, đồng thời hệ thống tự động lưu các câu sai vào Kho câu sai để ôn luyện lại.',
    ],
    tag: 'Lời giải chi tiết',
  },
  {
    id: 'faq-8',
    category: 'account',
    categoryLabel: 'Tài khoản & Kỹ thuật',
    question: 'Tôi có thể đăng nhập tài khoản trên nhiều thiết bị (điện thoại, máy tính) không?',
    answerParagraphs: [
      'Tài khoản học sinh TKU có thể đăng nhập trên nhiều thiết bị như Máy tính (PC/Laptop), Điện thoại di động (iOS/Android) và Máy tính bảng.',
      'Tuy nhiên, để bảo vệ bản quyền khóa học và an toàn tài khoản cá nhân, hệ thống áp dụng cơ chế giám sát phiên đăng nhập. Nếu phát hiện chia sẻ tài khoản bất thường, tài khoản có thể bị giới hạn truy cập để bảo vệ quyền lợi người học.',
    ],
    tag: 'Thiết bị & Bảo mật',
  },
  {
    id: 'faq-9',
    category: 'account',
    categoryLabel: 'Tài khoản & Kỹ thuật',
    question: 'Làm thế nào để đổi mật khẩu hoặc khôi phục khi quên mật khẩu đăng nhập?',
    answerParagraphs: [
      'Bạn có thể chủ động quản lý thông tin bảo mật của mình bằng các cách sau:',
    ],
    bulletPoints: [
      'Đổi mật khẩu: Sau khi đăng nhập, nhấp vào tên đại diện của bạn ở góc phải thanh điều hướng > Chọn "Bảo mật" để đổi mật khẩu mới.',
      'Quên mật khẩu: Tại trang Đăng nhập, bấm vào liên kết "Quên mật khẩu?", nhập email đã đăng ký tài khoản để nhận hướng dẫn đặt lại mật khẩu.',
    ],
    note: 'Nếu không nhớ email đăng ký, bạn có thể liên hệ trực tiếp với Giảng viên hoặc Ban quản trị lớp để được hỗ trợ cấp lại thông tin.',
    tag: 'Quên mật khẩu',
  },
  {
    id: 'faq-10',
    category: 'account',
    categoryLabel: 'Tài khoản & Kỹ thuật',
    question: 'Video bài giảng bị gián đoạn, mờ hoặc không tải được thì xử lý thế nào?',
    answerParagraphs: [
      'Nếu bạn gặp sự cố khi phát video bài giảng, vui lòng thử các giải pháp kỹ thuật nhanh sau:',
    ],
    bulletPoints: [
      'Kiểm tra kết nối mạng Internet của thiết bị, đảm bảo đường truyền ổn định.',
      'Chọn độ phân giải video phù hợp: Nhấn biểu tượng cài đặt trên trình phát video và thử chọn 720p hoặc 480p nếu mạng yếu.',
      'Tải lại trang web (F5 hoặc Ctrl+F5) hoặc xóa bộ nhớ đệm (cache) của trình duyệt.',
      'Ưu tiên sử dụng trình duyệt web hiện đại như Google Chrome, Microsoft Edge hoặc Safari phiên bản mới nhất.',
    ],
    tag: 'Khắc phục sự cố mạng',
  },
];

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

const TOPIC_ICON_BY_KEY: Record<SpecificCategory, React.ComponentType<{ size?: number }>> =
  Object.fromEntries(TOPIC_HUBS.map((topic) => [topic.key, topic.Icon])) as Record<
    SpecificCategory,
    React.ComponentType<{ size?: number }>
  >;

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

export const SupportPage: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<SupportCategory>('all');
  const [openFaqIds, setOpenFaqIds] = useState<string[]>(['faq-1']);

  const filteredFaqs = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return FAQ_DATA.filter((item) => {
      if (selectedCategory !== 'all' && item.category !== selectedCategory) {
        return false;
      }
      if (query) {
        const inQuestion = item.question.toLowerCase().includes(query);
        const inTag = item.tag.toLowerCase().includes(query);
        const inCategory = item.categoryLabel.toLowerCase().includes(query);
        const inAnswer = item.answerParagraphs.some((p) =>
          p.toLowerCase().includes(query),
        );
        const inBullets = item.bulletPoints?.some((b) =>
          b.toLowerCase().includes(query),
        );
        const inNote = item.note ? item.note.toLowerCase().includes(query) : false;
        return inQuestion || inTag || inCategory || inAnswer || inBullets || inNote;
      }
      return true;
    });
  }, [selectedCategory, searchQuery]);

  const openFaqSet = useMemo(() => new Set(openFaqIds), [openFaqIds]);

  const allFilteredExpanded = useMemo(
    () =>
      filteredFaqs.length > 0 &&
      filteredFaqs.every((item) => openFaqSet.has(item.id)),
    [filteredFaqs, openFaqSet],
  );

  const handleToggleFaq = (id: string) => {
    setOpenFaqIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleToggleAllFiltered = () => {
    const filteredIds = filteredFaqs.map((item) => item.id);
    if (allFilteredExpanded) {
      const filteredSet = new Set(filteredIds);
      setOpenFaqIds((prev) => prev.filter((id) => !filteredSet.has(id)));
    } else {
      setOpenFaqIds((prev) => Array.from(new Set([...prev, ...filteredIds])));
    }
  };

  const handleSelectCategory = (cat: SupportCategory) => {
    setSelectedCategory(cat);
    const firstMatch = FAQ_DATA.find((item) => cat === 'all' || item.category === cat);
    if (firstMatch) {
      setOpenFaqIds((prev) =>
        prev.includes(firstMatch.id) ? prev : [...prev, firstMatch.id],
      );
    }
  };

  const handleCategoryCardClick = (cat: SpecificCategory) => {
    handleSelectCategory(selectedCategory === cat ? 'all' : cat);
    const el = document.getElementById('support-faq-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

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
                <div className="tku-hub-glass-card">
                  <div className="tku-hub-glass-card__icon tku-hub-glass-card__icon--blue">
                    <Clock size={20} />
                  </div>
                  <div className="tku-hub-glass-card__content">
                    <span className="tku-hub-glass-card__num">&lt; 15 phút</span>
                    <span className="tku-hub-glass-card__lbl">Phản hồi trung bình</span>
                  </div>
                </div>

                <div className="tku-hub-glass-card">
                  <div className="tku-hub-glass-card__icon tku-hub-glass-card__icon--emerald">
                    <CheckCircle2 size={20} />
                  </div>
                  <div className="tku-hub-glass-card__content">
                    <span className="tku-hub-glass-card__num">100%</span>
                    <span className="tku-hub-glass-card__lbl">Tỷ lệ giải đáp yêu cầu</span>
                  </div>
                </div>

                <div className="tku-hub-glass-card">
                  <div className="tku-hub-glass-card__icon tku-hub-glass-card__icon--amber">
                    <HelpCircle size={20} />
                  </div>
                  <div className="tku-hub-glass-card__content">
                    <span className="tku-hub-glass-card__num">{FAQ_DATA.length}</span>
                    <span className="tku-hub-glass-card__lbl">Chủ đề hướng dẫn</span>
                  </div>
                </div>

                <div className="tku-hub-glass-card">
                  <div className="tku-hub-glass-card__icon tku-hub-glass-card__icon--purple">
                    <Headphones size={20} />
                  </div>
                  <div className="tku-hub-glass-card__content">
                    <span className="tku-hub-glass-card__num">08:00 - 22:00</span>
                    <span className="tku-hub-glass-card__lbl">Hỗ trợ trực tuyến</span>
                  </div>
                </div>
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
                  onClick={() => handleCategoryCardClick(topic.key)}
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

              {filteredFaqs.length > 1 && (
                <button
                  type="button"
                  onClick={handleToggleAllFiltered}
                  className="tku-support-expand-all-btn"
                >
                  <span>{allFilteredExpanded ? 'Thu gọn tất cả' : 'Mở rộng tất cả'}</span>
                  <ChevronDown
                    size={15}
                    className={`tku-support-expand-icon ${
                      allFilteredExpanded ? 'is-rotated' : ''
                    }`}
                  />
                </button>
              )}
            </div>

            {/* Unified White Toolbar Card (đồng bộ chuẩn TKU Hub) */}
            <div className="tku-courses-hub__toolbar tku-support-toolbar-card">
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
                      aria-selected={isActive}
                      onClick={() => handleSelectCategory(tab.key)}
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
                {filteredFaqs.map((faq) => {
                  const isOpen = openFaqSet.has(faq.id);
                  const answerId = `faq-answer-${faq.id}`;

                  const FaqIcon = TOPIC_ICON_BY_KEY[faq.category];

                  return (
                    <div
                      key={faq.id}
                      className={`tku-support-faq-card ${isOpen ? 'is-open' : ''}`}
                    >
                      <button
                        type="button"
                        onClick={() => handleToggleFaq(faq.id)}
                        className="tku-support-faq-question-btn"
                        aria-expanded={isOpen}
                        aria-controls={answerId}
                      >
                        <div className="tku-support-faq-q-left">
                          <span
                            className={`tku-support-faq-q-icon is-cat-${faq.category}`}
                            aria-hidden="true"
                          >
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
                })}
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
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedCategory('all');
                  }}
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
                  Bạn có thể đặt câu hỏi trực tiếp cho Giảng viên tại mục Hỏi đáp hoặc quay lại tiếp tục lộ trình khóa học.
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
