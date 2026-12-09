import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  Clock,
  Home,
  Phone,
} from 'lucide-react';
import { SITE_CONTACT } from '../../data/seo.data';
import '../../pages/course/coursesPage.css';
import '../../pages/privacy/privacyPage.css';

export interface LegalHeroStat {
  tone: 'blue' | 'amber' | 'emerald' | 'purple';
  num: string;
  lbl: string;
  Icon: React.ComponentType<{ size?: number }>;
}

export interface LegalHighlight {
  id: string;
  tone: 'blue' | 'emerald' | 'amber';
  title: string;
  desc: string;
  Icon: React.ComponentType<{ size?: number }>;
}

export interface LegalDocumentSection {
  id: string;
  step: string;
  title: string;
  summary: string;
  Icon: React.ComponentType<{ size?: number }>;
  points: readonly string[];
}

export interface LegalDocumentLayoutProps {
  breadcrumbLabel: string;
  heroTag: string;
  heroTagIcon: React.ReactNode;
  heroSubtag: string;
  heroTitle: string;
  heroDescription: string;
  heroStats: readonly LegalHeroStat[];
  highlightsAriaLabel: string;
  highlights: readonly LegalHighlight[];
  layoutAriaLabel: string;
  tocTitle: string;
  tocAriaLabel: string;
  sections: readonly LegalDocumentSection[];
  sideNote: {
    title: string;
    description: string;
    linkTo: string;
    linkLabel: string;
    icon: React.ReactNode;
  };
  metaAppliesTo: string;
  metaDateLabel: string;
  metaDateValue: string;
  cta: {
    ariaLabel: string;
    tagLabel: string;
    tagIcon: React.ReactNode;
    title: string;
    description: string;
    bullets: readonly string[];
    actionBox: {
      icon: React.ReactNode;
      eyebrow: string;
      title: string;
      description: string;
      primaryTo: string;
      primaryLabel: string;
      primaryIcon: React.ReactNode;
      secondaryTo: string;
      secondaryLabel: string;
      secondaryIcon: React.ReactNode;
    };
  };
}

/**
 * Bố cục dùng chung cho các trang văn bản pháp lý (Chính sách bảo mật, Điều khoản sử dụng),
 * đồng bộ Hero Banner, mục lục bám dính IntersectionObserver và khung liên hệ cuối trang.
 */
