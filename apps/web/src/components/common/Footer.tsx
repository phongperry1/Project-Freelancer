import React, { memo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUp, Award, BookOpen, Clock, MapPin, Phone, Sparkles } from 'lucide-react';
import { FOOTER_COLUMNS } from '../../data/navigation.data';
import { SITE_BRAND_NAME, SITE_CONTACT } from '../../data/seo.data';
import { openPolicyConsentSettings } from '../../utils/policyConsent';

export const Footer: React.FC = memo(() => {
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="tku-footer" role="contentinfo" aria-label="Chân trang TKU E-Learning">
      <div className="tku-container">
        <div className="tku-footer__grid">
          {/* Cột 1: Thông tin thương hiệu & giá trị nền tảng */}
          <div className="tku-footer__brand-col">
            <Link to="/" className="tku-footer__brand" aria-label="Trang chủ TKU E-Learning">
              <img
                src="/assets/logo.png"
                alt="TKU Chemistry Center"
                className="tku-footer__logo"
                width={48}
                height={48}
                loading="lazy"
                decoding="async"
              />
              <div>
                <h4 className="tku-footer__title">NỀN TẢNG HỌC TẬP TKU</h4>
                <p className="tku-footer__subtitle">TƯ DUY • KIẾN THỨC • ƯỚC MƠ</p>
              </div>
            </Link>
            <p className="tku-footer__desc">
              Hệ thống học tập Hóa học trực tuyến toàn diện từ cơ bản đến nâng cao. Tích hợp bài giảng video chuyên sâu, luyện thi trắc nghiệm thông minh và Gia sư AI đồng hành 24/7.
            </p>
            <div className="tku-footer__highlights">
              <span className="tku-footer__highlight-pill">
                <Sparkles size={12} aria-hidden="true" />
                <span>Gia sư AI 24/7</span>
              </span>
              <span className="tku-footer__highlight-pill">
                <BookOpen size={12} aria-hidden="true" />
                <span>Chuẩn GDPT mới</span>
              </span>
              <span className="tku-footer__highlight-pill">
                <Award size={12} aria-hidden="true" />
                <span>Chứng chỉ QR</span>
              </span>
            </div>
            <ul className="tku-footer__contact-list" aria-label={`Thông tin liên hệ ${SITE_BRAND_NAME}`}>
              <li>
                <MapPin size={15} className="tku-footer__contact-icon" aria-hidden="true" />
                <span>{SITE_CONTACT.serviceAreaLabel}</span>
              </li>
              <li>
                <Phone size={15} className="tku-footer__contact-icon" aria-hidden="true" />
                <span>
                  Hotline / Zalo:{' '}
                  <a href={SITE_CONTACT.phoneHref} className="tku-footer__contact-link">
                    {SITE_CONTACT.phoneDisplay}
                  </a>
                </span>
              </li>
              <li>
                <Clock size={15} className="tku-footer__contact-icon" aria-hidden="true" />
                <span>Hỗ trợ: {SITE_CONTACT.supportSchedule}</span>
              </li>
            </ul>
          </div>

          {/* Cột 2, 3, 4: 3 nhóm liên kết cân đối theo nghiệp vụ */}
          {FOOTER_COLUMNS.map((col) => (
            <div key={col.title} className="tku-footer__col">
              <h5 className="tku-footer__col-title">{col.title}</h5>
              <ul className="tku-footer__links">
                {col.links.map((link) => (
                  <li key={`${link.href}-${link.label}`}>
                    <Link to={link.href} className="tku-footer__link">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Thanh bản quyền & liên kết pháp lý / tiện ích */}
        <div className="tku-footer__bottom">
          <p className="tku-footer__copyright">
            © 2026 TKU E-Learning (TKU Chemistry Center). Đồng hành cùng học sinh chinh phục môn Hóa học THPT.
          </p>
          <div className="tku-footer__bottom-right">
            <div className="tku-footer__legal">
              <Link to="/about">Giới thiệu</Link>
              <span className="dot" aria-hidden="true">•</span>
              <Link to="/support">Hỗ trợ</Link>
              <span className="dot" aria-hidden="true">•</span>
              <Link to="/privacy">Chính sách bảo mật</Link>
              <span className="dot" aria-hidden="true">•</span>
              <Link to="/terms">Điều khoản sử dụng</Link>
              <span className="dot" aria-hidden="true">•</span>
              <button
                type="button"
                onClick={openPolicyConsentSettings}
                className="tku-footer__legal-btn"
              >
                Tùy chọn quyền riêng tư
              </button>
              <span className="dot" aria-hidden="true">•</span>
              <Link to="/verify-certificate">Tra cứu chứng chỉ</Link>
            </div>
            <button
              type="button"
              onClick={scrollToTop}
              className="tku-footer__top-btn"
              aria-label="Cuộn lên đầu trang"
            >
              <ArrowUp size={14} aria-hidden="true" />
              <span>Đầu trang</span>
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
});

Footer.displayName = 'Footer';

export default Footer;
