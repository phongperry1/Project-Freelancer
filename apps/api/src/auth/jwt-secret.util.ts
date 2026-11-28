import { Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';

const DEV_FALLBACK_JWT_SECRET = 'tku-learning-platform-secret-jwt-key-2026';
const logger = new Logger('JwtSecret');
let hasWarnedMissingSecret = false;

export function getJwtSecret(configService: ConfigService): string {
  const configured = configService.get<string>('JWT_SECRET')?.trim();
  if (configured) {
    return configured;
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'JWT_SECRET environment variable must be configured in production.',
    );
  }

  if (!hasWarnedMissingSecret) {
    hasWarnedMissingSecret = true;
    logger.warn(
      'JWT_SECRET chưa được cấu hình, đang sử dụng khóa mặc định cho môi trường dev.',
    );
  }

  return DEV_FALLBACK_JWT_SECRET;
}
