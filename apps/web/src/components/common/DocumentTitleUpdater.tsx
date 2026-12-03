import React, { memo, useLayoutEffect } from 'react';
import { matchPath, useLocation } from 'react-router-dom';
import {
  buildBreadcrumbAndWebPageJsonLd,
  DEFAULT_SEO_DESCRIPTION,
  DEFAULT_SEO_KEYWORDS,
  getPublicSeoMeta,
} from '../../data/seo.data';

interface RouteTitleRule {
  pattern: string;
  title: string;
}

const DEFAULT_TITLE = 'TKU - Nền tảng học tập hiện đại';

const EXACT_ROUTE_TITLES = new Map<string, string>([
  // Lecturer routes
  ['/lecturer', 'Tổng quan | TKU Lecturer'],
  ['/lecturer/dashboard', 'Tổng quan | TKU Lecturer'],
  ['/lecturer/courses', 'Khóa học của tôi | TKU Lecturer'],
  ['/lecturer/assignments', 'Bài tập & kiểm tra | TKU Lecturer'],
  ['/lecturer/assignments/create', 'Tạo bài tập & kiểm tra | TKU Lecturer'],
  ['/lecturer/results', 'Kết quả học tập & Thống kê | TKU Lecturer'],
  ['/lecturer/grading', 'Kết quả học tập & Thống kê | TKU Lecturer'],
  ['/lecturer/students', 'Theo dõi học sinh | TKU Lecturer'],
  ['/lecturer/students/progress', 'Tiến độ học tập | TKU Lecturer'],
  ['/lecturer/discussions', 'Hỏi đáp & thảo luận | TKU Lecturer'],
  ['/lecturer/notifications', 'Thông báo | TKU Lecturer'],
  ['/lecturer/settings', 'Cài đặt tài khoản | TKU Lecturer'],
  ['/lecturer/profile', 'Cài đặt tài khoản | TKU Lecturer'],

  // Admin routes
  ['/admin', 'Tổng quan quản trị | TKU Admin'],
  ['/admin/users', 'Quản lý người dùng | TKU Admin'],
  ['/admin/users/create', 'Tạo người dùng mới | TKU Admin'],
  ['/admin/courses', 'Quản lý khóa học | TKU Admin'],
  ['/admin/courses/create', 'Tạo khóa học mới | TKU Admin'],
  ['/admin/content', 'Quản lý nội dung | TKU Admin'],
  ['/admin/activation-keys', 'Mã kích hoạt khóa học | TKU Admin'],

  // Student & Auth private/utility routes (public indexable routes live in seo.data.ts)
  ['/my-courses', 'Khóa học của tôi | TKU E-Learning'],
  ['/lectures', 'Kho bài giảng Hóa học | TKU E-Learning'],
  ['/notifications', 'Thông báo học tập | TKU E-Learning'],
  ['/profile', 'Hồ sơ cá nhân | TKU E-Learning'],
  ['/profile/security', 'Bảo mật tài khoản | TKU E-Learning'],
  ['/login', 'Đăng nhập | TKU - Nền tảng học tập hiện đại'],
  ['/register', 'Đăng ký | TKU - Nền tảng học tập hiện đại'],
  ['/forgot-password', 'Quên mật khẩu | TKU - Nền tảng học tập hiện đại'],
  ['/session-terminated', 'Phát hiện thiết bị khác | TKU - Nền tảng học tập hiện đại'],
]);

const DYNAMIC_ROUTE_TITLE_RULES: RouteTitleRule[] = [
  // Lecturer dynamic routes
  { pattern: '/lecturer/courses/:id/curriculum', title: 'Biên soạn giáo trình | TKU Lecturer' },
  { pattern: '/lecturer/assignments/:id/edit', title: 'Chỉnh sửa bài tập | TKU Lecturer' },
  { pattern: '/lecturer/assignments/:id/questions', title: 'Soạn câu hỏi | TKU Lecturer' },
  { pattern: '/lecturer/assignments/:id/scoring', title: 'Đáp án & thang điểm | TKU Lecturer' },
  { pattern: '/lecturer/assignments/:id/assign', title: 'Giao bài cho học sinh | TKU Lecturer' },
  { pattern: '/lecturer/results/:id', title: 'Kết quả học tập & Thống kê | TKU Lecturer' },
  { pattern: '/lecturer/students/:id/progress', title: 'Tiến độ học tập | TKU Lecturer' },
  { pattern: '/lecturer/students/:id', title: 'Theo dõi học sinh | TKU Lecturer' },

  // Admin dynamic routes
  { pattern: '/admin/users/:id', title: 'Chi tiết người dùng | TKU Admin' },
  { pattern: '/admin/courses/:id', title: 'Chi tiết khóa học | TKU Admin' },
  { pattern: '/admin/courses/:id/edit', title: 'Chỉnh sửa khóa học | TKU Admin' },

  // Student & Public dynamic routes
  { pattern: '/courses/category/:categoryKey', title: 'Danh mục khóa học | TKU E-Learning' },
  { pattern: '/courses/:id', title: 'Chi tiết khóa học | TKU E-Learning' },
  { pattern: '/courses/:courseId/learn', title: 'Phòng học trực tuyến | TKU E-Learning' },
  { pattern: '/courses/:courseId/learn/:lessonId', title: 'Phòng học trực tuyến | TKU E-Learning' },
  { pattern: '/courses/:courseId/lessons/:lessonId', title: 'Phòng học trực tuyến | TKU E-Learning' },
  { pattern: '/courses/:courseId/exams/:assessmentId', title: 'Chuẩn bị làm bài | TKU E-Learning' },
  { pattern: '/courses/:courseId/exams/:assessmentId/take', title: 'Làm bài kiểm tra | TKU E-Learning' },
  {
    pattern: '/courses/:courseId/exams/:assessmentId/results/:submissionId',
    title: 'Kết quả bài thi | TKU E-Learning',
  },
];

