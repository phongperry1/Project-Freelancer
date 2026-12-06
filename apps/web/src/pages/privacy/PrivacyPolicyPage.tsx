import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  BookOpenCheck,
  CheckCircle2,
  ChevronRight,
  Clock,
  Database,
  EyeOff,
  FileLock2,
  Home,
  KeyRound,
  Lock,
  MailCheck,
  MessageCircleQuestion,
  Phone,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserCheck,
  UserCog,
} from 'lucide-react';
import { useAuth } from '../../context/useAuth';
import { SITE_BRAND_NAME, SITE_CONTACT } from '../../data/seo.data';
import '../course/coursesPage.css';
import './privacyPage.css';

interface HeroStat {
  tone: 'blue' | 'amber' | 'emerald' | 'purple';
  num: string;
  lbl: string;
  Icon: React.ComponentType<{ size?: number }>;
}

const HERO_STATS: HeroStat[] = [
  {
    tone: 'blue',
    num: 'HTTPS / TLS',
    lbl: 'Mã hóa đường truyền & phiên đăng nhập',
    Icon: Lock,
  },
  {
    tone: 'emerald',
    num: 'OTP 2 lớp',
    lbl: 'Xác thực thiết bị mới bảo vệ tài khoản',
    Icon: KeyRound,
  },
  {
    tone: 'amber',
    num: 'Không quảng cáo',
    lbl: 'Không bán dữ liệu học viên cho bên thứ 3',
    Icon: EyeOff,
  },
  {
    tone: 'purple',
    num: 'Toàn quyền',
    lbl: 'Chủ động cập nhật hồ sơ & bảo mật',
    Icon: UserCheck,
  },
];

const QUICK_HIGHLIGHTS = [
  {
    id: 'hl-study',
    tone: 'blue',
    title: 'Dữ liệu chỉ phục vụ việc học',
    desc: 'Lưu tiến độ video, ghi chú, flashcards và kết quả bài kiểm tra để cá nhân hóa lộ trình.',
    Icon: BookOpenCheck,
  },
  {
    id: 'hl-security',
    tone: 'emerald',
    title: 'Bảo vệ tài khoản trước đăng nhập lạ',
    desc: 'Phát hiện thiết bị mới qua mã OTP email và duy trì phiên đăng nhập an toàn cho từng học viên.',
    Icon: ShieldCheck,
  },
  {
    id: 'hl-transparent',
    tone: 'amber',
    title: 'Email & thông báo minh bạch',
    desc: 'Chỉ gửi mã xác thực, cập nhật bài giảng và phản hồi học tập — không gửi thư rác thương mại.',
    Icon: MailCheck,
  },
] as const;

interface PolicySection {
  id: string;
  step: string;
  title: string;
  summary: string;
  Icon: React.ComponentType<{ size?: number }>;
  points: string[];
}

