import {
  ABOUT_AEO_FAQS,
  SUPPORT_FAQS,
  formatFaqItemAnswer,
} from './supportFaq.data.ts';

export interface PublicSeoPageMeta {
  path: string;
  title: string;
  description: string;
  keywords: string;
  breadcrumbName: string;
}

export const SITE_BRAND_NAME = 'TKU Chemistry Center';

export const SITE_BRAND_ALTERNATE_NAMES = [
  'TKU Chemistry',
  'TKU E-Learning',
  'Học Hóa cùng NDK',
] as const;

export const SITE_CONTACT = {
  city: 'Đà Nẵng',
  country: 'Việt Nam',
  serviceAreaLabel: 'Đà Nẵng, Việt Nam (Học trực tuyến toàn quốc)',
  phoneDisplay: '0394 283 216',
  phoneHref: 'tel:+84394283216',
  supportHours: '08:00 – 22:00',
  supportSchedule: '08:00 – 22:00 (Thứ 2 – Chủ nhật)',
} as const;

export const DEFAULT_SEO_TITLE =
  'TKU Chemistry - Học Hóa Học Trực Tuyến Cùng NDK (Lớp 10, 11, 12)';

export const DEFAULT_SEO_DESCRIPTION =
  'TKU Chemistry Center - Học Hóa học trực tuyến lớp 10, 11, 12 và luyện thi THPT 9+ với video bài giảng HD, đề thi online và Gia sư AI 24/7.';

export const DEFAULT_SEO_KEYWORDS =
  'TKU, TKU Chemistry Center, Học Hóa cùng NDK, NDK Hóa học, học hóa học online, luyện thi THPT Hóa học, hóa học lớp 10, hóa học lớp 11, hóa học lớp 12, gia sư AI hóa học';

