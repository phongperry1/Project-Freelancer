export interface PublicSeoPageMeta {
  path: string;
  title: string;
  description: string;
  keywords: string;
  breadcrumbName: string;
  h1: string;
  intro: string;
  highlights: readonly string[];
}

export const SITE_BRAND_NAME = 'TKU Chemistry Center';

export const SITE_BRAND_ALTERNATE_NAMES = [
  'TKU Chemistry',
  'TKU E-Learning',
  'Học Hóa cùng NDK',
] as const;

export const DEFAULT_SEO_TITLE =
  'TKU Chemistry - Học Hóa Học Trực Tuyến Cùng NDK (Lớp 10, 11, 12)';

export const DEFAULT_SEO_DESCRIPTION =
  'TKU Chemistry Center - Nền tảng học tập Hóa học trực tuyến toàn diện cho lớp 10, 11, 12, luyện thi THPT Quốc gia 9+ với video bài giảng HD, đề thi trực tuyến và trợ lý Gia sư AI 24/7.';

export const DEFAULT_SEO_KEYWORDS =
  'TKU, TKU Chemistry Center, Học Hóa cùng NDK, NDK Hóa học, học hóa học online, luyện thi THPT Hóa học, hóa học lớp 10, hóa học lớp 11, hóa học lớp 12, gia sư AI hóa học';

