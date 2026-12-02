import { Prisma } from '../generated/prisma/client.js';

/**
 * Shared Prisma query fragment for ordered lesson attachments.
 * Reused across Lecturer, Course (Student), and Admin services.
 */
export const LESSON_ATTACHMENTS_QUERY = {
  orderBy: { sortOrder: 'asc' },
  select: {
    id: true,
    title: true,
    fileUrl: true,
    fileType: true,
    fileSize: true,
    sortOrder: true,
  },
} satisfies Prisma.LessonAttachmentFindManyArgs;
