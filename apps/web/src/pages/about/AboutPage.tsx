import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BookOpen,
  Bot,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Clock,
  Compass,
  FlaskConical,
  GraduationCap,
  Home,
  Layers,
  MessageCircleQuestion,
  Phone,
  PlayCircle,
  ShieldCheck,
  Sparkles,
  Target,
} from 'lucide-react';
import '../course/coursesPage.css';
import './aboutPage.css';
import { ABOUT_AEO_FAQS } from '../../data/supportFaq.data';
import { SITE_BRAND_NAME, SITE_CONTACT } from '../../data/seo.data';

interface HeroStat {
  tone: 'blue' | 'amber' | 'emerald' | 'purple';
  num: string;
  lbl: string;
  Icon: React.ComponentType<{ size?: number }>;
}

interface FaqCardMeta {
  Icon: React.ComponentType<{ size?: number }>;
  linkLabel: string;
  to: string;
}

const DEFAULT_FAQ_CARD_META: FaqCardMeta = {
  Icon: MessageCircleQuestion,
  linkLabel: 'Tìm hiểu thêm',
  to: '/courses',
};

const FAQ_CARD_META: Record<string, FaqCardMeta> = {
  'about-what-is-tku': {
    Icon: FlaskConical,
    linkLabel: 'Khám phá danh mục khóa học',
    to: '/courses',
  },
  'about-brand-disambiguation': {
    Icon: ShieldCheck,
    linkLabel: 'Câu hỏi thường gặp & hỗ trợ',
    to: '/support',
  },
  'about-learning-ecosystem': {
    Icon: GraduationCap,
    linkLabel: 'Xem lộ trình học lớp 10 – 12',
    to: '/roadmap',
  },
};

const HERO_STATS: HeroStat[] = [
  {
    tone: 'blue',
    num: '10 · 11 · 12',
    lbl: 'Chương trình GDPT mới & ĐGNL',
    Icon: Layers,
  },
  {
    tone: 'emerald',
    num: 'HD + PDF',
    lbl: 'Video bài giảng & tài liệu chuyên sâu',
    Icon: PlayCircle,
  },
  {
    tone: 'amber',
    num: '4 Mức độ',
    lbl: 'Đề thi trực tuyến & Flashcards',
    Icon: ClipboardCheck,
  },
  {
    tone: 'purple',
    num: 'AI 24/7',
    lbl: 'Gia sư AI đồng hành từng bài học',
    Icon: Bot,
  },
];

const CORE_VALUES = [
  {
    id: 'tu-duy',
    tag: 'Tư Duy',
    title: 'Hiểu bản chất, không học vẹt công thức',
    description:
      'Mỗi chuyên đề Hóa học được phân tích từ bản chất phản ứng và quy luật cấu tạo, giúp học sinh tự suy luận nhanh khi gặp biến thể đề thi mới.',
    Icon: FlaskConical,
    tone: 'blue',
  },
  {
    id: 'kien-thuc',
    tag: 'Kiến Thức',
    title: 'Hệ thống hóa khoa học, bám sát đề thi',
    description:
      'Nội dung bài giảng và ngân hàng câu hỏi chia rõ 4 cấp độ từ Nhận biết đến Vận dụng cao, bám sát ma trận đề thi THPT Quốc gia & Đánh giá năng lực.',
    Icon: BookOpen,
    tone: 'emerald',
  },
  {
    id: 'uoc-mo',
    tag: 'Ước Mơ',
    title: 'Cá nhân hóa lộ trình chạm mốc mục tiêu 9+',
    description:
      'Theo dõi chuỗi ngày học, mục tiêu hàng tuần, lưu kho câu làm sai và phân tích điểm yếu cá nhân để mỗi học viên đều tiến bộ rõ rệt từng ngày.',
    Icon: Target,
    tone: 'amber',
  },
] as const;

