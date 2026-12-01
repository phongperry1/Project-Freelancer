export type LessonAttachmentFileType = 'pdf' | 'slide' | 'doc' | 'archive' | 'link';

export interface LessonAttachmentRecord {
  id: string;
  title: string;
  fileUrl: string;
  fileType: LessonAttachmentFileType;
  fileSize?: number | null;
  sortOrder?: number;
}

export interface ParsedLessonAttachmentItem {
  id: string;
  title: string;
  url: string;
  type: LessonAttachmentFileType;
  fileSize?: number | null;
  sizeStr?: string;
}

const ATTACHMENT_TYPE_RULES: ReadonlyArray<{
  type: LessonAttachmentFileType;
  keywords: readonly string[];
}> = [
  { type: 'pdf', keywords: ['.pdf', '/pdf'] },
  {
    type: 'slide',
    keywords: ['.ppt', '.pptx', 'presentation', 'slideshare', 'canva.com'],
  },
  {
    type: 'doc',
    keywords: [
      '.doc',
      '.docx',
      '.xls',
      '.xlsx',
      '.csv',
      '.txt',
      'docs.google.com',
      'drive.google.com',
      'spreadsheets',
    ],
  },
  { type: 'archive', keywords: ['.zip', '.rar', '.7z', '.tar', '.gz'] },
];

