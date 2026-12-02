import { Injectable, Logger } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

export type SecurityStateKind =
  | 'OTP_REGISTER'
  | 'OTP_RESET'
  | 'OTP_DEVICE'
  | 'LOCKOUT'
  | 'RATE_LIMIT';

@Injectable()
export class AuthSecurityStore {
  private readonly logger = new Logger(AuthSecurityStore.name);
  private readonly fallbackMemory = new Map<
    string,
    { kind: SecurityStateKind; payload: unknown; expiresAt: number }
  >();
  private lastCleanupAt = 0;

  constructor(private readonly prisma: PrismaService) {}

  private hasDbModel(): boolean {
    const client = this.prisma as unknown as { authSecurityState?: unknown };
    return Boolean(client && client.authSecurityState);
  }

  private async maybePruneExpired(): Promise<void> {
    const now = Date.now();
    if (now - this.lastCleanupAt < 5 * 60 * 1000) return;
    this.lastCleanupAt = now;

    for (const [k, v] of this.fallbackMemory.entries()) {
      if (now > v.expiresAt) {
        this.fallbackMemory.delete(k);
      }
    }

    if (!this.hasDbModel()) return;
    await this.prisma.authSecurityState
      .deleteMany({
        where: { expiresAt: { lt: new Date(now) } },
      })
      .catch((err: unknown) => {
        this.logger.warn(
          `AuthSecurityState.prune failed: ${(err as Error)?.message}`,
        );
      });
  }

  async get<T>(key: string): Promise<T | null> {
    void this.maybePruneExpired();
    const now = Date.now();

    if (this.hasDbModel()) {
      try {
        const row = await this.prisma.authSecurityState.findUnique({
          where: { key },
        });
        if (!row) return null;
        if (row.expiresAt.getTime() <= now) {
          await this.delete(key);
          return null;
        }
        return row.payload as T;
      } catch (err: unknown) {
        this.logger.warn(
          `AuthSecurityState.get failed for ${key}: ${(err as Error)?.message}`,
        );
      }
    }

    const mem = this.fallbackMemory.get(key);
    if (!mem) return null;
    if (now > mem.expiresAt) {
      this.fallbackMemory.delete(key);
      return null;
    }
    return mem.payload as T;
  }

  async set<T>(
    key: string,
    kind: SecurityStateKind,
    payload: T,
    ttlMs: number,
  ): Promise<void> {
    void this.maybePruneExpired();
    const expiresAtDate = new Date(Date.now() + Math.max(1000, ttlMs));

    if (this.hasDbModel()) {
      try {
        await this.prisma.authSecurityState.upsert({
          where: { key },
          create: {
            key,
            kind,
            payload: payload as Prisma.InputJsonValue,
            expiresAt: expiresAtDate,
          },
          update: {
            kind,
            payload: payload as Prisma.InputJsonValue,
            expiresAt: expiresAtDate,
          },
        });
        this.fallbackMemory.delete(key);
        return;
      } catch (err: unknown) {
        this.logger.warn(
          `AuthSecurityState.set failed for ${key}: ${(err as Error)?.message}`,
        );
      }
    }

    this.fallbackMemory.set(key, {
      kind,
      payload,
      expiresAt: expiresAtDate.getTime(),
    });
  }

  async delete(key: string): Promise<void> {
    this.fallbackMemory.delete(key);
    if (this.hasDbModel()) {
      await this.prisma.authSecurityState
        .deleteMany({ where: { key } })
        .catch((err: unknown) => {
          this.logger.warn(
            `AuthSecurityState.delete failed for ${key}: ${(err as Error)?.message}`,
          );
        });
    }
  }

  /**
   * Sliding-window rate limit counter persisted in shared DB store.
   * Returns true if allowed, false if limit exceeded.
   */
  async consumeRateLimit(
    bucketKey: string,
    maxRequests: number,
    windowMs: number,
  ): Promise<boolean> {
    const key = `rl:${bucketKey}`.slice(0, 180);
    const now = Date.now();
    const record = (await this.get<{ timestamps: number[] }>(key)) ?? {
      timestamps: [],
    };
    const rawTimestamps = Array.isArray(record.timestamps) ? record.timestamps : [];
    const activeTimestamps = rawTimestamps.filter(
      (ts) => typeof ts === 'number' && now - ts < windowMs,
    );

    if (activeTimestamps.length >= maxRequests) {
      if (activeTimestamps.length !== rawTimestamps.length) {
        await this.set(
          key,
          'RATE_LIMIT',
          { timestamps: activeTimestamps },
          windowMs,
        );
      }
      return false;
    }

    activeTimestamps.push(now);
    await this.set(
      key,
      'RATE_LIMIT',
      { timestamps: activeTimestamps },
      windowMs,
    );
    return true;
  }
}