const PLATFORM_PILLARS = [
  {
    id: 'pillar-study',
    badge: 'Học tập & Ghi nhớ',
    tone: 'blue',
    title: 'Phòng học đa phương tiện hiện đại',
    description:
      'Xem bài giảng video sắc nét, đánh dấu mốc thời gian quan trọng, ghi chú nhanh ngay cạnh video, tải tài liệu PDF và ôn tập bằng Flashcards.',
    highlights: [
      'Ghi chú cá nhân gắn trực tiếp với giây đang xem',
      'Đánh dấu bài học trọng tâm để ôn lại nhanh',
      'Hiển thị công thức Hóa học & Toán học chuẩn xác',
    ],
    Icon: GraduationCap,
  },
  {
    id: 'pillar-exam',
    badge: 'Kiểm tra & Chứng chỉ',
    tone: 'emerald',
    title: 'Hệ thống kiểm tra & đánh giá thông minh',
    description:
      'Phòng thi trực tuyến có đếm ngược thời gian, tự động lưu nháp bài làm tránh rớt mạng, chấm điểm tức thì và lưu câu sai vào kho ôn tập riêng.',
    highlights: [
      'Hỗ trợ trắc nghiệm, Đúng/Sai, điền đáp án',
      'Giải thích chi tiết đáp án ngay sau khi nộp bài',
      'Cấp chứng chỉ hoàn thành khóa học kèm mã QR xác thực',
    ],
    Icon: Award,
  },
  {
    id: 'pillar-ai',
    badge: 'Gia sư AI & Hỏi đáp',
    tone: 'purple',
    title: 'Gia sư AI & Cộng đồng Hỏi đáp tận tâm',
    description:
      'Trợ lý AI hiểu ngữ cảnh từng bài học giải đáp 24/7, kết hợp khu vực Hỏi đáp giúp học sinh trao đổi trực tiếp với giảng viên và bạn học.',
    highlights: [
      'Hỏi đáp tức thì các bài tập và phương trình khó',
      'Phân tích điểm yếu theo kết quả bài thi thực tế',
      'Thông báo real-time khi giảng viên phản hồi hoặc giao bài',
    ],
    Icon: MessageCircleQuestion,
  },
] as const;

const LEARNING_FLOW = [
  {
    step: '01',
    badge: 'Bước 01',
    tone: 'blue',
    title: 'Đăng ký & Bảo mật tài khoản',
    desc: 'Tạo tài khoản bằng Email OTP hoặc đăng nhập nhanh với Google, an toàn với cơ chế xác thực thiết bị.',
    outcome: 'Thiết lập nhanh trong 1 phút',
    Icon: ShieldCheck,
  },
  {
    step: '02',
    badge: 'Bước 02',
    tone: 'emerald',
    title: 'Chọn khóa học & Lộ trình',
    desc: 'Khám phá khóa học Hóa học Lớp 10, 11, 12, ôn thi THPT hoặc kích hoạt khóa học ngay bằng mã Key.',
    outcome: 'Đúng khối lớp & mục tiêu',
    Icon: Compass,
  },
  {
    step: '03',
    badge: 'Bước 03',
    tone: 'amber',
    title: 'Học tập chủ động mỗi ngày',
    desc: 'Xem video bài giảng HD, ghi chú bài học, lật Flashcards và duy trì chuỗi Streak cùng mục tiêu tuần.',
    outcome: 'Lưu tiến độ tự động',
    Icon: PlayCircle,
  },
  {
    step: '04',
    badge: 'Bước 04',
    tone: 'purple',
    title: 'Thi thử & Nâng hạng điểm số',
    desc: 'Luyện đề chuẩn cấu trúc GDPT mới, tự động lưu câu sai để ôn lại và hỏi đáp cùng Gia sư AI 24/7.',
    outcome: 'Chinh phục điểm 8+ / 9+',
    Icon: Target,
  },
] as const;

const TARGET_AUDIENCE = [
  'Học sinh THPT lớp 10, 11, 12 muốn lấy lại nền tảng vững chắc và hiểu sâu bản chất Hóa học.',
  'Thí sinh ôn thi tốt nghiệp THPT Quốc gia và Đánh giá năng lực hướng tới mục tiêu 8+ / 9+.',
  'Học sinh yêu thích tự học chủ động, cần lộ trình rõ ràng, theo dõi tiến độ và giải đáp nhanh 24/7.',
  'Học sinh cần luyện đề chuẩn cấu trúc GDPT mới, tự động lưu câu sai để ôn tập và nhận chứng chỉ QR.',
] as const;

