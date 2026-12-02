import path from 'node:path';
import { BadRequestException } from '@nestjs/common';

export interface UploadedFileLike {
  originalname?: string;
  mimetype?: string;
  size?: number;
  buffer?: Buffer;
}

const DANGEROUS_EXTENSIONS = new Set([
  '.html',
  '.htm',
  '.xhtml',
  '.svg',
  '.svgz',
  '.xml',
  '.js',
  '.mjs',
  '.cjs',
  '.jsx',
  '.ts',
  '.tsx',
  '.php',
  '.phtml',
  '.jsp',
  '.asp',
  '.aspx',
  '.exe',
  '.msi',
  '.bat',
  '.cmd',
  '.sh',
  '.ps1',
  '.vbs',
  '.dll',
  '.scr',
]);

const IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif']);
const DOCUMENT_EXTENSIONS = new Set([
  '.pdf',
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
  '.ppt',
  '.pptx',
  '.txt',
  '.csv',
  '.zip',
  '.rar',
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
]);
const VIDEO_EXTENSIONS = new Set(['.mp4', '.webm', '.ogg', '.mov', '.avi', '.mkv']);

function hasBytes(buf: Buffer, offset: number, expected: number[]): boolean {
  if (buf.length < offset + expected.length) return false;
  return expected.every((byte, idx) => buf[offset + idx] === byte);
}

function hasAscii(buf: Buffer, offset: number, text: string): boolean {
  if (buf.length < offset + text.length) return false;
  return buf.subarray(offset, offset + text.length).toString('ascii') === text;
}

