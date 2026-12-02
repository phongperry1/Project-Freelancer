import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { BadRequestException } from '@nestjs/common';

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'metadata.google.internal',
  'metadata',
]);

const DEFAULT_ALLOWED_PROXY_HOSTS = ['res.cloudinary.com'];

/**
 * Checks whether an IPv4 or IPv6 address falls within loopback, private,
 * link-local, CGNAT, multicast, or reserved ranges that must never be reached via SSRF.
 */
export function isRestrictedIpAddress(rawIp: string): boolean {
  const ip = rawIp.trim().toLowerCase().replace(/^\[|\]$/g, '');
  const version = isIP(ip);
  if (version === 0) return true;

  if (version === 4) {
    const parts = ip.split('.').map((part) => Number(part));
    if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
      return true;
    }
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    if (a === 169 && b === 254) return true; // Link-local / Cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true; // Private RFC1918
    if (a === 192 && b === 168) return true; // Private RFC1918
    if (a === 192 && b === 0) return true; // IETF protocol / TEST-NET-1
    if (a === 198 && (b === 18 || b === 19)) return true; // Benchmarking
    if (a >= 224) return true; // Multicast & Reserved
    return false;
  }

  // IPv6 checks
  if (ip === '::' || ip === '::1') return true;
  if (ip.startsWith('::ffff:')) {
    return isRestrictedIpAddress(ip.slice('::ffff:'.length));
  }
  const firstSegmentHex = ip.split(':')[0] || '0';
  const firstWord = Number.parseInt(firstSegmentHex, 16);
  if (Number.isNaN(firstWord)) return true;
  // fc00::/7 (Unique Local), fe80::/10 (Link-Local), ff00::/8 (Multicast)
  if ((firstWord & 0xfe00) === 0xfc00) return true;
  if ((firstWord & 0xffc0) === 0xfe80) return true;
  if ((firstWord & 0xff00) === 0xff00) return true;
  return false;
}

export function getAllowedAttachmentProxyHosts(): string[] {
  const raw = process.env.ALLOWED_ATTACHMENT_HOSTS || '';
  const extra = raw
    .split(',')
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean);
  return Array.from(new Set([...DEFAULT_ALLOWED_PROXY_HOSTS, ...extra]));
}

function isAllowedHostMatch(hostname: string, allowlist: string[]): boolean {
  const cleanHost = hostname.trim().toLowerCase();
  return allowlist.some(
    (allowed) => cleanHost === allowed || cleanHost.endsWith(`.${allowed}`),
  );
}

/**
 * Synchronous structural validation for external resource URLs stored in DB.
 */
export function assertValidPublicHttpUrl(
  rawUrl: string,
  options?: { requireHttps?: boolean; fieldName?: string },
): URL {
  const fieldName = options?.fieldName || 'URL';
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new BadRequestException(`${fieldName} không đúng định dạng URL hợp lệ.`);
  }

  const allowedProtocols = options?.requireHttps ? ['https:'] : ['https:', 'http:'];
  if (!allowedProtocols.includes(parsed.protocol)) {
    throw new BadRequestException(
      options?.requireHttps
        ? `${fieldName} chỉ chấp nhận giao thức HTTPS an toàn.`
        : `${fieldName} chỉ chấp nhận giao thức HTTP hoặc HTTPS.`,
    );
  }

  if (parsed.username || parsed.password) {
    throw new BadRequestException(`${fieldName} không được chứa thông tin xác thực trong URL.`);
  }

  const hostname = parsed.hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (
    !hostname ||
    BLOCKED_HOSTNAMES.has(hostname) ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    hostname.endsWith('.localhost') ||
    !hostname.includes('.')
  ) {
    throw new BadRequestException(`${fieldName} trỏ tới tên miền không được phép.`);
  }

  if (isIP(hostname) !== 0 && isRestrictedIpAddress(hostname)) {
    throw new BadRequestException(`${fieldName} trỏ tới địa chỉ IP nội bộ không được phép.`);
  }

  return parsed;
}

/**
 * Full SSRF validation for server-side proxy fetch (`getCourseAttachmentFile`):
 * enforces HTTPS, host allowlist (Cloudinary + optional ALLOWED_ATTACHMENT_HOSTS),
 * and verifies all DNS-resolved IPs are public non-reserved addresses.
 */
export async function assertSafeAttachmentFetchUrl(rawUrl: string): Promise<URL> {
  const parsed = assertValidPublicHttpUrl(rawUrl, {
    requireHttps: true,
    fieldName: 'Tệp đính kèm',
  });

  const hostname = parsed.hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
  const allowlist = getAllowedAttachmentProxyHosts();
  if (!isAllowedHostMatch(hostname, allowlist)) {
    throw new BadRequestException(
      'Máy chủ lưu trữ tệp đính kèm không nằm trong danh sách tin cậy.',
    );
  }

  // assertValidPublicHttpUrl already validated literal public IPs.
  if (isIP(hostname) !== 0) {
    return parsed;
  }

  let resolvedAddresses: Array<{ address: string; family: number }>;
  try {
    resolvedAddresses = await lookup(hostname, { all: true, verbatim: true });
  } catch {
    throw new BadRequestException('Không thể phân giải tên miền máy chủ lưu trữ tệp.');
  }

  if (!resolvedAddresses.length || resolvedAddresses.some((entry) => isRestrictedIpAddress(entry.address))) {
    throw new BadRequestException('Địa chỉ IP phân giải của tệp đính kèm không hợp lệ.');
  }

  return parsed;
}