export const AboutPage: React.FC = () => {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="tku-app tku-courses-page-wrapper">
      <main className="tku-courses-page-main">
        {/* ================================================================
            1. ACADEMIC HERO BANNER (ĐỒNG BỘ 2 CỘT CHUẨN TKU E-LEARNING)
            ================================================================ */}
        <section className="tku-courses-hub-hero">
          <div className="tku-container">
            <nav className="tku-hero-breadcrumbs" aria-label="Đường dẫn điều hướng">
              <Link to="/" className="tku-hero-breadcrumb-link">
                <Home size={14} />
                <span>Trang chủ</span>
              </Link>
              <ChevronRight size={13} className="tku-hero-breadcrumb-sep" />
              <span className="tku-hero-breadcrumb-current">Giới thiệu</span>
            </nav>

            <div className="tku-courses-hub-hero__grid">
              <div className="tku-courses-hub-hero__main">
                <div className="tku-courses-hub-hero__tag-wrap">
                  <span className="tku-courses-hub-hero__tag">
                    <Sparkles size={14} />
                    <span>GIỚI THIỆU NỀN TẢNG TKU</span>
                  </span>
                  <span className="tku-courses-hub-hero__subtag">
                    Tư Duy • Kiến Thức • Ước Mơ
                  </span>
                </div>

                <h1 className="tku-courses-hub-hero__title">
                  Nền tảng Học Hóa học Trực tuyến Hiện đại cùng NDK
                </h1>

                <p className="tku-courses-hub-hero__desc">
                  TKU Chemistry Center được xây dựng với mục tiêu biến môn Hóa học trở nên trực quan, logic và dễ tiếp cận hơn cho học sinh THPT. Kết hợp bài giảng chuyên sâu, hệ thống luyện đề thông minh và Gia sư AI 24/7 trong một không gian học tập duy nhất.
                </p>
              </div>

              <div className="tku-courses-hub-stats-grid">
                {HERO_STATS.map((stat) => (
                  <div key={stat.lbl} className="tku-hub-glass-card">
                    <div className={`tku-hub-glass-card__icon tku-hub-glass-card__icon--${stat.tone}`}>
                      <stat.Icon size={20} />
                    </div>
                    <div className="tku-hub-glass-card__content">
                      <span className="tku-hub-glass-card__num">{stat.num}</span>
                      <span className="tku-hub-glass-card__lbl">{stat.lbl}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <div className="tku-container tku-courses-hub-container">
          {/* ==============================================================
              2. CÂU CHUYỆN & GIÁ TRỊ CỐT LÕI
              ============================================================== */}
          <section className="tku-about-story" aria-labelledby="about-story-heading">
            <div className="tku-about-story__visual">
              <div className="tku-about-story__image-frame">
                <img
                  src="/assets/hero-ndk.jpg"
                  alt="Thầy NDK - Nền tảng học tập Hóa học TKU Chemistry Center"
                  className="tku-about-story__image"
                  loading="lazy"
                  decoding="async"
                />
              </div>

              <div className="tku-about-story__profile-card">
                <div className="tku-about-story__profile-head">
                  <div>
                    <strong className="tku-about-story__teacher-name">Thầy NDK</strong>
                    <span className="tku-about-story__teacher-role">
                      Giảng viên Hóa học THPT & ĐGNL
                    </span>
                  </div>
                  <span className="tku-about-story__brand-badge">TKU Center</span>
                </div>

                <div className="tku-about-story__highlights">
                  <span className="tku-about-story__highlight-chip">
                    <Layers size={14} aria-hidden="true" />
                    <span>GDPT mới 10 · 11 · 12</span>
                  </span>
                  <span className="tku-about-story__highlight-chip">
                    <Award size={14} aria-hidden="true" />
                    <span>Video HD · Đề thi · AI 24/7</span>
                  </span>
                </div>

                <div className="tku-about-story__caption">
                  <ShieldCheck size={17} aria-hidden="true" />
                  <span>Đồng hành cùng học sinh Việt Nam chinh phục môn Hóa học GDPT mới</span>
                </div>
              </div>
            </div>

            <div className="tku-about-story__content">
              <span className="tku-about-eyebrow">
                <Compass size={14} />
                <span>Sứ mệnh & Triết lý đào tạo</span>
              </span>
              <h2 id="about-story-heading" className="tku-about-heading">
                Biến những phản ứng Hóa học phức tạp thành tư duy mạch lạc
              </h2>
              <p className="tku-about-lead">
                Nhiều học sinh ngại môn Hóa vì phải ghi nhớ quá nhiều phương trình rời rạc. Tại <strong>TKU Chemistry Center</strong>, mọi chuyên đề được sắp xếp theo mạch tư duy từ gốc đến ngọn, giúp bạn hiểu rõ <em>tại sao phản ứng xảy ra</em> và <em>áp dụng vào bài tập trong phòng thi như thế nào</em>.
              </p>

              <div className="tku-about-values-list">
                {CORE_VALUES.map((item) => (
                  <article key={item.id} className="tku-about-value-item">
                    <div className={`tku-about-value-item__icon tku-about-value-item__icon--${item.tone}`}>
                      <item.Icon size={20} />
                    </div>
                    <div className="tku-about-value-item__body">
                      <div className="tku-about-value-item__header">
                        <h3>{item.title}</h3>
                        <span className={`tku-about-value-item__tag tku-about-value-item__tag--${item.tone}`}>
                          {item.tag}
                        </span>
                      </div>
                      <p>{item.description}</p>
                    </div>
                  </article>
                ))}
              </div>

              <div className="tku-about-story__actions">
                <Link to="/courses" className="tku-btn tku-btn--primary">
                  <span>Khám phá khóa học</span>
                  <ArrowRight size={17} />
                </Link>
                <Link to="/roadmap" className="tku-btn tku-btn--outline">
                  <Compass size={16} />
                  <span>Xem lộ trình học tập</span>
                </Link>
              </div>
            </div>
          </section>

          {/* ==============================================================
              3. HỆ SINH THÁI HỌC TẬP 3 TRỤ CỘT
              ============================================================== */}
          <section className="tku-about-section" aria-labelledby="about-pillars-heading">
            <div className="tku-about-section-head">
              <span className="tku-about-eyebrow">
                <Sparkles size={14} />
                <span>Hệ sinh thái học tập TKU</span>
              </span>
              <h2 id="about-pillars-heading" className="tku-about-heading">
                Mọi công cụ bạn cần cho một hành trình học hiệu quả
              </h2>
              <p className="tku-about-subtext">
                Từ lúc xem bài giảng đầu tiên cho đến khi hoàn thành bài kiểm tra và nhận chứng chỉ, mọi trải nghiệm được kết nối liền mạch trên cả máy tính và điện thoại.
              </p>
            </div>

            <div className="tku-about-pillars-grid">
              {PLATFORM_PILLARS.map((pillar) => (
                <article key={pillar.id} className="tku-about-pillar-card">
                  <div className="tku-about-pillar-card__head">
                    <div
                      className={`tku-about-pillar-card__icon tku-about-pillar-card__icon--${pillar.tone}`}
                      aria-hidden="true"
                    >
                      <pillar.Icon size={20} />
                    </div>
                    <span className={`tku-about-pillar-card__badge tku-about-pillar-card__badge--${pillar.tone}`}>
                      {pillar.badge}
                    </span>
                  </div>
                  <h3 className="tku-about-pillar-card__title">{pillar.title}</h3>
                  <p className="tku-about-pillar-card__desc">{pillar.description}</p>
                  <ul className="tku-about-pillar-card__list">
                    {pillar.highlights.map((point) => (
                      <li key={point}>
                        <CheckCircle2 size={15} />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          </section>

          {/* ==============================================================
              4. QUY TRÌNH 4 BƯỚC HỌC TẬP HIỆU QUẢ
              ============================================================== */}
          <section className="tku-about-section" aria-labelledby="about-flow-heading">
            <div className="tku-about-section-head">
              <span className="tku-about-eyebrow">
                <Layers size={14} />
                <span>Quy trình 4 bước đơn giản</span>
              </span>
              <h2 id="about-flow-heading" className="tku-about-heading">
                Bắt đầu học tập trên TKU chỉ trong vài phút
              </h2>
              <p className="tku-about-subtext">
                Chỉ với 4 bước đơn giản, học sinh dễ dàng bắt nhịp lộ trình và học Hóa học hiệu quả mỗi ngày.
              </p>
            </div>

            <div className="tku-about-steps-grid">
              {LEARNING_FLOW.map((item, idx) => {
                const StepIcon = item.Icon;
                const hasNext = idx < LEARNING_FLOW.length - 1;
                return (
                  <article key={item.step} className="tku-about-step-card">
                    <div className="tku-about-step-card__head">
                      <span className={`tku-about-step-card__badge tku-about-step-card__badge--${item.tone}`}>
                        {item.badge}
                      </span>
                      <div
                        className={`tku-about-step-card__icon tku-about-step-card__icon--${item.tone}`}
                        aria-hidden="true"
                      >
                        <StepIcon size={18} />
                      </div>
                    </div>

                    <h3 className="tku-about-step-card__title">{item.title}</h3>
                    <p className="tku-about-step-card__desc">{item.desc}</p>

                    <div className="tku-about-step-card__meta">
                      <CheckCircle2 size={14} aria-hidden="true" />
                      <span>{item.outcome}</span>
                    </div>

                    {hasNext && (
                      <span className="tku-about-step-card__connector" aria-hidden="true">
                        <ChevronRight size={14} />
                      </span>
                    )}
                  </article>
                );
              })}
            </div>
          </section>

          {/* ==============================================================
              4.5. GIẢI ĐÁP NHANH ĐỊNH NGHĨA THỰC THỂ (AEO / AI SEARCH)
              ============================================================== */}
          <section className="tku-about-section" aria-labelledby="about-aeo-heading">
            <div className="tku-about-section-head">
              <span className="tku-about-eyebrow">
                <MessageCircleQuestion size={14} />
                <span>Giải đáp nhanh</span>
              </span>
              <h2 id="about-aeo-heading" className="tku-about-heading">
                Hiểu rõ về TKU Chemistry Center
              </h2>
              <p className="tku-about-subtext">
                Những thông tin quan trọng giúp học sinh và phụ huynh nắm rõ mô hình học Hóa học trực tuyến cùng Thầy NDK.
              </p>
            </div>

            <div className="tku-about-pillars-grid tku-about-faq-grid">
              {ABOUT_AEO_FAQS.map((faq) => {
                const meta = FAQ_CARD_META[faq.id] ?? DEFAULT_FAQ_CARD_META;
                const CardIcon = meta.Icon;
                return (
                  <article key={faq.id} className="tku-about-pillar-card tku-about-faq-card">
                    <div className="tku-about-faq-card__head">
                      <div className="tku-about-faq-card__icon" aria-hidden="true">
                        <CardIcon size={19} />
                      </div>
                      <span className="tku-about-value-item__tag">{faq.eyebrow}</span>
                    </div>

                    <h3 className="tku-about-pillar-card__title tku-about-faq-card__title">
                      {faq.question}
                    </h3>
                    <p className="tku-about-pillar-card__desc tku-about-faq-card__desc">
                      {faq.answer}
                    </p>

                    <Link to={meta.to} className="tku-about-faq-card__link">
                      <span>{meta.linkLabel}</span>
                      <ArrowRight size={15} />
                    </Link>
                  </article>
                );
              })}
            </div>
          </section>

          {/* ==============================================================
              5. ĐỐI TƯỢNG PHÙ HỢP & LỜI MỜI BẮT ĐẦU
              ============================================================== */}
          <section className="tku-about-cta-banner" aria-labelledby="about-cta-heading">
            <div className="tku-about-cta-banner__audience">
              <span className="tku-about-cta-banner__pill">
                <Sparkles size={13} />
                <span>Dành cho học sinh TKU</span>
              </span>
              <h2 id="about-cta-heading">TKU Chemistry Center phù hợp với bạn nếu:</h2>
              <ul className="tku-about-cta-banner__list">
                {TARGET_AUDIENCE.map((line) => (
                  <li key={line}>
                    <CheckCircle2 size={16} />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="tku-about-cta-banner__action-box">
              <div className="tku-about-cta-banner__action-head">
                <span className="tku-about-cta-banner__action-icon" aria-hidden="true">
                  <GraduationCap size={19} />
                </span>
                <div>
                  <span className="tku-about-cta-banner__action-eyebrow">Bắt đầu học ngay</span>
                  <h3>Sẵn sàng bứt phá môn Hóa học?</h3>
                </div>
              </div>

              <p className="tku-about-cta-banner__action-desc">
                Khám phá ngay kho khóa học lớp 10 – 12, học thử bài giảng mở đầu miễn phí và nhận lộ trình ôn luyện bài bản cùng {SITE_BRAND_NAME}.
              </p>

              <div className="tku-about-cta-banner__contact">
                <a href={SITE_CONTACT.phoneHref} className="tku-about-cta-banner__phone">
                  <Phone size={14} />
                  <span>
                    Hotline / Zalo: <strong>{SITE_CONTACT.phoneDisplay}</strong>
                  </span>
                </a>
                <span className="tku-about-cta-banner__hours">
                  <Clock size={14} />
                  <span>
                    {SITE_CONTACT.supportHours} • {SITE_CONTACT.city}
                  </span>
                </span>
              </div>

              <div className="tku-about-cta-banner__buttons">
                <Link to="/courses" className="tku-about-cta-btn-primary">
                  <BookOpen size={16} />
                  <span>Khám phá khóa học</span>
                  <ArrowRight size={15} />
                </Link>
                <Link to="/support" className="tku-about-cta-btn-secondary">
                  <MessageCircleQuestion size={15} />
                  <span>Trung tâm hỗ trợ</span>
                </Link>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
};

export default AboutPage;