const POLICY_SECTIONS: PolicySection[] = [
  {
    id: 'thu-thap-thong-tin',
    step: 'Điều 01',
    title: 'Thông tin chúng tôi thu thập',
    summary:
      'TKU E-Learning chỉ thu thập những thông tin cần thiết để tạo tài khoản học tập, đồng bộ tiến độ và hỗ trợ giải đáp kịp thời cho học viên và giảng viên.',
    Icon: Database,
    points: [
      'Thông tin tài khoản cơ bản: Họ tên hiển thị, địa chỉ email, vai trò học tập (Học viên / Giảng viên) và ảnh đại diện (nếu bạn tự tải lên hoặc dùng Google).',
      'Dữ liệu hoạt động học tập: Danh sách khóa học đã kích hoạt, tiến độ hoàn thành bài giảng, ghi chú cá nhân theo mốc thời gian, thẻ Flashcards, bài nộp và điểm kiểm tra.',
      'Thông tin tương tác & bảo mật phiên: Câu hỏi trao đổi tại mục Hỏi đáp, câu hỏi gửi cho Gia sư AI và thông tin thiết bị/trình duyệt cơ bản nhằm phát hiện đăng nhập bất thường.',
    ],
  },
  {
    id: 'muc-dich-su-dung',
    step: 'Điều 02',
    title: 'Mục đích sử dụng dữ liệu học tập',
    summary:
      'Mọi thông tin được xử lý tập trung cho trải nghiệm học tập Hóa học liền mạch, chính xác và cá nhân hóa theo năng lực từng học viên.',
    Icon: Sparkles,
    points: [
      'Đồng bộ tiến độ bài học, chuỗi ngày học tập (Streak), mục tiêu tuần và kho câu làm sai trên mọi thiết bị của bạn.',
      'Chấm điểm bài kiểm tra tự động, lưu nháp bài làm tránh mất dữ liệu khi mất mạng và gợi ý nội dung cần ôn lại.',
      'Gửi thông báo học tập quan trọng như phản hồi từ giảng viên, bài tập được giao mới hoặc cấp chứng chỉ hoàn thành khóa học.',
    ],
  },
  {
    id: 'xac-thuc-va-google',
    step: 'Điều 03',
    title: 'Đăng nhập Google & Xác thực thiết bị mới',
    summary:
      'Nền tảng áp dụng các lớp xác thực hiện đại để bảo vệ tài khoản khóa học của bạn khỏi việc chia sẻ trái phép hoặc truy cập không mong muốn.',
    Icon: KeyRound,
    points: [
      'Khi đăng nhập bằng Google, hệ thống chỉ tiếp nhận thông tin định danh cơ bản (email, họ tên, ảnh đại diện) và không truy cập Gmail, Drive hay dữ liệu riêng tư khác của bạn.',
      'Khi phát hiện trình duyệt hoặc thiết bị mới, hệ thống gửi mã OTP 6 số có hiệu lực 5 phút về email đã đăng ký để xác minh chính chủ.',
      'Mỗi tài khoản duy trì cơ chế kiểm soát phiên đăng nhập đồng thời để bảo vệ quyền lợi học tập cá nhân và tính toàn vẹn của bài kiểm tra trực tuyến.',
    ],
  },
  {
    id: 'ban-quyen-hoc-lieu',
    step: 'Điều 04',
    title: 'Bảo mật học liệu & Bản quyền khóa học',
    summary:
      'Các video bài giảng, tài liệu PDF, ngân hàng đề thi và mã kích hoạt khóa học (Activation Key) trên TKU Chemistry Center là tài sản trí tuệ phục vụ mục đích tự học cá nhân.',
    Icon: FileLock2,
    points: [
      'Học viên được phép tải tài liệu học tập đi kèm bài giảng để ôn luyện cá nhân nhưng không được phát tán, sao chép hoặc sử dụng vào mục đích thương mại.',
      'Mã kích hoạt khóa học gắn liền với tài khoản đã kích hoạt; học viên có trách nhiệm giữ bí mật thông tin đăng nhập và không chia sẻ tài khoản cho nhiều người dùng chung.',
    ],
  },
  {
    id: 'luu-tru-bao-mat',
    step: 'Điều 05',
    title: 'Lưu trữ, Cookie phiên & An toàn kỹ thuật',
    summary:
      'Chúng tôi áp dụng các chuẩn bảo mật web phổ biến để giữ an toàn cho tài khoản, bài làm và dữ liệu trao đổi trên hệ thống.',
    Icon: Lock,
    points: [
      'Mật khẩu tài khoản được băm (hash) một chiều trước khi lưu trữ; đội ngũ quản trị không thể xem được mật khẩu gốc của người dùng.',
      'Toàn bộ trao đổi giữa trình duyệt và máy chủ được truyền qua giao thức mã hóa HTTPS/TLS nhằm ngăn chặn nghe lén dữ liệu.',
      'Trình duyệt chỉ lưu dữ liệu phiên đăng nhập cần thiết để duy trì trạng thái học tập liên tục và nhớ giao diện bài học gần nhất.',
    ],
  },
  {
    id: 'chia-se-du-lieu',
    step: 'Điều 06',
    title: 'Cam kết không chia sẻ cho bên thứ ba',
    summary:
      'TKU E-Learning tôn trọng tuyệt đối không gian học tập riêng tư của học sinh và phụ huynh.',
    Icon: ShieldAlert,
    points: [
      'Chúng tôi không bán, cho thuê hay trao đổi email và thông tin cá nhân của học viên cho đơn vị quảng cáo hoặc tiếp thị bên thứ ba.',
      'Trong môi trường lớp học, giảng viên phụ trách chỉ xem được tiến độ và kết quả bài làm của học viên thuộc khóa học mình giảng dạy để hỗ trợ chuyên môn.',
      'Chỉ tiết lộ thông tin khi có yêu cầu hợp pháp bằng văn bản từ cơ quan nhà nước có thẩm quyền theo quy định pháp luật hiện hành.',
    ],
  },
  {
    id: 'quyen-cua-hoc-vien',
    step: 'Điều 07',
    title: 'Quyền của học viên & Hỗ trợ bảo mật',
    summary:
      'Bạn luôn có quyền chủ động kiểm tra, cập nhật hoặc yêu cầu hỗ trợ liên quan đến dữ liệu cá nhân và bảo mật tài khoản của mình.',
    Icon: UserCog,
    points: [
      'Chủ động cập nhật thông tin cá nhân và ảnh đại diện tại trang Hồ sơ cá nhân bất kỳ lúc nào.',
      'Thay đổi mật khẩu và kiểm tra bảo mật tài khoản nhanh chóng tại mục Bảo mật tài khoản.',
      'Nếu phát hiện hoạt động đăng nhập lạ hoặc nghi ngờ lộ thông tin, vui lòng đổi mật khẩu ngay và liên hệ qua Trung tâm Hỗ trợ để được xử lý kịp thời.',
    ],
  },
];

