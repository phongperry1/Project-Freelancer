export interface TeacherEvaluationAuthor {
  id: string;
  fullName: string;
  avatarUrl: string | null;
}

export interface TeacherEvaluationItem {
  id: string;
  content: string;
  createdAt: string;
  updatedAt?: string;
  teacher: TeacherEvaluationAuthor;
}

const DEFAULT_AUTHOR: TeacherEvaluationAuthor = {
  id: 'lecturer',
  fullName: 'Giảng viên phụ trách',
  avatarUrl: null,
};

const isValidEvaluationItem = (value: unknown): value is TeacherEvaluationItem => {
  if (!value || typeof value !== 'object') return false;
  const item = value as Partial<TeacherEvaluationItem>;
  return (
    typeof item.id === 'string' &&
    typeof item.content === 'string' &&
    item.content.trim().length > 0 &&
    typeof item.createdAt === 'string' &&
    Boolean(item.teacher) &&
    typeof item.teacher?.fullName === 'string'
  );
};

/**
 * Parses `CourseEnrollment.teacherNote` (supporting both structured JSON timeline
 * and legacy plain-text notes) sorted newest-first.
 */
export function parseTeacherEvaluations(
  rawNote?: string | null,
  fallbackTeacher?: TeacherEvaluationAuthor | null,
  fallbackDate?: Date | string | null,
): TeacherEvaluationItem[] {
  const trimmed = (rawNote || '').trim();
  if (!trimmed) return [];

  if (trimmed.startsWith('[')) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed
          .filter(isValidEvaluationItem)
          .sort(
            (a, b) =>
              new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
          );
      }
    } catch {
      // Fall through to legacy plain-text handling
    }
  }

  const author = fallbackTeacher
    ? {
        id: fallbackTeacher.id,
        fullName: fallbackTeacher.fullName,
        avatarUrl: fallbackTeacher.avatarUrl ?? null,
      }
    : DEFAULT_AUTHOR;

  const isoDate =
    fallbackDate instanceof Date
      ? fallbackDate.toISOString()
      : typeof fallbackDate === 'string' && fallbackDate.trim()
        ? fallbackDate
        : new Date().toISOString();

  return [
    {
      id: 'legacy-note',
      content: trimmed,
      createdAt: isoDate,
      teacher: author,
    },
  ];
}

export function serializeTeacherEvaluations(
  items: TeacherEvaluationItem[],
): string | null {
  if (!items || items.length === 0) return null;
  const sorted = [...items].sort(
    (a, b) =>
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
  return JSON.stringify(sorted);
}

/**
 * Formats structured or legacy `teacherNote` into human-readable plain text for CSV exports.
 */
export function formatTeacherEvaluationsPlainText(rawNote?: string | null): string {
  const items = parseTeacherEvaluations(rawNote);
  if (items.length === 0) return '';
  if (items.length === 1) return items[0].content;
  return items.map((item) => item.content).join(' | ');
}