export const PUBLIC_SEO_PAGES: readonly PublicSeoPageMeta[] = [
  {
    path: '/',
    title: DEFAULT_SEO_TITLE,
    description: DEFAULT_SEO_DESCRIPTION,
    keywords: DEFAULT_SEO_KEYWORDS,
    breadcrumbName: 'Trang chủ',
  },
  {
    path: '/about',
    title: 'Giới thiệu nền tảng TKU Chemistry Center | TKU E-Learning',
    description:
      'Tìm hiểu sứ mệnh Tư Duy - Kiến Thức - Ước Mơ của nền tảng học Hóa học trực tuyến TKU Chemistry Center cùng NDK cho học sinh lớp 10, 11, 12.',
    keywords:
      'Giới thiệu TKU Chemistry Center, Học Hóa cùng NDK, nền tảng học hóa online, TKU E-Learning',
    breadcrumbName: 'Giới thiệu',
  },
  {
    path: '/courses',
    title: 'Danh mục Khóa học Hóa học Lớp 10, 11, 12 & Luyện thi | TKU E-Learning',
    description:
      'Khám phá toàn bộ khóa học Hóa học lớp 10, lớp 11, lớp 12 và chuyên đề luyện thi THPT Quốc gia, ĐGNL kèm bài học thử miễn phí tại TKU.',
    keywords:
      'khóa học hóa học online, khóa học hóa lớp 10, hóa lớp 11, hóa lớp 12, luyện thi THPT Hóa học',
    breadcrumbName: 'Khóa học',
  },
  {
    path: '/courses/category/10',
    title: 'Chương trình Hóa học Lớp 10 — Khóa học Online | TKU E-Learning',
    description:
      'Tổng hợp khóa học Hóa học Lớp 10 bám sát chương trình GDPT mới: Cấu tạo nguyên tử, Bảng tuần hoàn, Liên kết hóa học và Phản ứng oxi hóa khử.',
    keywords: 'hóa học lớp 10 online, khóa học hóa 10, bài giảng hóa 10 GDPT mới, NDK hóa 10',
    breadcrumbName: 'Hóa học Lớp 10',
  },
  {
    path: '/courses/category/11',
    title: 'Chương trình Hóa học Lớp 11 — Khóa học Online | TKU E-Learning',
    description:
      'Khóa học Hóa học Lớp 11 chuyên sâu Cân bằng hóa học, Nitơ - Lưu huỳnh và Đại cương Hóa học Hữu cơ cùng video bài giảng HD tại TKU.',
    keywords: 'hóa học lớp 11 online, khóa học hóa 11, hóa hữu cơ lớp 11, NDK hóa 11',
    breadcrumbName: 'Hóa học Lớp 11',
  },
  {
    path: '/courses/category/12',
    title: 'Chương trình Hóa học Lớp 12 — Luyện thi THPT | TKU E-Learning',
    description:
      'Khóa học Hóa học Lớp 12 đầy đủ Ester - Lipid, Carbohydrate, Polymer, Pin điện hóa và Đại cương Kim loại bám sát cấu trúc thi THPT Quốc gia.',
    keywords: 'hóa học lớp 12 online, khóa học hóa 12, ester lipid, kim loại, ôn thi hóa 12',
    breadcrumbName: 'Hóa học Lớp 12',
  },
  {
    path: '/courses/category/exam',
    title: 'Luyện thi THPT Quốc Gia & Đánh giá năng lực Hóa học | TKU E-Learning',
    description:
      'Khóa tổng ôn và luyện đề thi thử THPT Quốc gia, ĐGNL môn Hóa học với phân tích điểm yếu, kho câu làm sai và giải thích chi tiết.',
    keywords: 'luyện thi THPT Hóa học, đề thi thử hóa học, đánh giá năng lực hóa, tổng ôn hóa 9+',
    breadcrumbName: 'Luyện thi THPT & ĐGNL',
  },
  {
    path: '/courses/category/other',
    title: 'Chuyên đề bồi dưỡng & Kỹ năng học thuật Hóa học | TKU E-Learning',
    description:
      'Các khóa chuyên đề mở rộng, phương pháp giải nhanh và bồi dưỡng tư duy Hóa học dành cho học sinh yêu thích bộ môn Hóa học tại TKU.',
    keywords: 'chuyên đề bồi dưỡng hóa học, kỹ năng giải nhanh hóa học, TKU Chemistry Center',
    breadcrumbName: 'Chuyên đề mở rộng',
  },
  {
    path: '/lessons',
    title: 'Kho Bài giảng Video & Tài liệu Hóa học | TKU E-Learning',
    description:
      'Tra cứu nhanh kho bài giảng video Hóa học chất lượng HD kèm tài liệu PDF và đánh dấu tiến độ học tập theo từng chuyên đề trên TKU E-Learning.',
    keywords: 'kho bài giảng hóa học, video bài giảng hóa học, tài liệu PDF hóa học, TKU lessons',
    breadcrumbName: 'Bài giảng',
  },
  {
    path: '/roadmap',
    title: 'Lộ trình Học tập Hóa học Chuẩn Mục tiêu 9+ | TKU E-Learning',
    description:
      'Lộ trình học Hóa học bài bản từng giai đoạn từ mất gốc đến 9+ cho học sinh lớp 10, 11, 12 và thí sinh ôn thi THPT Quốc gia, ĐGNL.',
    keywords: 'lộ trình học hóa học, lộ trình ôn thi hóa THPT, tự học hóa mất gốc đến 9+',
    breadcrumbName: 'Lộ trình',
  },
  {
    path: '/qa',
    title: 'Hỏi đáp Học tập & Thảo luận Hóa học | TKU E-Learning',
    description:
      'Khu vực Hỏi đáp Hóa học trực tuyến nơi học sinh trao đổi bài tập, phương trình phản ứng và nhận giải đáp nhanh từ giảng viên TKU.',
    keywords: 'hỏi đáp hóa học, giải đáp bài tập hóa học online, cộng đồng học hóa TKU',
    breadcrumbName: 'Hỏi đáp',
  },
  {
    path: '/support',
    title: 'Trung tâm Hỗ trợ & Hướng dẫn Kích hoạt Key | TKU E-Learning',
    description:
      'Giải đáp thắc mắc thường gặp về cách kích hoạt khóa học bằng mã Key, xem bài giảng, thi trực tuyến và bảo mật tài khoản tại TKU E-Learning.',
    keywords: 'hỗ trợ TKU E-Learning, hướng dẫn kích hoạt mã key, FAQ TKU Chemistry',
    breadcrumbName: 'Hỗ trợ',
  },
  {
    path: '/privacy',
    title: 'Chính sách Bảo mật & Quyền riêng tư Học viên | TKU E-Learning',
    description:
      'Cam kết minh bạch về bảo mật tài khoản, dữ liệu học tập, đăng nhập Google OAuth, mã OTP thiết bị mới và bản quyền bài giảng trên TKU E-Learning.',
    keywords: 'chính sách bảo mật TKU, bảo mật thông tin học viên, quyền riêng tư TKU E-Learning',
    breadcrumbName: 'Chính sách bảo mật',
  },
  {
    path: '/terms',
    title: 'Điều khoản Sử dụng Dịch vụ & Quy tắc Cộng đồng | TKU E-Learning',
    description:
      'Điều khoản sử dụng nền tảng học Hóa học trực tuyến TKU Chemistry Center: quy định tài khoản, kích hoạt mã Key, bản quyền học liệu, Hỏi đáp và Gia sư AI.',
    keywords: 'điều khoản sử dụng TKU, quy định học viên TKU Chemistry Center, bản quyền khóa học TKU',
    breadcrumbName: 'Điều khoản sử dụng',
  },
  {
    path: '/verify-certificate',
    title: 'Tra cứu & Xác thực Chứng chỉ Hoàn thành Khóa học | TKU E-Learning',
    description:
      'Cổng tra cứu và xác thực tính hợp lệ của chứng chỉ hoàn thành khóa học Hóa học bằng mã chứng chỉ hoặc mã QR tại TKU Chemistry Center.',
    keywords: 'xác thực chứng chỉ TKU, tra cứu chứng chỉ khóa học, TKU certificate verification',
    breadcrumbName: 'Tra cứu chứng chỉ',
  },
];

