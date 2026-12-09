import type { FooterColumn, NavItem } from '../types/nav.types';

export const MAIN_NAV_ITEMS: NavItem[] = [
  { id: 'nav-home', label: 'Trang chủ', href: '/' },
  { id: 'nav-about', label: 'Giới thiệu', href: '/about' },
  {
    id: 'nav-learning',
    label: 'Học tập',
    href: '/courses',
    children: [
      {
        id: 'nav-courses',
        label: 'Khóa học',
        href: '/courses',
        description: 'Khóa học Hóa học lớp 10, 11, 12 & luyện thi',
        icon: 'courses',
      },
      {
        id: 'nav-lessons',
        label: 'Bài giảng',
        href: '/lessons',
        description: 'Kho video bài giảng HD và tài liệu PDF trọng tâm',
        icon: 'lessons',
      },
      {
        id: 'nav-roadmap',
        label: 'Lộ trình học',
        href: '/roadmap',
        description: 'Định hướng ôn tập bài bản theo từng mục tiêu',
        icon: 'roadmap',
      },
      {
        id: 'nav-my-courses',
        label: 'Khóa học của tôi',
        href: '/my-courses',
        description: 'Tiếp tục các khóa học bạn đã kích hoạt',
        icon: 'my-courses',
        requiresStudent: true,
      },
    ],
  },
  { id: 'nav-qa', label: 'Hỏi đáp', href: '/qa' },
  { id: 'nav-support', label: 'Hỗ trợ', href: '/support' },
  { id: 'nav-privacy', label: 'Chính sách bảo mật', href: '/privacy' },
];

export const FOOTER_COLUMNS: FooterColumn[] = [
  {
    title: 'Khóa học Hóa học',
    links: [
      { label: 'Tất cả khóa học', href: '/courses' },
      { label: 'Chương trình Lớp 10', href: '/courses/category/10' },
      { label: 'Chương trình Lớp 11', href: '/courses/category/11' },
      { label: 'Chương trình Lớp 12', href: '/courses/category/12' },
      { label: 'Luyện thi THPT & ĐGNL', href: '/courses/category/exam' },
    ],
  },
  {
    title: 'Không gian học tập',
    links: [
      { label: 'Giới thiệu nền tảng', href: '/about' },
      { label: 'Kho bài giảng video', href: '/lessons' },
      { label: 'Lộ trình học tập', href: '/roadmap' },
      { label: 'Cộng đồng Hỏi đáp', href: '/qa' },
      { label: 'Tra cứu chứng chỉ', href: '/verify-certificate' },
    ],
  },
  {
    title: 'Hỗ trợ & Tài khoản',
    links: [
      { label: 'Trung tâm Hỗ trợ & FAQ', href: '/support' },
      { label: 'Chính sách bảo mật', href: '/privacy' },
      { label: 'Điều khoản sử dụng', href: '/terms' },
      { label: 'Khóa học của tôi', href: '/my-courses' },
      { label: 'Đăng nhập tài khoản', href: '/login' },
      { label: 'Đăng ký học viên mới', href: '/register' },
    ],
  },
];