export const LegalDocumentLayout: React.FC<LegalDocumentLayoutProps> = ({
  breadcrumbLabel,
  heroTag,
  heroTagIcon,
  heroSubtag,
  heroTitle,
  heroDescription,
  heroStats,
  highlightsAriaLabel,
  highlights,
  layoutAriaLabel,
  tocTitle,
  tocAriaLabel,
  sections,
  sideNote,
  metaAppliesTo,
  metaDateLabel,
  metaDateValue,
  cta,
}) => {
  const [activeSectionId, setActiveSectionId] = useState<string>(
    sections[0]?.id ?? '',
  );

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

    sections.forEach((sec) => {
      const el = document.getElementById(sec.id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [sections]);

  const handleScrollToSection = (sectionId: string) => {
    setActiveSectionId(sectionId);
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="tku-app tku-courses-page-wrapper">
      <main className="tku-courses-page-main">
        {/* 1. ACADEMIC HERO BANNER */}
        <section className="tku-courses-hub-hero">
          <div className="tku-container">
            <nav className="tku-hero-breadcrumbs" aria-label="Đường dẫn điều hướng">
              <Link to="/" className="tku-hero-breadcrumb-link">
                <Home size={14} />
                <span>Trang chủ</span>
              </Link>
              <ChevronRight size={13} className="tku-hero-breadcrumb-sep" />
              <span className="tku-hero-breadcrumb-current">{breadcrumbLabel}</span>
            </nav>

            <div className="tku-courses-hub-hero__grid">
              <div className="tku-courses-hub-hero__main">
                <div className="tku-courses-hub-hero__tag-wrap">
                  <span className="tku-courses-hub-hero__tag">
                    {heroTagIcon}
                    <span>{heroTag}</span>
                  </span>
                  <span className="tku-courses-hub-hero__subtag">{heroSubtag}</span>
                </div>

                <h1 className="tku-courses-hub-hero__title">{heroTitle}</h1>
                <p className="tku-courses-hub-hero__desc">{heroDescription}</p>
              </div>

              <div className="tku-courses-hub-stats-grid">
                {heroStats.map((stat) => (
                  <div key={stat.lbl} className="tku-hub-glass-card">
                    <div
                      className={`tku-hub-glass-card__icon tku-hub-glass-card__icon--${stat.tone}`}
                    >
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
          {/* 2. TÓM TẮT NHANH */}
          <section className="tku-privacy-highlights" aria-label={highlightsAriaLabel}>
            {highlights.map((item) => (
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

          {/* 3. MỤC LỤC BÁM DÍNH + NỘI DUNG CHI TIẾT */}
          <section className="tku-privacy-layout" aria-label={layoutAriaLabel}>
            <aside className="tku-privacy-sidebar">
              <div className="tku-privacy-toc-card">
                <div className="tku-privacy-toc-header">
                  <h2 className="tku-privacy-toc-title">{tocTitle}</h2>
                  <span className="tku-privacy-toc-badge">{sections.length} mục</span>
                </div>

                <nav className="tku-privacy-toc-list" aria-label={tocAriaLabel}>
                  {sections.map((sec, idx) => (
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
                  {sideNote.icon}
                  <span>{sideNote.title}</span>
                </h3>
                <p className="tku-privacy-side-note__desc">{sideNote.description}</p>
                <Link to={sideNote.linkTo} className="tku-privacy-side-note__link">
                  <span>{sideNote.linkLabel}</span>
                  <ArrowRight size={14} />
                </Link>
              </div>
            </aside>

            <div className="tku-privacy-content">
              <div className="tku-privacy-meta-bar">
                <span>
                  Áp dụng cho: <strong>{metaAppliesTo}</strong>
                </span>
                <span>
                  {metaDateLabel}: <strong>{metaDateValue}</strong>
                </span>
              </div>

              {sections.map((sec) => (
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

          {/* 4. CTA BANNER ĐỒNG BỘ CUỐI TRANG */}
          <section className="tku-privacy-cta" aria-label={cta.ariaLabel}>
            <div className="tku-privacy-cta__content">
              <span className="tku-privacy-cta__tag">
                {cta.tagIcon}
                <span>{cta.tagLabel}</span>
              </span>
              <h2 className="tku-privacy-cta__title">{cta.title}</h2>
              <p className="tku-privacy-cta__desc">{cta.description}</p>
              <ul className="tku-privacy-cta__list">
                {cta.bullets.map((bullet) => (
                  <li key={bullet}>
                    <CheckCircle2 size={16} aria-hidden="true" />
                    <span>{bullet}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="tku-privacy-cta__action-box">
              <div className="tku-privacy-cta__action-head">
                <span className="tku-privacy-cta__action-icon" aria-hidden="true">
                  {cta.actionBox.icon}
                </span>
                <div>
                  <span className="tku-privacy-cta__action-eyebrow">
                    {cta.actionBox.eyebrow}
                  </span>
                  <h3>{cta.actionBox.title}</h3>
                </div>
              </div>

              <p className="tku-privacy-cta__action-desc">{cta.actionBox.description}</p>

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
                <Link to={cta.actionBox.primaryTo} className="tku-privacy-cta__btn-primary">
                  {cta.actionBox.primaryIcon}
                  <span>{cta.actionBox.primaryLabel}</span>
                  <ArrowRight size={15} />
                </Link>
                <Link
                  to={cta.actionBox.secondaryTo}
                  className="tku-privacy-cta__btn-secondary"
                >
                  {cta.actionBox.secondaryIcon}
                  <span>{cta.actionBox.secondaryLabel}</span>
                </Link>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
};

export default LegalDocumentLayout;
