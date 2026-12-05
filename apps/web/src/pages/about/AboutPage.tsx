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
  Compass,
  FlaskConical,
  GraduationCap,
  Home,
  Layers,
  MessageCircleQuestion,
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
    title: 'Phòng học đa phương tiện hiện đại',
    description:
      'Xem bài giảng video sắc nét, đánh dấu mốc thời gian quan trọng, ghi chú nhanh ngay cạnh video, tải tài liệu PDF và ôn tập bằng thẻ ghi nhớ Flashcards.',
    highlights: [
      'Ghi chú cá nhân gắn trực tiếp với giây đang xem',
      'Đánh dấu bài học trọng tâm để ôn lại nhanh',
      'Hiển thị công thức Hóa học & Toán học chuẩn xác',
    ],
    Icon: GraduationCap,
  },
  {
    id: 'pillar-exam',
    title: 'Hệ thống kiểm tra & đánh giá thông minh',
    description:
      'Phòng thi trực tuyến có đếm ngược thời gian, tự động lưu nháp bài làm tránh rớt mạng, chấm điểm tức thì và lưu toàn bộ câu sai vào kho ôn tập riêng.',
    highlights: [
      'Hỗ trợ trắc nghiệm, Đúng/Sai, điền đáp án',
      'Giải thích chi tiết đáp án ngay sau khi nộp bài',
      'Cấp chứng chỉ hoàn thành khóa học kèm mã QR xác thực',
    ],
    Icon: Award,
  },
  {
    id: 'pillar-ai',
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
    title: 'Đăng ký & Bảo mật tài khoản',
    desc: 'Tạo tài khoản bằng Email OTP hoặc đăng nhập nhanh với Google, an toàn với cơ chế xác thực thiết bị.',
  },
  {
    step: '02',
    title: 'Chọn khóa học & Lộ trình',
    desc: 'Khám phá khóa học Hóa học Lớp 10, 11, 12, luyện thi THPT hoặc kích hoạt nhanh bằng mã Key.',
  },
  {
    step: '03',
    title: 'Học tập chủ động mỗi ngày',
    desc: 'Học video, làm ghi chú, lật Flashcards và duy trì chuỗi ngày học (Streak) cùng mục tiêu tuần.',
  },
  {
    step: '04',
    title: 'Thi thử & Nâng hạng điểm số',
    desc: 'Luyện đề chuẩn cấu trúc, xem phân tích điểm yếu và nhận hỗ trợ từ Gia sư AI 24/7.',
  },
] as const;

const TARGET_AUDIENCE = [
  'Học sinh THPT lớp 10, 11, 12 muốn lấy lại nền tảng vững chắc môn Hóa học.',
  'Thí sinh ôn thi tốt nghiệp THPT Quốc gia và Đánh giá năng lực hướng tới điểm 8+ / 9+.',
  'Học sinh yêu thích tự học chủ động, cần công cụ theo dõi tiến độ và giải đáp nhanh 24/7.',
  'Giảng viên cần không gian quản lý giáo trình, ngân hàng câu hỏi và theo dõi tiến độ từng học viên.',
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
              <div className="tku-about-story__caption">
                <ShieldCheck size={18} />
                <span>Đồng hành cùng học sinh Việt Nam chinh phục môn Hóa học GDPT mới</span>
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
                  <div key={item.id} className="tku-about-value-item">
                    <div className={`tku-about-value-item__icon tku-about-value-item__icon--${item.tone}`}>
                      <item.Icon size={20} />
                    </div>
                    <div>
                      <div className="tku-about-value-item__header">
                        <span className="tku-about-value-item__tag">{item.tag}</span>
                        <h3>{item.title}</h3>
                      </div>
                      <p>{item.description}</p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="tku-about-story__actions">
                <Link to="/courses" className="tku-btn tku-btn--primary">
                  <span>Khám phá khóa học</span>
                  <ArrowRight size={17} />
                </Link>
                <Link to="/roadmap" className="tku-btn tku-btn--outline">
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
                  <div className="tku-about-pillar-card__icon">
                    <pillar.Icon size={22} />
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
            </div>

            <div className="tku-about-steps-grid">
              {LEARNING_FLOW.map((item) => (
                <div key={item.step} className="tku-about-step-card">
                  <span className="tku-about-step-card__num">{item.step}</span>
                  <h3 className="tku-about-step-card__title">{item.title}</h3>
                  <p className="tku-about-step-card__desc">{item.desc}</p>
                </div>
              ))}
            </div>
          </section>

          {/* ==============================================================
              4.5. GIẢI ĐÁP NHANH ĐỊNH NGHĨA THỰC THỂ (AEO / AI SEARCH)
              ============================================================== */}
          <section className="tku-about-section" aria-labelledby="about-aeo-heading">
            <div className="tku-about-section-head">
              <span className="tku-about-eyebrow">
                <MessageCircleQuestion size={14} />
                <span>TKU Chemistry Center là gì?</span>
              </span>
              <h2 id="about-aeo-heading" className="tku-about-heading">
                Thông tin định danh & Câu hỏi thường gặp về nền tảng
              </h2>
              <p className="tku-about-subtext">
                Giải đáp nhanh về mô hình đào tạo Hóa học trực tuyến cùng Thầy NDK dành cho học sinh THPT Việt Nam.
              </p>
            </div>

            <div className="tku-about-pillars-grid">
              {ABOUT_AEO_FAQS.map((faq) => (
                <article key={faq.id} className="tku-about-pillar-card">
                  <span className="tku-about-value-item__tag">{faq.eyebrow}</span>
                  <h3 className="tku-about-pillar-card__title">{faq.question}</h3>
                  <p className="tku-about-pillar-card__desc">{faq.answer}</p>
                </article>
              ))}
            </div>
          </section>

          {/* ==============================================================
              5. ĐỐI TƯỢNG PHÙ HỢP & LỜI MỜI BẮT ĐẦU
              ============================================================== */}
          <section className="tku-about-cta-banner" aria-labelledby="about-cta-heading">
            <div className="tku-about-cta-banner__audience">
              <span className="tku-about-cta-banner__pill">Dành cho ai?</span>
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
              <h3>Sẵn sàng bứt phá môn Hóa học?</h3>
              <p>
                Khám phá ngay kho khóa học, xem thử bài giảng mở đầu miễn phí hoặc liên hệ tư vấn trực tiếp từ {SITE_BRAND_NAME} tại {SITE_CONTACT.city} qua Hotline/Zalo <strong>{SITE_CONTACT.phoneDisplay}</strong> ({SITE_CONTACT.supportHours}).
              </p>
              <div className="tku-about-cta-banner__buttons">
                <Link to="/support" className="tku-about-cta-btn-secondary">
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
