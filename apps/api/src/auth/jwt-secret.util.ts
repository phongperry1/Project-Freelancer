import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';

const logger = new Logger('JwtSecret');
const MIN_SECRET_LENGTH = 32;

let ephemeralDevJwtSecret: string | null = null;
let ephemeralDevRefreshSecret: string | null = null;
let hasWarnedDevJwtSecret = false;
let hasWarnedDevRefreshSecret = false;

export function getJwtSecret(configService?: ConfigService): string {
  const configured =
    configService?.get<string>('JWT_SECRET')?.trim() ??
    process.env.JWT_SECRET?.trim();
  if (configured) {
    if (process.env.NODE_ENV === 'production' && configured.length < MIN_SECRET_LENGTH) {
      throw new Error(
        `JWT_SECRET must be at least ${MIN_SECRET_LENGTH} characters in production.`,
      );
    }
    return configured;
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'JWT_SECRET environment variable must be configured in production.',
    );
  }

  if (!ephemeralDevJwtSecret) {
    ephemeralDevJwtSecret = randomBytes(32).toString('hex');
  }
  if (!hasWarnedDevJwtSecret) {
    hasWarnedDevJwtSecret = true;
    logger.warn(
      'JWT_SECRET chưa được cấu hình trong .env; đã tạo khóa ngẫu nhiên tạm thời cho phiên dev hiện tại.',
    );
  }
  return ephemeralDevJwtSecret;
}

export function getRefreshSecret(configService?: ConfigService): string {
  const configured =
    configService?.get<string>('JWT_REFRESH_SECRET')?.trim() ??
    process.env.JWT_REFRESH_SECRET?.trim();
  if (configured) {
    const accessSecret =
      configService?.get<string>('JWT_SECRET')?.trim() ??
      process.env.JWT_SECRET?.trim();
    if (process.env.NODE_ENV === 'production') {
      if (configured.length < MIN_SECRET_LENGTH) {
        throw new Error(
          `JWT_REFRESH_SECRET must be at least ${MIN_SECRET_LENGTH} characters in production.`,
        );
      }
      if (accessSecret && configured === accessSecret) {
        throw new Error(
          'JWT_REFRESH_SECRET must be distinct from JWT_SECRET in production.',
        );
      }
    }
    return configured;
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'JWT_REFRESH_SECRET environment variable must be configured in production.',
    );
  }

  if (!ephemeralDevRefreshSecret) {
    ephemeralDevRefreshSecret = randomBytes(32).toString('hex');
  }
  if (!hasWarnedDevRefreshSecret) {
    hasWarnedDevRefreshSecret = true;
    logger.warn(
      'JWT_REFRESH_SECRET chưa được cấu hình trong .env; đã tạo khóa refresh ngẫu nhiên tạm thời cho phiên dev hiện tại.',
    );
  }
  return ephemeralDevRefreshSecret;
}

export function validateAuthEnvironment(configService?: ConfigService): void {
  getJwtSecret(configService);
  getRefreshSecret(configService);
}

/**
 * Constant-time string comparison using SHA-256 digests so secret length never leaks.
 */
export function safeTimingEqual(a: string, b: string): boolean {
  const hashA = createHash('sha256').update(a).digest();
  const hashB = createHash('sha256').update(b).digest();
  return timingSafeEqual(hashA, hashB);
}

const UUID_V4_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function signDeviceCookieValue(
  deviceId: string,
  configService?: ConfigService,
): string {
  const secret = getRefreshSecret(configService);
  const sig = createHmac('sha256', secret)
    .update(`device:${deviceId}`)
    .digest('base64url');
  return `${deviceId}.${sig}`;
}

export function verifyDeviceCookieValue(
  cookieValue: string | undefined,
  configService?: ConfigService,
): string | null {
  if (!cookieValue) return null;
  const dotIdx = cookieValue.lastIndexOf('.');
  if (dotIdx <= 0) return null;
  const deviceId = cookieValue.slice(0, dotIdx).trim();
  const providedSig = cookieValue.slice(dotIdx + 1).trim();
  if (!UUID_V4_RE.test(deviceId) || !providedSig) return null;

  const secret = getRefreshSecret(configService);
  const expectedSig = createHmac('sha256', secret)
    .update(`device:${deviceId}`)
    .digest('base64url');

  return safeTimingEqual(providedSig, expectedSig) ? deviceId : null;
}