export const PUBLIC_SEO_PAGES: readonly PublicSeoPageMeta[] = [
  {
    path: '/',
    title: DEFAULT_SEO_TITLE,
    description: DEFAULT_SEO_DESCRIPTION,
    keywords: DEFAULT_SEO_KEYWORDS,
    breadcrumbName: 'Trang chủ',
    h1: 'TKU Chemistry Center — Học Hóa Học Trực Tuyến Hiện Đại Cùng NDK',
    intro:
      'Nền tảng học Hóa học trực tuyến dành cho học sinh THPT lớp 10, 11, 12 và thí sinh ôn thi tốt nghiệp THPT Quốc gia, Đánh giá năng lực với video bài giảng HD, tài liệu PDF, phòng thi trực tuyến và Gia sư AI 24/7.',
    highlights: [
      'Bài giảng video HD theo chuyên đề GDPT mới kèm tài liệu PDF chi tiết',
      'Hệ thống luyện thi trắc nghiệm, Đúng/Sai và điền đáp án với giải thích chi tiết',
      'Gia sư AI hỗ trợ giải đáp bài tập và phương trình Hóa học ngay trong phòng học',
    ],
  },
  {
    path: '/about',
    title: 'Giới thiệu nền tảng TKU Chemistry Center | TKU E-Learning',
    description:
      'Tìm hiểu sứ mệnh Tư Duy - Kiến Thức - Ước Mơ của nền tảng học Hóa học trực tuyến TKU Chemistry Center cùng NDK cho học sinh lớp 10, 11, 12.',
    keywords:
      'Giới thiệu TKU Chemistry Center, Học Hóa cùng NDK, nền tảng học hóa online, TKU E-Learning',
    breadcrumbName: 'Giới thiệu',
    h1: 'Giới thiệu Nền tảng Học Hóa học Trực tuyến TKU Chemistry Center',
    intro:
      'TKU Chemistry Center giúp học sinh hiểu sâu bản chất phản ứng Hóa học, luyện đề phân hóa 4 mức độ từ Nhận biết đến Vận dụng cao và duy trì nhịp tự học chủ động mỗi ngày.',
    highlights: [
      'Triết lý đào tạo Tư Duy • Kiến Thức • Ước Mơ từ gốc đến nâng cao',
      'Phòng học đa phương tiện: Video HD, ghi chú theo mốc giây, Flashcards và kho câu sai',
      'Đồng hành liên tục bởi giảng viên chuyên môn và Gia sư AI 24/7',
    ],
  },
  {
    path: '/courses',
    title: 'Danh mục Khóa học Hóa học Lớp 10, 11, 12 & Luyện thi | TKU E-Learning',
    description:
      'Khám phá toàn bộ khóa học Hóa học lớp 10, lớp 11, lớp 12 và chuyên đề luyện thi THPT Quốc gia, ĐGNL kèm bài học thử miễn phí tại TKU.',
    keywords:
      'khóa học hóa học online, khóa học hóa lớp 10, hóa lớp 11, hóa lớp 12, luyện thi THPT Hóa học',
    breadcrumbName: 'Khóa học',
    h1: 'Danh mục Khóa học Hóa học Trực tuyến TKU',
    intro:
      'Hệ thống khóa học Hóa học được thiết kế khoa học theo từng khối lớp 10, 11, 12 và lộ trình luyện thi THPT Quốc gia 9+, hỗ trợ xem thử bài giảng đầu tiên miễn phí.',
    highlights: [
      'Chương trình Hóa học Lớp 10, Lớp 11, Lớp 12 bám sát SGK GDPT mới',
      'Chuyên đề Tổng ôn & Luyện đề thi THPT Quốc gia, Đánh giá năng lực',
      'Kích hoạt nhanh bằng mã Key học viên và cấp chứng chỉ QR khi hoàn thành',
    ],
  },
  {
    path: '/courses/category/10',
    title: 'Chương trình Hóa học Lớp 10 — Khóa học Online | TKU E-Learning',
    description:
      'Tổng hợp khóa học Hóa học Lớp 10 bám sát chương trình GDPT mới: Cấu tạo nguyên tử, Bảng tuần hoàn, Liên kết hóa học và Phản ứng oxi hóa khử.',
    keywords: 'hóa học lớp 10 online, khóa học hóa 10, bài giảng hóa 10 GDPT mới, NDK hóa 10',
    breadcrumbName: 'Hóa học Lớp 10',
    h1: 'Chương trình Hóa học Lớp 10 — Nền tảng vững chắc từ gốc',
    intro:
      'Khóa học Hóa học Lớp 10 giúp học sinh nắm chắc nền tảng cấu tạo chất, quy luật tuần hoàn và tư duy giải nhanh bài tập ngay từ đầu cấp THPT.',
    highlights: [
      'Phân tích trực quan cấu tạo nguyên tử, liên kết hóa học và nhiệt hóa học',
      'Hệ thống bài tập tự luyện chuẩn 4 mức độ từ cơ bản đến nâng cao',
      'Tài liệu PDF tóm tắt lý thuyết trọng tâm dễ nhớ cho từng chương',
    ],
  },
  {
    path: '/courses/category/11',
    title: 'Chương trình Hóa học Lớp 11 — Khóa học Online | TKU E-Learning',
    description:
      'Khóa học Hóa học Lớp 11 chuyên sâu Cân bằng hóa học, Nitơ - Lưu huỳnh và Đại cương Hóa học Hữu cơ cùng video bài giảng HD tại TKU.',
    keywords: 'hóa học lớp 11 online, khóa học hóa 11, hóa hữu cơ lớp 11, NDK hóa 11',
    breadcrumbName: 'Hóa học Lớp 11',
    h1: 'Chương trình Hóa học Lớp 11 — Bứt phá tư duy Hóa Vô cơ & Hữu cơ',
    intro:
      'Khóa học Hóa học Lớp 11 kết nối mạch kiến thức trọng tâm giữa cân bằng hóa học, hợp chất vô cơ và nền tảng Hóa học Hữu cơ lớp 11.',
    highlights: [
      'Làm chủ các chuyên đề Cân bằng hóa học, Nitrogen, Sulfur và Hydrocarbon',
      'Phương pháp suy luận danh pháp, đồng phân và cơ chế phản ứng hữu cơ',
      'Ngân hàng câu hỏi phân hóa sát đề kiểm tra giữa kỳ và cuối kỳ',
    ],
  },
  {
    path: '/courses/category/12',
    title: 'Chương trình Hóa học Lớp 12 — Luyện thi THPT | TKU E-Learning',
    description:
      'Khóa học Hóa học Lớp 12 đầy đủ Ester - Lipid, Carbohydrate, Polymer, Pin điện hóa và Đại cương Kim loại bám sát cấu trúc thi THPT Quốc gia.',
    keywords: 'hóa học lớp 12 online, khóa học hóa 12, ester lipid, kim loại, ôn thi hóa 12',
    breadcrumbName: 'Hóa học Lớp 12',
    h1: 'Chương trình Hóa học Lớp 12 — Chinh phục điểm cao kỳ thi THPT',
    intro:
      'Hệ thống bài giảng Hóa học Lớp 12 giúp học sinh hệ thống hóa trọn vẹn chuyên đề Hữu cơ, Điện hóa học, Kim loại và bài toán vận dụng cao.',
    highlights: [
      'Tổng hợp đầy đủ Ester - Lipid, Carbohydrate, Amine - Amino acid - Peptide',
      'Kỹ thuật giải nhanh bài tập kim loại, điện phân và thí nghiệm thực hành',
      'Kho đề thi thử chuẩn cấu trúc Bộ GD&ĐT với chấm điểm tự động',
    ],
  },
  {
    path: '/courses/category/exam',
    title: 'Luyện thi THPT Quốc Gia & Đánh giá năng lực Hóa học | TKU E-Learning',
    description:
      'Khóa tổng ôn và luyện đề thi thử THPT Quốc gia, ĐGNL môn Hóa học với phân tích điểm yếu, kho câu làm sai và giải thích chi tiết.',
    keywords: 'luyện thi THPT Hóa học, đề thi thử hóa học, đánh giá năng lực hóa, tổng ôn hóa 9+',
    breadcrumbName: 'Luyện thi THPT & ĐGNL',
    h1: 'Khóa Tổng ôn & Luyện thi THPT Quốc gia, Đánh giá năng lực Hóa học',
    intro:
      'Rèn luyện tốc độ và bản lĩnh phòng thi qua hệ thống đề thi thử có đếm ngược thời gian, giải thích chi tiết từng câu hỏi và lưu vết câu sai để ôn lại.',
    highlights: [
      'Bao phủ đủ các dạng câu hỏi: Trắc nghiệm, Đúng/Sai, Trả lời ngắn',
      'Lưu nháp tự động khi làm bài và phân tích điểm yếu cá nhân',
      'Phù hợp học sinh đặt mục tiêu 8+ và 9+ kỳ thi THPT Quốc gia & ĐGNL',
    ],
  },
  {
    path: '/courses/category/other',
    title: 'Chuyên đề bồi dưỡng & Kỹ năng học thuật Hóa học | TKU E-Learning',
    description:
      'Các khóa chuyên đề mở rộng, phương pháp giải nhanh và bồi dưỡng tư duy Hóa học dành cho học sinh yêu thích bộ môn Hóa học tại TKU.',
    keywords: 'chuyên đề bồi dưỡng hóa học, kỹ năng giải nhanh hóa học, TKU Chemistry Center',
    breadcrumbName: 'Chuyên đề mở rộng',
    h1: 'Chuyên đề Bồi dưỡng & Kỹ năng Học thuật Hóa học TKU',
    intro:
      'Khám phá các chuyên đề bổ trợ phương pháp bảo toàn, kỹ thuật xử lý số liệu thực nghiệm và tư duy hóa học hiện đại.',
    highlights: [
      'Phương pháp bảo toàn nguyên tố, bảo toàn electron và quy đổi nâng cao',
      'Tài liệu chuyên đề chọn lọc hỗ trợ tự học và thi học sinh giỏi',
      'Trao đổi bài tập trực tiếp cùng giảng viên và trợ lý AI 24/7',
    ],
  },
  {
    path: '/lessons',
    title: 'Kho Bài giảng Video & Tài liệu Hóa học | TKU E-Learning',
    description:
      'Tra cứu nhanh kho bài giảng video Hóa học chất lượng HD kèm tài liệu PDF và đánh dấu tiến độ học tập theo từng chuyên đề trên TKU E-Learning.',
    keywords: 'kho bài giảng hóa học, video bài giảng hóa học, tài liệu PDF hóa học, TKU lessons',
    breadcrumbName: 'Bài giảng',
    h1: 'Kho Bài giảng Video HD & Tài liệu Hóa học Trực tuyến',
    intro:
      'Tìm kiếm và học nhanh theo từng bài giảng chuyên đề Hóa học Lớp 10, 11, 12 kèm ghi chú cá nhân, tài liệu PDF và thẻ ôn tập Flashcards.',
    highlights: [
      'Lọc nhanh bài giảng theo khối lớp, khóa học và từ khóa chuyên đề',
      'Theo dõi phần trăm hoàn thành và tiếp tục học đúng giây đang xem dở',
      'Ôn luyện công thức Hóa học với thẻ ghi nhớ Flashcards tích hợp',
    ],
  },
  {
    path: '/roadmap',
    title: 'Lộ trình Học tập Hóa học Chuẩn Mục tiêu 9+ | TKU E-Learning',
    description:
      'Lộ trình học Hóa học bài bản từng giai đoạn từ mất gốc đến 9+ cho học sinh lớp 10, 11, 12 và thí sinh ôn thi THPT Quốc gia, ĐGNL.',
    keywords: 'lộ trình học hóa học, lộ trình ôn thi hóa THPT, tự học hóa mất gốc đến 9+',
    breadcrumbName: 'Lộ trình',
    h1: 'Lộ trình Học tập & Ôn thi Hóa học Bài bản tại TKU',
    intro:
      'Định hướng từng chặng học tập rõ ràng từ xây dựng nền tảng, tổng ôn chuyên đề đến luyện đề thực chiến theo mục tiêu điểm số của từng học viên.',
    highlights: [
      'Lộ trình phân chia theo từng khối lớp và mục tiêu điểm số 7+ / 8+ / 9+',
      'Kết hợp xen kẽ bài giảng lý thuyết, bài tập củng cố và đề thi đánh giá',
      'Theo dõi tiến độ thực tế và chuỗi ngày học tập (Streak) hàng tuần',
    ],
  },
  {
    path: '/qa',
    title: 'Hỏi đáp Học tập & Thảo luận Hóa học | TKU E-Learning',
    description:
      'Khu vực Hỏi đáp Hóa học trực tuyến nơi học sinh trao đổi bài tập, phương trình phản ứng và nhận giải đáp nhanh từ giảng viên TKU.',
    keywords: 'hỏi đáp hóa học, giải đáp bài tập hóa học online, cộng đồng học hóa TKU',
    breadcrumbName: 'Hỏi đáp',
    h1: 'Cộng đồng Hỏi đáp & Thảo luận Bài tập Hóa học TKU',
    intro:
      'Đặt câu hỏi về bài giảng, công thức hay bài tập Hóa học khó và nhận phản hồi trực tiếp từ giảng viên cùng cộng đồng học viên TKU.',
    highlights: [
      'Hỗ trợ gõ công thức Hóa học, Toán học hiển thị sắc nét bằng LaTeX/KaTeX',
      'Ghim giải đáp trọng tâm và nhận thông báo ngay khi có phản hồi mới',
      'Gắn mốc thời gian bài giảng giúp giảng viên xem đúng đoạn bạn đang thắc mắc',
    ],
  },
  {
    path: '/support',
    title: 'Trung tâm Hỗ trợ & Hướng dẫn Kích hoạt Key | TKU E-Learning',
    description:
      'Giải đáp thắc mắc thường gặp về cách kích hoạt khóa học bằng mã Key, xem bài giảng, thi trực tuyến và bảo mật tài khoản tại TKU E-Learning.',
    keywords: 'hỗ trợ TKU E-Learning, hướng dẫn kích hoạt mã key, FAQ TKU Chemistry',
    breadcrumbName: 'Hỗ trợ',
    h1: 'Trung tâm Hỗ trợ Học viên & Câu hỏi Thường gặp (FAQ)',
    intro:
      'Hướng dẫn chi tiết cách đăng ký tài khoản, kích hoạt khóa học bằng mã Key 16 ký tự, sử dụng phòng học trực tuyến và bảo vệ tài khoản học tập.',
    highlights: [
      'Hướng dẫn từng bước nhập mã kích hoạt khóa học nhanh chóng',
      'Giải đáp quy định 2 thiết bị đăng nhập đồng thời và xác thực OTP',
      'Mẹo sử dụng tối ưu ghi chú bài học, Flashcards và phòng thi thử',
    ],
  },
  {
    path: '/privacy',
    title: 'Chính sách Bảo mật & Quyền riêng tư Học viên | TKU E-Learning',
    description:
      'Cam kết minh bạch về bảo mật tài khoản, dữ liệu học tập, đăng nhập Google OAuth, mã OTP thiết bị mới và bản quyền bài giảng trên TKU E-Learning.',
    keywords: 'chính sách bảo mật TKU, bảo mật thông tin học viên, quyền riêng tư TKU E-Learning',
    breadcrumbName: 'Chính sách bảo mật',
    h1: 'Chính sách Bảo mật Thông tin & Quyền riêng tư Học viên TKU',
    intro:
      'TKU Chemistry Center cam kết bảo vệ dữ liệu cá nhân, tiến độ học tập, không chia sẻ thông tin cho bên thứ ba và đảm bảo an toàn đăng nhập 2 lớp.',
    highlights: [
      'Mã hóa đường truyền HTTPS/TLS và băm mật khẩu một chiều an toàn',
      'Bảo vệ tài khoản qua OTP email khi phát hiện đăng nhập trên thiết bị mới',
      'Cam kết không bán hoặc chia sẻ dữ liệu học viên cho mục đích quảng cáo',
    ],
  },
  {
    path: '/verify-certificate',
    title: 'Tra cứu & Xác thực Chứng chỉ Hoàn thành Khóa học | TKU E-Learning',
    description:
      'Cổng tra cứu và xác thực tính hợp lệ của chứng chỉ hoàn thành khóa học Hóa học bằng mã chứng chỉ hoặc mã QR tại TKU Chemistry Center.',
    keywords: 'xác thực chứng chỉ TKU, tra cứu chứng chỉ khóa học, TKU certificate verification',
    breadcrumbName: 'Tra cứu chứng chỉ',
    h1: 'Tra cứu & Xác thực Chứng chỉ Khóa học TKU Chemistry Center',
    intro:
      'Nhập mã chứng chỉ hoặc quét mã QR để kiểm tra thông tin học viên, tên khóa học, kết quả hoàn thành và ngày cấp chính thức từ TKU E-Learning.',
    highlights: [
      'Xác thực công khai trực tuyến nhanh chóng bằng mã định danh duy nhất',
      'Hiển thị minh bạch tên học viên, khóa học và thời gian hoàn thành',
      'Hỗ trợ quét mã QR in trực tiếp trên bản chứng chỉ học viên',
    ],
  },
];

const PUBLIC_SEO_BY_PATH = new Map<string, PublicSeoPageMeta>(
  PUBLIC_SEO_PAGES.map((page) => [page.path, page]),
);

export function getPublicSeoMeta(normalizedPath: string): PublicSeoPageMeta | undefined {
  return PUBLIC_SEO_BY_PATH.get(normalizedPath);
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

  return {
    '@context': 'https://schema.org',
    '@graph': [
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
    ],
  };
}
