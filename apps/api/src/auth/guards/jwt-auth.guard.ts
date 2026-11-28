import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';

import { PrismaService } from '../../prisma/prisma.service.js';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator.js';
import { IS_OPTIONAL_AUTH_KEY } from '../decorators/optional-auth.decorator.js';
import type { RequestUser } from '../decorators/current-user.decorator.js';
import { getJwtSecret } from '../jwt-secret.util.js';

interface JwtTokenPayload {
  sub?: string;
  email?: string;
  role?: string;
  fullName?: string;
  sessionId?: string;
}

const DEMO_USERS: Record<string, Omit<RequestUser, 'sessionId'>> = {
  '11111111-1111-1111-1111-111111111111': {
    id: '11111111-1111-1111-1111-111111111111',
    email: 'student@tku.edu.vn',
    fullName: 'Học sinh TKU (Demo)',
    role: 'STUDENT',
    status: 'ACTIVE',
    avatarUrl: null,
  },
  '00000000-0000-0000-0000-000000000001': {
    id: '00000000-0000-0000-0000-000000000001',
    email: 'admin@tku.edu.vn',
    fullName: 'Quản trị viên TKU',
    role: 'ADMIN',
    status: 'ACTIVE',
    avatarUrl: null,
  },
};

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
    private readonly reflector: Reflector,
  ) {}

  private buildDevFallbackUser(payload: JwtTokenPayload): RequestUser | null {
    if (process.env.NODE_ENV === 'production' || !payload.sub?.startsWith('usr-')) {
      return null;
    }
    return {
      id: payload.sub,
      email: payload.email || '',
      fullName: payload.fullName || 'Người dùng TKU (Dev)',
      role: payload.role || 'STUDENT',
      status: 'ACTIVE',
      avatarUrl: null,
      sessionId: payload.sessionId,
    };
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const isOptionalAuth = this.reflector.getAllAndOverride<boolean>(
      IS_OPTIONAL_AUTH_KEY,
      [context.getHandler(), context.getClass()],
    );

    const request = context.switchToHttp().getRequest();
    if (request.user) {
      return true;
    }

    const authHeader = request.headers.authorization;
    const match = authHeader?.match(/^Bearer\s+(.+)$/i);
    if (!match?.[1]?.trim()) {
      if (isOptionalAuth) {
        return true;
      }
      throw new UnauthorizedException(
        authHeader
          ? 'Mã token không đúng định dạng Bearer.'
          : 'Thiếu mã token xác thực hoặc phiên đăng nhập không hợp lệ.',
      );
    }

    let payload: JwtTokenPayload | null = null;
    try {
      payload = await this.jwtService.verifyAsync<JwtTokenPayload>(
        match[1].trim(),
        { secret: getJwtSecret(this.configService) },
      );
    } catch {
      throw new UnauthorizedException(
        'Phiên đăng nhập đã hết hạn hoặc không hợp lệ.',
      );
    }

    if (!payload?.sub) {
      throw new UnauthorizedException('Mã xác thực không hợp lệ.');
    }

    if (process.env.NODE_ENV !== 'production' && DEMO_USERS[payload.sub]) {
      request.user = {
        ...DEMO_USERS[payload.sub],
        sessionId: payload.sessionId,
      };
      return true;
    }

    try {
      const [user, activeSession] = await Promise.all([
        this.prisma.user.findUnique({
          where: { id: payload.sub },
          select: {
            id: true,
            email: true,
            fullName: true,
            role: true,
            status: true,
            avatarUrl: true,
          },
        }),
        payload.sessionId
          ? this.prisma.userDevice.findFirst({
              where: {
                userId: payload.sub,
                sessionToken: payload.sessionId,
              },
              select: { id: true },
            })
          : Promise.resolve({ id: 'no-session-claim' }),
      ]);

      if (!user) {
        const devUser = this.buildDevFallbackUser(payload);
        if (devUser) {
          request.user = devUser;
          return true;
        }
        throw new UnauthorizedException(
          'Tài khoản không tồn tại hoặc đã bị vô hiệu hóa.',
        );
      }

      if (user.status !== 'ACTIVE') {
        throw new UnauthorizedException(
          'Tài khoản của bạn đã bị khóa hoặc tạm ngưng bởi Quản trị viên. Vui lòng liên hệ hỗ trợ.',
        );
      }

      if (payload.sessionId && !activeSession) {
        throw new UnauthorizedException(
          'Phiên đăng nhập đã kết thúc hoặc bị ngắt kết nối bởi thiết bị khác.',
        );
      }

      request.user = {
        ...user,
        sessionId: payload.sessionId,
      };
      return true;
    } catch (err: unknown) {
      if (err instanceof UnauthorizedException) {
        throw err;
      }
      const devUser = this.buildDevFallbackUser(payload);
      if (devUser) {
        request.user = devUser;
        return true;
      }
      throw new UnauthorizedException(
        'Không thể xác thực phiên đăng nhập. Vui lòng thử lại.',
      );
    }
  }
}
