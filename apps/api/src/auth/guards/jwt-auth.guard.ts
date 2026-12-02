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

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
    private readonly reflector: Reflector,
  ) {}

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
        {
          secret: getJwtSecret(this.configService),
          algorithms: ['HS256'],
        },
      );
    } catch {
      throw new UnauthorizedException(
        'Phiên đăng nhập đã hết hạn hoặc không hợp lệ.',
      );
    }

    if (!payload?.sub || !payload?.sessionId) {
      throw new UnauthorizedException('Mã xác thực hoặc phiên không hợp lệ.');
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
        this.prisma.userDevice.findFirst({
          where: {
            userId: payload.sub,
            sessionToken: payload.sessionId,
          },
          select: { id: true },
        }),
      ]);

      if (!user) {
        throw new UnauthorizedException(
          'Tài khoản không tồn tại hoặc đã bị vô hiệu hóa.',
        );
      }

      if (user.status !== 'ACTIVE') {
        throw new UnauthorizedException(
          'Tài khoản của bạn đã bị khóa hoặc tạm ngưng bởi Quản trị viên. Vui lòng liên hệ hỗ trợ.',
        );
      }

      if (!activeSession) {
        throw new UnauthorizedException(
          'Phiên đăng nhập đã kết thúc hoặc bị ngắt kết nối bởi thiết bị khác.',
        );
      }

      request.user = {
        ...user,
        sessionId: payload.sessionId,
      } satisfies RequestUser;
      return true;
    } catch (err: unknown) {
      if (err instanceof UnauthorizedException) {
        throw err;
      }
      throw new UnauthorizedException(
        'Không thể xác thực phiên đăng nhập. Vui lòng thử lại.',
      );
    }
  }
}
