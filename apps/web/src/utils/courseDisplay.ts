import type { GradeLevel } from '../types/course.types';

export type CourseGradeKey = Exclude<GradeLevel, 'all'> | string | null | undefined;

export type NormalizedCourseGrade = '10' | '11' | '12' | 'exam' | 'other';

const COURSE_GRADE_META: Record<
  NormalizedCourseGrade,
  { shortLabel: string; courseLabel: string }
> = {
  '10': { shortLabel: 'Lớp 10', courseLabel: 'Hóa 10' },
  '11': { shortLabel: 'Lớp 11', courseLabel: 'Hóa 11' },
  '12': { shortLabel: 'Lớp 12', courseLabel: 'Hóa 12' },
  exam: { shortLabel: 'Luyện thi THPT', courseLabel: 'Luyện thi THPT' },
  other: { shortLabel: 'Chuyên đề', courseLabel: 'Chuyên đề' },
};

const LESSON_PREFIX_RE = /^bài\s*\d+\s*[:.-]/i;
const CHAPTER_PREFIX_RE = /^chương\s*\d+\s*[:.-]/i;

export function normalizeCourseGrade(grade?: CourseGradeKey): NormalizedCourseGrade {
  switch (grade) {
    case '10':
    case '11':
    case '12':
    case 'exam':
      return grade;
    default:
      return 'other';
  }
}

const EXAM_GRADE_KEYWORDS = [
  'thpt',
  'đại học',
  'luyện thi',
  'quốc gia',
  'đgnl',
  'tsa',
];

export function inferCourseGrade(
  explicitGrade?: CourseGradeKey,
  fallbackText?: string | null,
): NormalizedCourseGrade {
  const explicit = normalizeCourseGrade(explicitGrade);
  if (explicit !== 'other') {
    return explicit;
  }

  const text = (fallbackText || '').toLowerCase();
  if (!text) return 'other';

  if (EXAM_GRADE_KEYWORDS.some((kw) => text.includes(kw))) {
    return 'exam';
  }
  if (/\b(lớp\s*12|hóa\s*12|12)\b/i.test(text)) {
    return '12';
  }
  if (/\b(lớp\s*11|hóa\s*11|11)\b/i.test(text)) {
    return '11';
  }
  if (/\b(lớp\s*10|hóa\s*10|10)\b/i.test(text)) {
    return '10';
  }
  return 'other';
}

export function getCourseGradeLabel(
  grade?: CourseGradeKey,
  style: 'short' | 'course' = 'short',
): string {
  const key = normalizeCourseGrade(grade);
  return style === 'course'
    ? COURSE_GRADE_META[key].courseLabel
    : COURSE_GRADE_META[key].shortLabel;
}

export function hasLessonOrderPrefix(title: string): boolean {
  return LESSON_PREFIX_RE.test(title.trim());
}

export function formatLessonDisplayTitle(
  title: string,
  sortOrder?: number | null,
): string {
  const trimmed = title.trim();
  if (!sortOrder || sortOrder <= 0 || hasLessonOrderPrefix(trimmed)) {
    return trimmed;
  }
  return `Bài ${sortOrder}: ${trimmed}`;
}

export function formatChapterDisplayTitle(
  title: string,
  chapterOrder?: number | null,
): string {
  const trimmed = title.trim();
  if (!chapterOrder || chapterOrder <= 0 || CHAPTER_PREFIX_RE.test(trimmed)) {
    return trimmed;
  }
  return `Chương ${chapterOrder}: ${trimmed}`;
}

export function isStudentCourseEnrolled(params: {
  courseId: string;
  isEnrolled?: boolean | null;
  isAuthenticated: boolean;
  user?: { id?: string; role?: string } | null;
}): boolean {
  const { courseId, isEnrolled, isAuthenticated, user } = params;
  if (!isAuthenticated || !user) return false;
  if (user.role === 'TEACHER' || user.role === 'ADMIN') return false;
  if (isEnrolled) return true;

  if (typeof window !== 'undefined' && user.id) {
    return localStorage.getItem(`tku_enrolled_${user.id}_${courseId}`) === 'true';
  }

  return false;
}