const resolveRouteTitle = (normalizedPath: string): string => {
  const publicSeo = getPublicSeoMeta(normalizedPath);
  if (publicSeo) {
    return publicSeo.title;
  }

  const exactTitle = EXACT_ROUTE_TITLES.get(normalizedPath);
  if (exactTitle) {
    return exactTitle;
  }

  const matched = DYNAMIC_ROUTE_TITLE_RULES.find((rule) =>
    matchPath({ path: rule.pattern, end: true }, normalizedPath),
  );
  return matched ? matched.title : DEFAULT_TITLE;
};

const NON_INDEXABLE_PREFIXES = [
  '/admin',
  '/lecturer',
  '/profile',
  '/my-courses',
  '/notifications',
  '/wrong-questions',
  '/login',
  '/register',
  '/forgot-password',
  '/session-terminated',
];

const isNonIndexablePath = (pathname: string): boolean => {
  if (NON_INDEXABLE_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))) {
    return true;
  }
  return /^\/courses\/[^/]+\/(learn|exams|lessons)(\/|$)/.test(pathname);
};

const upsertMetaTag = (attr: 'name' | 'property', key: string, content: string): void => {
  let tag = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attr, key);
    document.head.appendChild(tag);
  }
  if (tag.content !== content) {
    tag.content = content;
  }
};

const ROUTE_JSONLD_SCRIPT_ID = 'tku-route-jsonld';

const upsertRouteJsonLd = (payload: Record<string, unknown> | null): void => {
  const existing = document.getElementById(ROUTE_JSONLD_SCRIPT_ID);
  if (!payload) {
    existing?.remove();
    return;
  }
  const serialized = JSON.stringify(payload);
  if (existing) {
    if (existing.textContent !== serialized) {
      existing.textContent = serialized;
    }
    return;
  }
  const script = document.createElement('script');
  script.id = ROUTE_JSONLD_SCRIPT_ID;
  script.type = 'application/ld+json';
  script.textContent = serialized;
  document.head.appendChild(script);
};

export const DocumentTitleUpdater: React.FC = memo(() => {
  const { pathname, hash } = useLocation();

  useLayoutEffect(() => {
    if (!hash) {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    }

    const normalizedPath =
      pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
    const publicSeo = getPublicSeoMeta(normalizedPath);
    const nextTitle = resolveRouteTitle(normalizedPath);
    const nextDescription = publicSeo?.description ?? DEFAULT_SEO_DESCRIPTION;
    const nextKeywords = publicSeo?.keywords ?? DEFAULT_SEO_KEYWORDS;

    if (document.title !== nextTitle) {
      document.title = nextTitle;
    }

    const nonIndexable = isNonIndexablePath(normalizedPath);
    upsertMetaTag('name', 'robots', nonIndexable ? 'noindex, nofollow' : 'index, follow');
    upsertMetaTag('name', 'description', nextDescription);
    upsertMetaTag('name', 'keywords', nextKeywords);

    const canonicalUrl = `${window.location.origin}${normalizedPath || '/'}`;
    let canonicalLink = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonicalLink) {
      canonicalLink = document.createElement('link');
      canonicalLink.rel = 'canonical';
      document.head.appendChild(canonicalLink);
    }
    if (canonicalLink.href !== canonicalUrl) {
      canonicalLink.href = canonicalUrl;
    }

    upsertMetaTag('property', 'og:title', nextTitle);
    upsertMetaTag('property', 'og:description', nextDescription);
    upsertMetaTag('property', 'og:url', canonicalUrl);
    upsertMetaTag('name', 'twitter:title', nextTitle);
    upsertMetaTag('name', 'twitter:description', nextDescription);

    upsertRouteJsonLd(
      !nonIndexable && publicSeo
        ? buildBreadcrumbAndWebPageJsonLd(window.location.origin, publicSeo)
        : null,
    );
  }, [pathname, hash]);

  return null;
});

DocumentTitleUpdater.displayName = 'DocumentTitleUpdater';