const PUBLIC_SEO_BY_PATH = new Map<string, PublicSeoPageMeta>(
  PUBLIC_SEO_PAGES.map((page) => [page.path, page]),
);

export function getPublicSeoMeta(normalizedPath: string): PublicSeoPageMeta | undefined {
  return PUBLIC_SEO_BY_PATH.get(normalizedPath);
}

function buildFaqPageNode(
  canonicalUrl: string,
  qaPairs: Array<{ question: string; answer: string }>,
): Record<string, unknown> {
  return {
    '@type': 'FAQPage',
    '@id': `${canonicalUrl}#faq`,
    url: canonicalUrl,
    inLanguage: 'vi-VN',
    mainEntity: qaPairs.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.answer,
      },
    })),
  };
}

export function buildBreadcrumbAndWebPageJsonLd(
  siteOrigin: string,
  meta: PublicSeoPageMeta,
): Record<string, unknown> {
  const cleanOrigin = siteOrigin.replace(/\/+$/, '');
  const canonicalUrl = `${cleanOrigin}${meta.path === '/' ? '/' : meta.path}`;

  const breadcrumbItems: Array<Record<string, unknown>> = [
    {
      '@type': 'ListItem',
      position: 1,
      name: 'Trang chủ',
      item: `${cleanOrigin}/`,
    },
  ];

  if (meta.path !== '/') {
    if (meta.path.startsWith('/courses/category/')) {
      breadcrumbItems.push({
        '@type': 'ListItem',
        position: 2,
        name: 'Khóa học',
        item: `${cleanOrigin}/courses`,
      });
      breadcrumbItems.push({
        '@type': 'ListItem',
        position: 3,
        name: meta.breadcrumbName,
        item: canonicalUrl,
      });
    } else {
      breadcrumbItems.push({
        '@type': 'ListItem',
        position: 2,
        name: meta.breadcrumbName,
        item: canonicalUrl,
      });
    }
  }

  const graph: Array<Record<string, unknown>> = [
    {
      '@type': 'WebPage',
      name: meta.title,
      description: meta.description,
      url: canonicalUrl,
      inLanguage: 'vi-VN',
      isPartOf: {
        '@type': 'WebSite',
        '@id': `${cleanOrigin}/#website`,
        name: SITE_BRAND_NAME,
        alternateName: [...SITE_BRAND_ALTERNATE_NAMES],
        url: `${cleanOrigin}/`,
      },
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: breadcrumbItems,
    },
  ];

  if (meta.path === '/support') {
    graph.push(
      buildFaqPageNode(
        canonicalUrl,
        SUPPORT_FAQS.map((item) => ({
          question: item.question,
          answer: formatFaqItemAnswer(item),
        })),
      ),
    );
  } else if (meta.path === '/about') {
    graph.push(
      buildFaqPageNode(
        canonicalUrl,
        ABOUT_AEO_FAQS.map((item) => ({
          question: item.question,
          answer: item.answer,
        })),
      ),
    );
  }

  return {
    '@context': 'https://schema.org',
    '@graph': graph,
  };
}