export function detectMagicKind(buffer: Buffer): 'jpeg' | 'png' | 'gif' | 'webp' | 'pdf' | 'zip' | 'ole2' | 'rar' | 'mp4' | 'ebml' | 'ogg' | 'avi' | 'text' | 'unknown' {
  if (!buffer || buffer.length === 0) return 'unknown';
  if (hasBytes(buffer, 0, [0xff, 0xd8, 0xff])) return 'jpeg';
  if (hasBytes(buffer, 0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'png';
  if (hasAscii(buffer, 0, 'GIF87a') || hasAscii(buffer, 0, 'GIF89a')) return 'gif';
  if (hasAscii(buffer, 0, 'RIFF') && hasAscii(buffer, 8, 'WEBP')) return 'webp';
  if (hasAscii(buffer, 0, '%PDF-')) return 'pdf';
  if (hasBytes(buffer, 0, [0x50, 0x4b, 0x03, 0x04])) return 'zip';
  if (hasBytes(buffer, 0, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])) return 'ole2';
  if (hasAscii(buffer, 0, 'Rar!')) return 'rar';
  if (hasAscii(buffer, 4, 'ftyp')) return 'mp4';
  if (hasBytes(buffer, 0, [0x1a, 0x45, 0xdf, 0xa3])) return 'ebml';
  if (hasAscii(buffer, 0, 'OggS')) return 'ogg';
  if (hasAscii(buffer, 0, 'RIFF') && hasAscii(buffer, 8, 'AVI ')) return 'avi';

  // Plain text heuristic (no NUL bytes, printable UTF-8)
  const sample = buffer.subarray(0, Math.min(buffer.length, 4096));
  if (!sample.includes(0x00)) {
    const snippet = sample.toString('utf8');
    if (!snippet.includes('\uFFFD')) {
      return 'text';
    }
  }
  return 'unknown';
}

function assertSafeExtension(originalname?: string): string {
  const ext = path.extname((originalname || '').trim().toLowerCase());
  if (ext && DANGEROUS_EXTENSIONS.has(ext)) {
    throw new BadRequestException(
      `Định dạng tệp "${ext}" bị chặn vì lý do bảo mật.`,
    );
  }
  return ext;
}

type MagicKind = ReturnType<typeof detectMagicKind>;

const IMAGE_MIME_TO_MAGIC: Record<string, MagicKind> = {
  'image/jpeg': 'jpeg',
  'image/png': 'png',
  'image/gif': 'gif',
  'image/webp': 'webp',
};

const VIDEO_MIME_TO_MAGIC: Record<string, MagicKind> = {
  'video/mp4': 'mp4',
  'video/quicktime': 'mp4',
  'video/webm': 'ebml',
  'video/x-matroska': 'ebml',
  'video/ogg': 'ogg',
  'video/x-msvideo': 'avi',
};

const DOCUMENT_EXT_MAGIC: Record<string, MagicKind[]> = {
  '.pdf': ['pdf'],
  '.docx': ['zip'],
  '.xlsx': ['zip'],
  '.pptx': ['zip'],
  '.zip': ['zip'],
  '.doc': ['ole2', 'zip'],
  '.xls': ['ole2', 'zip'],
  '.ppt': ['ole2', 'zip'],
  '.rar': ['rar'],
  '.jpg': ['jpeg'],
  '.jpeg': ['jpeg'],
  '.png': ['png'],
  '.webp': ['webp'],
};

const DANGEROUS_DOCUMENT_MIMES = new Set([
  'text/html',
  'application/xhtml+xml',
  'image/svg+xml',
  'application/javascript',
  'text/javascript',
  'application/x-javascript',
  'text/xml',
  'application/xml',
]);

function prepareFileValidation(
  file: UploadedFileLike,
  emptyMessage: string,
): { buffer: Buffer; ext: string; mimetype: string; size: number } {
  if (!file?.buffer || file.buffer.length === 0) {
    throw new BadRequestException(emptyMessage);
  }
  return {
    buffer: file.buffer,
    ext: assertSafeExtension(file.originalname),
    mimetype: (file.mimetype || '').toLowerCase(),
    size: file.size ?? file.buffer.length,
  };
}

export function validateImageUpload(
  file: UploadedFileLike,
  options?: { allowPdf?: boolean },
): { isPdf: boolean } {
  const { buffer, ext, mimetype, size } = prepareFileValidation(
    file,
    'Không tìm thấy tệp hình ảnh hợp lệ để tải lên.',
  );
  const isPdf = mimetype === 'application/pdf';
  const expectedMagic: MagicKind | undefined = isPdf
    ? options?.allowPdf
      ? 'pdf'
      : undefined
    : IMAGE_MIME_TO_MAGIC[mimetype];

  if (!expectedMagic) {
    throw new BadRequestException(
      options?.allowPdf
        ? 'Định dạng tệp không hợp lệ. Chỉ chấp nhận ảnh JPG, PNG, WEBP, GIF hoặc PDF.'
        : 'Định dạng ảnh không hợp lệ. Chỉ chấp nhận JPG, PNG, WEBP hoặc GIF.',
    );
  }

  if (ext && !(isPdf ? ext === '.pdf' : IMAGE_EXTENSIONS.has(ext))) {
    throw new BadRequestException('Phần mở rộng tên tệp không khớp với định dạng ảnh cho phép.');
  }

  if (detectMagicKind(buffer) !== expectedMagic) {
    throw new BadRequestException(
      'Nội dung tệp không khớp với định dạng thực tế (magic bytes không hợp lệ).',
    );
  }

  const maxBytes = isPdf ? 10 * 1024 * 1024 : 5 * 1024 * 1024;
  if (size > maxBytes) {
    throw new BadRequestException(
      isPdf
        ? 'Dung lượng tệp PDF quá lớn. Vui lòng tải lên tối đa 10MB.'
        : 'Dung lượng hình ảnh quá lớn. Vui lòng tải lên tối đa 5MB.',
    );
  }

  return { isPdf };
}

export function validateVideoUpload(file: UploadedFileLike): void {
  const { buffer, ext, mimetype, size } = prepareFileValidation(
    file,
    'Không tìm thấy tệp video hợp lệ để tải lên.',
  );
  const expectedMagic = VIDEO_MIME_TO_MAGIC[mimetype];

  if (!expectedMagic) {
    throw new BadRequestException(
      'Định dạng video không hợp lệ. Vui lòng tải lên MP4, WebM, OGG, MOV, AVI hoặc MKV.',
    );
  }

  if (ext && !VIDEO_EXTENSIONS.has(ext)) {
    throw new BadRequestException('Phần mở rộng tên tệp video không được hỗ trợ.');
  }

  if (detectMagicKind(buffer) !== expectedMagic) {
    throw new BadRequestException(
      'Nội dung video không hợp lệ hoặc bị giả mạo định dạng.',
    );
  }

  if (size > 100 * 1024 * 1024) {
    throw new BadRequestException(
      'Dung lượng video vượt quá giới hạn cho phép (tối đa 100MB).',
    );
  }
}

export function validateDocumentUpload(file: UploadedFileLike): void {
  const { buffer, ext, mimetype, size } = prepareFileValidation(
    file,
    'Không tìm thấy tệp tài liệu hợp lệ để tải lên.',
  );
  if (!ext || !DOCUMENT_EXTENSIONS.has(ext)) {
    throw new BadRequestException(
      'Định dạng tài liệu không được hỗ trợ. Chỉ chấp nhận PDF, Word, Excel, PowerPoint, TXT, CSV, ZIP, RAR hoặc ảnh.',
    );
  }

  if (DANGEROUS_DOCUMENT_MIMES.has(mimetype)) {
    throw new BadRequestException('Loại MIME của tài liệu bị chặn vì lý do bảo mật.');
  }

  const magic = detectMagicKind(buffer);
  let magicAllowed = false;
  if (ext === '.txt' || ext === '.csv') {
    if (magic === 'text') {
      const sampleText = buffer
        .subarray(0, Math.min(buffer.length, 8192))
        .toString('utf8')
        .toLowerCase();
      magicAllowed =
        !sampleText.includes('<script') && !sampleText.includes('<svg');
    }
  } else {
    magicAllowed = (DOCUMENT_EXT_MAGIC[ext] ?? []).includes(magic);
  }

  if (!magicAllowed) {
    throw new BadRequestException(
      'Nội dung tệp tài liệu không khớp với phần mở rộng đã chọn.',
    );
  }

  if (size > 30 * 1024 * 1024) {
    throw new BadRequestException(
      'Dung lượng tệp tài liệu vượt quá giới hạn cho phép (tối đa 30MB).',
    );
  }
}