const MEDIA_OR_VIDEO_EXT_RE = /\.(png|jpe?g|gif|webp|svg|mp4|webm|mov)($|\?)/i;
const VIDEO_HOST_RE = /youtube\.com|youtu\.be|vimeo\.com/i;
const WEB_PAGE_HOST_RE = /(?:docs|drive)\.google\.com|slideshare\.net|canva\.com|youtube\.com|youtu\.be|vimeo\.com/i;
const MARKDOWN_LINK_RE = /\[([^\]]+)\]\(((?:https?:\/\/|\/)[^\s)]+)\)/g;
const DIRECT_FILE_URL_RE = /(https?:\/\/[^\s<>"'()]+\.(?:pdf|pptx?|docx?|xlsx?|csv|txt|zip|rar|7z)(?:\?[^\s<>"'()]*)?)/gi;
const GOOGLE_DRIVE_URL_RE = /(https?:\/\/(?:docs|drive)\.google\.com\/[^\s<>"'()]+)/gi;

const MIME_TO_EXTENSION: Record<string, string> = {
  'application/pdf': 'pdf',
  'application/msword': 'doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'application/vnd.ms-powerpoint': 'ppt',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'pptx',
  'application/vnd.ms-excel': 'xls',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
  'text/csv': 'csv',
  'text/plain': 'txt',
  'application/zip': 'zip',
  'application/x-zip-compressed': 'zip',
  'application/x-rar-compressed': 'rar',
  'application/vnd.rar': 'rar',
  'application/x-7z-compressed': '7z',
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

const extractExtension = (raw: string): string | null => {
  const withoutQuery = raw.split('#')[0].split('?')[0].trim();
  const lastSegment = withoutQuery.split('/').pop() || '';
  const match = lastSegment.match(/\.([a-z0-9]{1,8})$/i);
  return match ? match[1].toLowerCase() : null;
};

export const getAttachmentExtension = (url: string, title?: string): string | null => {
  return extractExtension(url) || (title ? extractExtension(title) : null);
};

export const isDatabaseAttachmentId = (id?: string | null): boolean =>
  Boolean(id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id));

export const isWebPageAttachmentUrl = (url: string, type?: LessonAttachmentFileType): boolean => {
  if (WEB_PAGE_HOST_RE.test(url)) return true;
  if (type === 'link' && !extractExtension(url)) return true;
  return false;
};

export const resolveAttachmentDownloadName = (
  title: string,
  url: string,
  contentType?: string | null,
): string => {
  const sanitizedBase = (title || 'tai_lieu_bai_hoc').trim().replace(/[\\/:*?"<>|]/g, '_') || 'tai_lieu_bai_hoc';
  const urlExt = extractExtension(url);
  const titleExt = extractExtension(sanitizedBase);
  const cleanMime = (contentType || '').split(';')[0].trim().toLowerCase();
  const mimeExt = MIME_TO_EXTENSION[cleanMime] || null;
  const targetExt = urlExt || titleExt || mimeExt;

  if (!targetExt) {
    return sanitizedBase;
  }
  if (sanitizedBase.toLowerCase().endsWith(`.${targetExt}`)) {
    return sanitizedBase;
  }
  return `${sanitizedBase}.${targetExt}`;
};

export const inferAttachmentType = (
  url: string,
  filename?: string,
): LessonAttachmentFileType => {
  const target = `${filename || ''} ${url}`.toLowerCase();
  for (const rule of ATTACHMENT_TYPE_RULES) {
    if (rule.keywords.some((kw) => target.includes(kw))) {
      return rule.type;
    }
  }
  return 'link';
};

export const formatAttachmentSize = (bytes?: number | null): string | null => {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes < 0) {
    return null;
  }
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${parseFloat((bytes / Math.pow(1024, index)).toFixed(1))} ${units[index]}`;
};

export const parseAttachmentsFromContent = (
  rawContent?: string | null,
  options: { includeDirectUrls?: boolean; idPrefix?: string } = {},
): { notes: string; attachments: ParsedLessonAttachmentItem[] } => {
  if (!rawContent) return { notes: '', attachments: [] };

  const idPrefix = options.idPrefix || 'att_md';
  const attachments: ParsedLessonAttachmentItem[] = [];
  const seenUrls = new Set<string>();

  const pushUnique = (id: string, title: string, url: string, type?: LessonAttachmentFileType) => {
    const cleanUrl = url.trim();
    if (!cleanUrl || seenUrls.has(cleanUrl)) return;
    seenUrls.add(cleanUrl);
    const resolvedTitle = title.trim() || 'Tài liệu học tập';
    attachments.push({
      id,
      title: resolvedTitle,
      url: cleanUrl,
      type: type ?? inferAttachmentType(cleanUrl, resolvedTitle),
    });
  };

  // 1. Markdown links: [Title](url), excluding embedded images/videos
  MARKDOWN_LINK_RE.lastIndex = 0;
  let mdMatch: RegExpExecArray | null;
  while ((mdMatch = MARKDOWN_LINK_RE.exec(rawContent)) !== null) {
    if (mdMatch.index > 0 && rawContent[mdMatch.index - 1] === '!') continue;
    const rawTitle = mdMatch[1].trim();
    const rawUrl = mdMatch[2].trim();
    if (MEDIA_OR_VIDEO_EXT_RE.test(rawUrl) || VIDEO_HOST_RE.test(rawUrl)) continue;
    pushUnique(`${idPrefix}_${attachments.length}_${rawUrl.slice(-8)}`, rawTitle, rawUrl);
  }

  if (options.includeDirectUrls) {
    // 2. Direct document/archive URLs
    DIRECT_FILE_URL_RE.lastIndex = 0;
    let urlMatch: RegExpExecArray | null;
    while ((urlMatch = DIRECT_FILE_URL_RE.exec(rawContent)) !== null) {
      const rawUrl = urlMatch[1].trim();
      const fileName = rawUrl.split('/').pop()?.split('?')[0] || 'Tài liệu bài học';
      let decodedTitle = fileName;
      try {
        decodedTitle = decodeURIComponent(fileName);
      } catch {
        // Keep raw filename if malformed percent-encoding
      }
      pushUnique(`att_file_${attachments.length}_${rawUrl.slice(-8)}`, decodedTitle, rawUrl);
    }

    // 3. Google Drive / Docs / Slides URLs
    GOOGLE_DRIVE_URL_RE.lastIndex = 0;
    let driveMatch: RegExpExecArray | null;
    while ((driveMatch = GOOGLE_DRIVE_URL_RE.exec(rawContent)) !== null) {
      const rawUrl = driveMatch[1].trim();
      let title = 'Tài liệu bài giảng (Google Drive)';
      let type: LessonAttachmentFileType = 'doc';
      if (rawUrl.includes('presentation')) {
        title = 'Slide bài giảng (Google Slides)';
        type = 'slide';
      } else if (rawUrl.includes('document')) {
        title = 'Văn bản bài học (Google Docs)';
      } else if (rawUrl.includes('spreadsheets')) {
        title = 'Bảng tính thực hành (Google Sheets)';
      }
      pushUnique(`att_drive_${attachments.length}_${rawUrl.slice(-8)}`, title, rawUrl, type);
    }
  }

  // Strip legacy attachment headings & bullet links from plain lecture notes
  const cleanedNotes = rawContent
    .replace(/###\s*(?:📁)?\s*Tài liệu & Slide đính kèm:?/gi, '')
    .replace(/###\s*(?:📁)?\s*Tài liệu đính kèm:?/gi, '')
    .split('\n')
    .filter((line) => !/^[-*]\s*\[([^\]]+)\]\(((?:https?:\/\/|\/)[^\s)]+)\)$/.test(line.trim()))
    .join('\n')
    .trim();

  return { notes: cleanedNotes, attachments };
};

export const mergeLessonAttachments = (
  structuredAttachments: readonly LessonAttachmentRecord[] | undefined,
  legacyAttachments: readonly ParsedLessonAttachmentItem[],
): ParsedLessonAttachmentItem[] => {
  const mappedDb: ParsedLessonAttachmentItem[] = (structuredAttachments ?? []).map((att) => {
    const sizeLabel = formatAttachmentSize(att.fileSize);
    return {
      id: att.id,
      title: att.title,
      url: att.fileUrl,
      type: att.fileType || inferAttachmentType(att.fileUrl, att.title),
      fileSize: att.fileSize ?? null,
      ...(sizeLabel ? { sizeStr: sizeLabel } : {}),
    };
  });

  if (mappedDb.length === 0) {
    return [...legacyAttachments];
  }

  const seenUrls = new Set(mappedDb.map((att) => att.url.trim()));
  return [
    ...mappedDb,
    ...legacyAttachments.filter((att) => !seenUrls.has(att.url.trim())),
  ];
};