export const PrivacyPolicyPage: React.FC = () => {
  const { isAuthenticated, user } = useAuth();
  const [activeSectionId, setActiveSectionId] = useState<string>(POLICY_SECTIONS[0].id);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        const visibleEntry = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (visibleEntry?.target?.id) {
          setActiveSectionId(visibleEntry.target.id);
        }
      },
      { rootMargin: '-18% 0px -65% 0px', threshold: 0 },
    );

    POLICY_SECTIONS.forEach((sec) => {
      const el = document.getElementById(sec.id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, []);

  const handleScrollToSection = (sectionId: string) => {
    setActiveSectionId(sectionId);
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const securityLink =
    isAuthenticated && user?.role === 'STUDENT' ? '/profile/security' : '/support';
  const securityLinkLabel =
    isAuthenticated && user?.role === 'STUDENT'
      ? 'Mở cài đặt bảo mật tài khoản'
      : 'Xem hướng dẫn hỗ trợ bảo mật';

  return (
    <div className="tku-app tku-courses-page-wrapper">
      <main className="tku-courses-page-main">
        {/* ================================================================
            1. ACADEMIC HERO BANNER (ĐỒNG BỘ VỚI ABOUT / COURSES / SUPPORT)
            ================================================================ */}
        <section className="tku-courses-hub-hero">
          <div className="tku-container">
            <nav className="tku-hero-breadcrumbs" aria-label="Đường dẫn điều hướng">
              <Link to="/" className="tku-hero-breadcrumb-link">
                <Home size={14} />
                <span>Trang chủ</span>
              </Link>
              <ChevronRight size={13} className="tku-hero-breadcrumb-sep" />
              <span className="tku-hero-breadcrumb-current">Chính sách bảo mật</span>
            </nav>

            <div className="tku-courses-hub-hero__grid">
              <div className="tku-courses-hub-hero__main">
                <div className="tku-courses-hub-hero__tag-wrap">
                  <span className="tku-courses-hub-hero__tag">
                    <ShieldCheck size={14} />
                    <span>CHÍNH SÁCH BẢO MẬT & QUYỀN RIÊNG TƯ</span>
                  </span>
                  <span className="tku-courses-hub-hero__subtag">
                    Minh bạch • An toàn • Tin cậy
                  </span>
                </div>

                <h1 className="tku-courses-hub-hero__title">
                  Chính sách Bảo mật Thông tin Học viên TKU
                </h1>

                <p className="tku-courses-hub-hero__desc">
                  Chúng tôi cam kết bảo vệ dữ liệu cá nhân, lịch sử học tập và quyền riêng tư của mỗi học viên và giảng viên khi học tập trực tuyến trên nền tảng TKU Chemistry Center.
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
              2. TÓM TẮT NHANH 3 NGUYÊN TẮC BẢO MẬT
              ============================================================== */}
          <section
            className="tku-privacy-highlights"
            aria-label="Tóm tắt nguyên tắc bảo mật"
          >
            {QUICK_HIGHLIGHTS.map((item) => (
              <div key={item.id} className="tku-privacy-highlight-card">
                <div
                  className={`tku-privacy-highlight-icon tku-privacy-highlight-icon--${item.tone}`}
                >
                  <item.Icon size={20} />
                </div>
                <div>
                  <h2 className="tku-privacy-highlight-title">{item.title}</h2>
                  <p className="tku-privacy-highlight-desc">{item.desc}</p>
                </div>
              </div>
            ))}
          </section>

          {/* ==============================================================
              3. MỤC LỤC BÁM DÍNH + NỘI DUNG CHI TIẾT 7 ĐIỀU KHOẢN
              ============================================================== */}
          <section className="tku-privacy-layout" aria-label="Nội dung chính sách bảo mật">
            <aside className="tku-privacy-sidebar">
              <div className="tku-privacy-toc-card">
                <div className="tku-privacy-toc-header">
                  <h2 className="tku-privacy-toc-title">Mục lục chính sách</h2>
                  <span className="tku-privacy-toc-badge">7 mục</span>
                </div>

                <nav className="tku-privacy-toc-list" aria-label="Điều hướng mục lục bảo mật">
                  {POLICY_SECTIONS.map((sec, idx) => (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => handleScrollToSection(sec.id)}
                      className={`tku-privacy-toc-link ${activeSectionId === sec.id ? 'is-active' : ''}`}
                    >
                      <span className="tku-privacy-toc-num">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span>{sec.title}</span>
                    </button>
                  ))}
                </nav>
              </div>

              <div className="tku-privacy-side-note">
                <h3 className="tku-privacy-side-note__title">
                  <ShieldCheck size={16} />
                  <span>Kiểm tra an toàn tài khoản</span>
                </h3>
                <p className="tku-privacy-side-note__desc">
                  Bạn có thể đổi mật khẩu hoặc xem hướng dẫn bảo vệ tài khoản trước đăng nhập lạ bất kỳ lúc nào.
                </p>
                <Link to={securityLink} className="tku-privacy-side-note__link">
                  <span>{securityLinkLabel}</span>
                  <ArrowRight size={14} />
                </Link>
              </div>
            </aside>

            <div className="tku-privacy-content">
              <div className="tku-privacy-meta-bar">
                <span>
                  Áp dụng cho: <strong>Học viên, Phụ huynh & Giảng viên TKU E-Learning</strong>
                </span>
                <span>
                  Cập nhật gần nhất: <strong>2026</strong>
                </span>
              </div>

              {POLICY_SECTIONS.map((sec) => (
                <article
                  key={sec.id}
                  id={sec.id}
                  className="tku-privacy-section-card"
                >
                  <div className="tku-privacy-section-head">
                    <div className="tku-privacy-section-icon" aria-hidden="true">
                      <sec.Icon size={21} />
                    </div>
                    <div>
                      <span className="tku-privacy-section-step">{sec.step}</span>
                      <h2 className="tku-privacy-section-title">{sec.title}</h2>
                    </div>
                  </div>

                  <p className="tku-privacy-section-summary">{sec.summary}</p>

                  <ul className="tku-privacy-points">
                    {sec.points.map((point) => (
                      <li key={point} className="tku-privacy-point">
                        <CheckCircle2 size={17} />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          </section>

          {/* ==============================================================
              4. CTA BANNER ĐỒNG BỘ CUỐI TRANG
              ============================================================== */}
          <section className="tku-privacy-cta" aria-label="Hỗ trợ và bắt đầu học tập">
            <div className="tku-privacy-cta__content">
              <span className="tku-privacy-cta__tag">
                <ShieldCheck size={14} />
                <span>An tâm học tập cùng TKU</span>
              </span>
              <h2 className="tku-privacy-cta__title">
                Có câu hỏi về quyền riêng tư hoặc bảo mật tài khoản?
              </h2>
              <p className="tku-privacy-cta__desc">
                Đội ngũ {SITE_BRAND_NAME} luôn sẵn sàng hỗ trợ giải đáp mọi thắc mắc về tài khoản, xác thực OTP, kích hoạt khóa học và bảo vệ dữ liệu học tập của bạn.
              </p>
              <ul className="tku-privacy-cta__list">
                <li>
                  <CheckCircle2 size={16} aria-hidden="true" />
                  <span>Mã hóa kết nối HTTPS / TLS và bảo vệ thiết bị mới qua mã OTP email.</span>
                </li>
                <li>
                  <CheckCircle2 size={16} aria-hidden="true" />
                  <span>Không quảng cáo, không bán hay chia sẻ dữ liệu học viên cho bên thứ ba.</span>
                </li>
                <li>
                  <CheckCircle2 size={16} aria-hidden="true" />
                  <span>Học viên toàn quyền kiểm tra hồ sơ, đổi mật khẩu và quản lý bảo mật.</span>
                </li>
              </ul>
            </div>

            <div className="tku-privacy-cta__action-box">
              <div className="tku-privacy-cta__action-head">
                <span className="tku-privacy-cta__action-icon" aria-hidden="true">
                  <Lock size={19} />
                </span>
                <div>
                  <span className="tku-privacy-cta__action-eyebrow">Hỗ trợ tài khoản & Học vụ</span>
                  <h3>Cần hỗ trợ nhanh về bảo mật?</h3>
                </div>
              </div>

              <p className="tku-privacy-cta__action-desc">
                Xem hướng dẫn sử dụng chi tiết tại Trung tâm Hỗ trợ hoặc liên hệ trực tiếp bộ phận chăm sóc học viên để được xử lý kịp thời.
              </p>

              <div className="tku-privacy-cta__contact">
                <a href={SITE_CONTACT.phoneHref} className="tku-privacy-cta__phone">
                  <Phone size={14} />
                  <span>
                    Hotline / Zalo: <strong>{SITE_CONTACT.phoneDisplay}</strong>
                  </span>
                </a>
                <span className="tku-privacy-cta__hours">
                  <Clock size={14} />
                  <span>
                    {SITE_CONTACT.supportHours} • {SITE_CONTACT.city}
                  </span>
                </span>
              </div>

              <div className="tku-privacy-cta__actions">
                <Link to="/support" className="tku-privacy-cta__btn-primary">
                  <MessageCircleQuestion size={16} />
                  <span>Đến Trung tâm Hỗ trợ</span>
                  <ArrowRight size={15} />
                </Link>
                <Link to="/courses" className="tku-privacy-cta__btn-secondary">
                  <BookOpen size={15} />
                  <span>Khám phá Khóa học</span>
                </Link>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
};

export default PrivacyPolicyPage;
