import { createHash, randomInt, randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { OAuth2Client } from 'google-auth-library';

import type { User } from '../generated/prisma/client.js';
import { MailService } from '../mail/mail.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';
import { VerifyOtpDto } from './dto/verify-otp.dto.js';
import { ResendOtpDto } from './dto/resend-otp.dto.js';
import { ForgotPasswordDto } from './dto/forgot-password.dto.js';
import { VerifyResetOtpDto } from './dto/verify-reset-otp.dto.js';
import { ResendResetOtpDto } from './dto/resend-reset-otp.dto.js';
import { ResetPasswordDto } from './dto/reset-password.dto.js';
import { GoogleAuthDto } from './dto/google-auth.dto.js';
import { VerifyDeviceOtpDto } from './dto/verify-device-otp.dto.js';
import { ResendDeviceOtpDto } from './dto/resend-device-otp.dto.js';
import { RefreshTokenDto } from './dto/refresh-token.dto.js';
import { UpdateProfileDto } from './dto/update-profile.dto.js';
import { ChangePasswordDto } from './dto/change-password.dto.js';
import { SetInitialPasswordDto } from './dto/set-initial-password.dto.js';
import {
  CloudinaryService,
  type UploadedFileDto,
} from '../cloudinary/cloudinary.service.js';
import {
  getJwtSecret,
  getRefreshSecret,
  safeTimingEqual,
} from './jwt-secret.util.js';
import { AuthSecurityStore } from './auth-security.store.js';

export interface UserDeviceResponse {
  id: string;
  deviceId: string;
  deviceName: string;
  ipAddress?: string | null;
  isTrusted: boolean;
  isActive: boolean;
  isCurrent: boolean;
  lastLoginAt: Date | string;
  createdAt: Date | string;
}

export interface UserResponse {
  id: string;
  email: string;
  fullName: string;
  role: string;
  status: string;
  avatarUrl?: string | null;
  phoneNumber?: string | null;
  dateOfBirth?: Date | string | null;
  createdAt?: Date | string;
  hasPassword?: boolean;
}

export interface AuthResponse {
  accessToken?: string;
  refreshToken?: string;
  user?: UserResponse;
  requireDeviceVerification?: boolean;
  deviceId?: string;
  deviceName?: string;
  email?: string;
  message?: string;
}

export interface OtpResponse {
  message: string;
  email: string;
  expiresInSeconds: number;
  resendCooldownSeconds: number;
}

export interface VerifyOtpResponse {
  message: string;
  email: string;
  fullName: string;
}

export interface VerifyResetOtpResponse {
  message: string;
  email: string;
  resetToken: string;
}

export interface ResetPasswordResponse {
  message: string;
  email: string;
}

interface PendingRegistration {
  fullName: string;
  email: string;
  passwordHash: string;
  otp: string;
  attempts: number;
  expiresAt: number;
  resendAvailableAt: number;
}

interface PendingPasswordReset {
  email: string;
  fullName: string;
  otp: string;
  attempts: number;
  expiresAt: number;
  resendAvailableAt: number;
  resetToken?: string;
  isVerified: boolean;
}

interface PendingDeviceVerification {
  userId: string;
  email: string;
  fullName: string;
  deviceId: string;
  deviceName: string;
  ipAddress?: string;
  otp: string;
  attempts: number;
  expiresAt: number;
  resendAvailableAt: number;
}

interface AccountLockoutRecord {
  failedAttempts: number;
  lockedUntil: number;
  lastAttemptAt: number;
}

const OTP_TTL_MS = 5 * 60 * 1000;
const RESET_SESSION_TTL_MS = 10 * 60 * 1000;
const OTP_RESEND_COOLDOWN_MS = 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;
const MAX_LOGIN_FAILED_ATTEMPTS = 5;
const LOGIN_LOCKOUT_MS = 15 * 60 * 1000;
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const EXPIRED_TOKEN_PRUNE_INTERVAL_MS = 10 * 60 * 1000;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly googleClient = new OAuth2Client();
  private readonly MAX_CONCURRENT_DEVICES = 2;
  private lastExpiredTokenPruneAt = 0;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly mailService: MailService,
    private readonly configService: ConfigService,
    private readonly cloudinaryService: CloudinaryService,
    private readonly securityStore: AuthSecurityStore,
  ) {}

  private generateOtpCode(): string {
    return randomInt(100000, 1000000).toString();
  }

  private getRegisterChallengeKey(email: string): string {
    return `otp:reg:${email.trim().toLowerCase()}`;
  }

  private getResetChallengeKey(email: string): string {
    return `otp:reset:${email.trim().toLowerCase()}`;
  }

  private getDeviceChallengeKey(email: string, deviceId: string): string {
    return `otp:dev:${email.trim().toLowerCase()}:${deviceId}`;
  }

  private getLockoutKey(email: string): string {
    return `lock:${email.trim().toLowerCase()}`;
  }

  private assertResendCooldown(resendAvailableAt: number, suffixMessage: string): void {
    const now = Date.now();
    if (now < resendAvailableAt) {
      const remainingSeconds = Math.ceil((resendAvailableAt - now) / 1000);
      throw new HttpException(
        `Vui lòng đợi ${remainingSeconds} giây ${suffixMessage}`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  private async consumeOtpChallenge<
    T extends { otp: string; attempts: number; expiresAt: number },
  >(params: {
    challengeKey: string;
    kind: 'OTP_REGISTER' | 'OTP_RESET' | 'OTP_DEVICE';
    inputOtp: string;
    notFoundMessage: string;
    expiredMessage: string;
    maxAttemptsMessage: string;
    mismatchPrefix?: string;
  }): Promise<T> {
    const pending = await this.securityStore.get<T>(params.challengeKey);
    if (!pending) {
      throw new BadRequestException(params.notFoundMessage);
    }

    const now = Date.now();
    if (now > pending.expiresAt) {
      await this.securityStore.delete(params.challengeKey);
      throw new BadRequestException(params.expiredMessage);
    }

    if (!safeTimingEqual(pending.otp, params.inputOtp)) {
      const nextAttempts = (pending.attempts || 0) + 1;
      if (nextAttempts >= MAX_OTP_ATTEMPTS) {
        await this.securityStore.delete(params.challengeKey);
        throw new HttpException(
          params.maxAttemptsMessage,
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }

      await this.securityStore.set<T>(
        params.challengeKey,
        params.kind,
        { ...pending, attempts: nextAttempts },
        Math.max(1000, pending.expiresAt - now),
      );
      const prefix = params.mismatchPrefix || 'Mã OTP không chính xác';
      throw new BadRequestException(
        `${prefix}. Bạn còn ${MAX_OTP_ATTEMPTS - nextAttempts} lần thử.`,
      );
    }

    return pending;
  }

  private async enforceIpRateLimit(
    scope: string,
    clientIp: string | undefined,
    maxRequests: number,
    message: string,
  ): Promise<void> {
    const resolvedIp = clientIp?.trim() || 'unknown';
    const allowed = await this.securityStore.consumeRateLimit(
      `${scope}:${resolvedIp}`,
      maxRequests,
      RATE_LIMIT_WINDOW_MS,
    );
    if (!allowed) {
      throw new HttpException(message, HttpStatus.TOO_MANY_REQUESTS);
    }
  }

  async hashPassword(password: string): Promise<string> {
    return argon2.hash(password, { type: argon2.argon2id });
  }

  async verifyPassword(hash: string, plain: string): Promise<boolean> {
    return argon2.verify(hash, plain);
  }

  private async checkLoginRateLimit(ip?: string, email?: string): Promise<void> {
    await this.enforceIpRateLimit(
      'login',
      ip,
      10,
      'Bạn đã thử đăng nhập quá nhiều lần từ địa chỉ IP này. Vui lòng thử lại sau 1 phút.',
    );

    if (email) {
      const lockout = await this.securityStore.get<AccountLockoutRecord>(
        this.getLockoutKey(email),
      );
      const now = Date.now();
      if (lockout && lockout.lockedUntil > now) {
        const remainingMinutes = Math.ceil((lockout.lockedUntil - now) / 60000);
        throw new HttpException(
          `Tài khoản đã bị tạm khóa do nhập sai mật khẩu quá ${MAX_LOGIN_FAILED_ATTEMPTS} lần. Vui lòng thử lại sau ${remainingMinutes} phút.`,
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
    }
  }

  private async handleFailedLoginAttempt(email: string): Promise<never> {
    const now = Date.now();
    const key = this.getLockoutKey(email);
    const existing = await this.securityStore.get<AccountLockoutRecord>(key);

    let record: AccountLockoutRecord =
      existing && existing.lockedUntil <= now
        ? existing
        : { failedAttempts: 0, lockedUntil: 0, lastAttemptAt: now };

    if (now - record.lastAttemptAt > 60 * 60 * 1000) {
      record = { failedAttempts: 0, lockedUntil: 0, lastAttemptAt: now };
    }

    record.lastAttemptAt = now;
    record.failedAttempts += 1;

    if (record.failedAttempts >= MAX_LOGIN_FAILED_ATTEMPTS) {
      record.lockedUntil = now + LOGIN_LOCKOUT_MS;
      await this.securityStore.set(key, 'LOCKOUT', record, LOGIN_LOCKOUT_MS);
      throw new HttpException(
        `Tài khoản đã bị tạm khóa 15 phút do nhập sai mật khẩu quá ${MAX_LOGIN_FAILED_ATTEMPTS} lần liên tiếp. Vui lòng thử lại sau 15 phút.`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    await this.securityStore.set(key, 'LOCKOUT', record, 60 * 60 * 1000);
    const remaining = MAX_LOGIN_FAILED_ATTEMPTS - record.failedAttempts;
    throw new UnauthorizedException(
      `Email hoặc mật khẩu không chính xác. Bạn còn ${remaining} lần thử trước khi tài khoản bị khóa tạm thời 15 phút.`,
    );
  }

  private async handleSuccessfulLogin(email: string): Promise<void> {
    await this.securityStore.delete(this.getLockoutKey(email));
  }

  private async revokeAllUserSessions(userId: string): Promise<void> {
    await Promise.all([
      this.prisma.userDevice.updateMany({
        where: { userId, sessionToken: { not: null } },
        data: { sessionToken: null },
      }),
      this.prisma.authToken.updateMany({
        where: { userId, type: 'REFRESH_TOKEN', revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);
  }

  private async generateTokens(
    user: UserResponse,
    sessionId: string,
  ): Promise<{ accessToken: string; refreshToken: string }> {
    const tokenPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      fullName: user.fullName,
      sessionId,
      jti: randomUUID(),
    };
    const accessToken = await this.jwtService.signAsync(tokenPayload, {
      secret: getJwtSecret(this.configService),
      expiresIn: '15m',
      algorithm: 'HS256',
    });

    const refreshSecret = getRefreshSecret(this.configService);
    const refreshToken = await this.jwtService.signAsync(
      {
        sub: user.id,
        sessionId,
        type: 'refresh',
        jti: randomUUID(),
      },
      {
        secret: refreshSecret,
        expiresIn: '7d',
        algorithm: 'HS256',
      },
    );

    const tokenHash = createHash('sha256').update(refreshToken).digest('hex');

    await this.prisma.authToken.create({
      data: {
        userId: user.id,
        tokenHash,
        type: 'REFRESH_TOKEN',
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    const now = Date.now();
    if (now - this.lastExpiredTokenPruneAt >= EXPIRED_TOKEN_PRUNE_INTERVAL_MS) {
      this.lastExpiredTokenPruneAt = now;
      void this.prisma.authToken
        .deleteMany({
          where: { expiresAt: { lt: new Date(now) } },
        })
        .catch(() => {});
    }

    return { accessToken, refreshToken };
  }

  private toUserResponse(user: {
    id: string;
    email: string;
    fullName: string;
    role: string;
    status: string;
    avatarUrl?: string | null;
    phoneNumber?: string | null;
    dateOfBirth?: Date | string | null;
    createdAt?: Date | string;
    passwordHash?: string | null;
  }): UserResponse {
    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      status: user.status,
      avatarUrl: user.avatarUrl ?? null,
      phoneNumber: user.phoneNumber,
      dateOfBirth: user.dateOfBirth,
      createdAt: user.createdAt,
      ...(user.passwordHash !== undefined
        ? { hasPassword: this.computeHasPassword(user.passwordHash) }
        : {}),
    };
  }

  async initiateRegister(
    registerDto: RegisterDto,
    clientIp?: string,
  ): Promise<OtpResponse> {
    await this.enforceIpRateLimit(
      'otp-send',
      clientIp,
      10,
      'Bạn đã gửi quá nhiều yêu cầu OTP từ địa chỉ IP này. Vui lòng thử lại sau 1 phút.',
    );

    const normalizedEmail = registerDto.email.trim().toLowerCase();
    const cleanFullName = registerDto.fullName.trim();

    const existingUser = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true },
    });

    if (existingUser) {
      throw new ConflictException(
        'Email này đã được sử dụng. Vui lòng đăng nhập hoặc sử dụng email khác.',
      );
    }

    const challengeKey = this.getRegisterChallengeKey(normalizedEmail);
    const existingPending =
      await this.securityStore.get<PendingRegistration>(challengeKey);
    if (existingPending) {
      this.assertResendCooldown(
        existingPending.resendAvailableAt,
        'trước khi yêu cầu gửi mã OTP mới.',
      );
    }
    const now = Date.now();

    if (!this.mailService.isConfigured()) {
      throw new BadRequestException(
        'Dịch vụ gửi email tạm thời không khả dụng. Vui lòng thử lại sau.',
      );
    }

    const otp = this.generateOtpCode();
    const passwordHash = await this.hashPassword(registerDto.password);

    await this.securityStore.set<PendingRegistration>(
      challengeKey,
      'OTP_REGISTER',
      {
        fullName: cleanFullName,
        email: normalizedEmail,
        passwordHash,
        otp,
        attempts: 0,
        expiresAt: now + OTP_TTL_MS,
        resendAvailableAt: now + OTP_RESEND_COOLDOWN_MS,
      },
      OTP_TTL_MS,
    );

    void this.mailService
      .sendOtpEmail(normalizedEmail, cleanFullName, otp)
      .catch((err: unknown) => {
        this.logger.error(
          `Gửi email OTP thất bại cho ${normalizedEmail}: ${(err as Error)?.message}`,
        );
      });

    return {
      message: 'Mã xác thực OTP đã được gửi đến email của bạn.',
      email: normalizedEmail,
      expiresInSeconds: 300,
      resendCooldownSeconds: 60,
    };
  }

  async verifyOtp(
    verifyOtpDto: VerifyOtpDto,
    clientIp?: string,
  ): Promise<VerifyOtpResponse> {
    await this.enforceIpRateLimit(
      'otp-verify',
      clientIp,
      15,
      'Quá nhiều lần thử xác thực OTP. Vui lòng đợi 1 phút rồi thử lại.',
    );

    const normalizedEmail = verifyOtpDto.email.trim().toLowerCase();
    const challengeKey = this.getRegisterChallengeKey(normalizedEmail);
    const pending = await this.consumeOtpChallenge<PendingRegistration>({
      challengeKey,
      kind: 'OTP_REGISTER',
      inputOtp: verifyOtpDto.otp.trim(),
      notFoundMessage:
        'Yêu cầu xác thực không tồn tại hoặc đã hết hạn. Vui lòng đăng ký lại.',
      expiredMessage: 'Mã OTP đã hết hạn. Vui lòng yêu cầu gửi lại mã mới.',
      maxAttemptsMessage:
        'Bạn đã nhập sai mã OTP quá 5 lần. Mã xác thực đã bị hủy, vui lòng đăng ký lại.',
    });

    let createdUser: UserResponse;
    try {
      const newUser = await this.prisma.user.create({
        data: {
          email: pending.email,
          fullName: pending.fullName,
          passwordHash: pending.passwordHash,
          role: 'STUDENT',
          status: 'ACTIVE',
        },
      });
      createdUser = this.toUserResponse(newUser);
    } catch (err: unknown) {
      if ((err as { code?: string })?.code === 'P2002') {
        throw new ConflictException(
          'Email này đã được sử dụng. Vui lòng đăng nhập hoặc sử dụng email khác.',
        );
      }
      throw new ServiceUnavailableException(
        'Không thể tạo tài khoản lúc này. Vui lòng thử lại sau.',
      );
    }

    await this.securityStore.delete(challengeKey);

    return {
      message: 'Xác thực email và tạo tài khoản thành công!',
      email: createdUser.email,
      fullName: createdUser.fullName,
    };
  }

  async resendOtp(
    resendOtpDto: ResendOtpDto,
    clientIp?: string,
  ): Promise<OtpResponse> {
    await this.enforceIpRateLimit(
      'otp-send',
      clientIp,
      10,
      'Bạn đã gửi quá nhiều yêu cầu OTP từ địa chỉ IP này. Vui lòng thử lại sau 1 phút.',
    );

    const normalizedEmail = resendOtpDto.email.trim().toLowerCase();
    const challengeKey = this.getRegisterChallengeKey(normalizedEmail);
    const pending =
      await this.securityStore.get<PendingRegistration>(challengeKey);

    if (!pending) {
      throw new BadRequestException(
        'Không tìm thấy thông tin đăng ký cho email này. Vui lòng thực hiện đăng ký lại.',
      );
    }

    this.assertResendCooldown(
      pending.resendAvailableAt,
      'trước khi yêu cầu gửi lại mã OTP.',
    );
    const now = Date.now();

    const newOtp = this.generateOtpCode();
    await this.securityStore.set<PendingRegistration>(
      challengeKey,
      'OTP_REGISTER',
      {
        ...pending,
        otp: newOtp,
        attempts: 0,
        expiresAt: now + OTP_TTL_MS,
        resendAvailableAt: now + OTP_RESEND_COOLDOWN_MS,
      },
      OTP_TTL_MS,
    );

    void this.mailService
      .sendOtpEmail(pending.email, pending.fullName, newOtp)
      .catch((err: unknown) => {
        this.logger.error(
          `Gửi lại email OTP thất bại cho ${pending.email}: ${(err as Error)?.message}`,
        );
      });

    return {
      message: 'Mã xác thực OTP mới đã được gửi đến email của bạn.',
      email: pending.email,
      expiresInSeconds: 300,
      resendCooldownSeconds: 60,
    };
  }

  async validateUser(email: string, password: string): Promise<UserResponse> {
    const normalizedEmail = email.trim().toLowerCase();
    const user: User | null = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (!user) {
      return this.handleFailedLoginAttempt(normalizedEmail);
    }

    if (user.status === 'SUSPENDED') {
      throw new ForbiddenException(
        'Tài khoản của bạn đã bị tạm khóa. Vui lòng liên hệ quản trị viên.',
      );
    }

    if (!this.computeHasPassword(user.passwordHash)) {
      throw new UnauthorizedException(
        'Tài khoản này sử dụng đăng nhập Google và chưa thiết lập mật khẩu. Vui lòng đăng nhập bằng Google.',
      );
    }

    const isPasswordValid = await this.verifyPassword(
      user.passwordHash,
      password,
    );

    if (!isPasswordValid) {
      return this.handleFailedLoginAttempt(normalizedEmail);
    }

    await this.handleSuccessfulLogin(normalizedEmail);
    return this.toUserResponse(user);
  }

  async login(
    loginDto: LoginDto,
    clientIp?: string,
    verifiedDeviceId?: string,
  ): Promise<AuthResponse> {
    await this.checkLoginRateLimit(clientIp, loginDto.email);
    const user = await this.validateUser(loginDto.email, loginDto.password);
    return this.handleDeviceAndSession(
      user,
      verifiedDeviceId,
      loginDto.deviceName,
      clientIp,
    );
  }

  private async resolveGoogleProfile(
    credential: string,
    googleClientId: string,
  ): Promise<{ email: string; name: string; picture: string }> {
    let email = '';
    let name = '';
    let picture = '';

    const isAccessToken = credential.startsWith('ya29.');
    const isJwt = !isAccessToken && credential.split('.').length === 3;

    if (isAccessToken) {
      try {
        const tokenInfoRes = await fetch(
          `https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(credential)}`,
          { signal: AbortSignal.timeout(8000) },
        );
        if (tokenInfoRes.ok) {
          const data = (await tokenInfoRes.json()) as {
            email?: string;
            email_verified?: string | boolean;
            aud?: string;
            azp?: string;
          };
          const audienceMatches =
            data.aud === googleClientId || data.azp === googleClientId;
          const isEmailVerified =
            data.email_verified === true || data.email_verified === 'true';

          if (audienceMatches && isEmailVerified && data.email) {
            email = data.email.trim().toLowerCase();

            const userInfoRes = await fetch(
              'https://www.googleapis.com/oauth2/v3/userinfo',
              {
                headers: { Authorization: `Bearer ${credential}` },
                signal: AbortSignal.timeout(8000),
              },
            ).catch(() => null);

            if (userInfoRes?.ok) {
              const profile = (await userInfoRes.json()) as {
                email?: string;
                email_verified?: boolean;
                name?: string;
                picture?: string;
              };
              if (
                profile.email_verified === true &&
                profile.email?.trim().toLowerCase() === email
              ) {
                name =
                  profile.name?.trim() ||
                  email.split('@')[0] ||
                  'Người dùng Google';
                picture = profile.picture?.trim() || '';
              }
            }
            if (!name) {
              name = email.split('@')[0] || 'Người dùng Google';
            }
          }
        }
      } catch (err: unknown) {
        this.logger.warn(
          `Google OAuth access_token verification failed: ${(err as Error)?.message}`,
        );
      }
    } else if (isJwt) {
      try {
        const ticket = await this.googleClient.verifyIdToken({
          idToken: credential,
          audience: googleClientId,
        });
        const payload = ticket.getPayload();
        if (
          payload?.email &&
          payload.email_verified === true &&
          payload.aud === googleClientId
        ) {
          email = payload.email.trim().toLowerCase();
          name =
            payload.name?.trim() ||
            payload.email.split('@')[0] ||
            'Người dùng Google';
          picture = payload.picture?.trim() || '';
        }
      } catch (err: unknown) {
        this.logger.warn(
          `Google verifyIdToken failed: ${(err as Error)?.message}`,
        );
      }
    }

    if (!email) {
      throw new UnauthorizedException(
        'Mã xác thực Google không hợp lệ, chưa xác minh email hoặc không thuộc ứng dụng này.',
      );
    }

    return { email, name, picture };
  }

  async loginWithGoogle(
    googleAuthDto: GoogleAuthDto,
    clientIp?: string,
    verifiedDeviceId?: string,
  ): Promise<AuthResponse> {
    await this.enforceIpRateLimit(
      'google-login',
      clientIp,
      15,
      'Quá nhiều yêu cầu đăng nhập Google từ địa chỉ IP này. Vui lòng thử lại sau 1 phút.',
    );

    const googleClientId = (
      this.configService.get<string>('GOOGLE_CLIENT_ID') ||
      process.env.GOOGLE_CLIENT_ID ||
      ''
    ).trim();

    if (!googleClientId) {
      throw new ServiceUnavailableException(
        'Đăng nhập Google chưa được cấu hình trên máy chủ (thiếu GOOGLE_CLIENT_ID).',
      );
    }

    const { email: normalizedEmail, name, picture } =
      await this.resolveGoogleProfile(googleAuthDto.credential, googleClientId);

    let user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (user) {
      if (user.status === 'SUSPENDED') {
        throw new ForbiddenException(
          'Tài khoản của bạn đã bị tạm khóa. Vui lòng liên hệ quản trị viên.',
        );
      }

      const updateData: {
        avatarUrl?: string;
        fullName?: string;
      } = {};
      if (picture && user.avatarUrl !== picture) {
        updateData.avatarUrl = picture;
      }
      if ((!user.fullName || !user.fullName.trim()) && name) {
        updateData.fullName = name;
      }

      if (Object.keys(updateData).length > 0) {
        user = await this.prisma.user.update({
          where: { id: user.id },
          data: updateData,
        });
      }
    } else {
      user = await this.prisma.user.create({
        data: {
          email: normalizedEmail,
          fullName: name || 'Người dùng Google',
          avatarUrl: picture || null,
          passwordHash: 'GOOGLE_NO_PASSWORD',
          role: 'STUDENT',
          status: 'ACTIVE',
        },
      });
    }

    const userResponse = this.toUserResponse(user);
    return this.handleDeviceAndSession(
      userResponse,
      verifiedDeviceId,
      googleAuthDto.deviceName,
      clientIp,
    );
  }

  async getProfile(userId: string): Promise<UserResponse> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new UnauthorizedException('Không tìm thấy thông tin người dùng.');
    }

    return this.toUserResponse(user);
  }

  async initiateForgotPassword(
    forgotPasswordDto: ForgotPasswordDto,
    clientIp?: string,
  ): Promise<OtpResponse> {
    await this.enforceIpRateLimit(
      'otp-send',
      clientIp,
      10,
      'Bạn đã gửi quá nhiều yêu cầu OTP từ địa chỉ IP này. Vui lòng thử lại sau 1 phút.',
    );

    const normalizedEmail = forgotPasswordDto.email.trim().toLowerCase();
    const challengeKey = this.getResetChallengeKey(normalizedEmail);
    const existingPending =
      await this.securityStore.get<PendingPasswordReset>(challengeKey);
    if (existingPending) {
      this.assertResendCooldown(
        existingPending.resendAvailableAt,
        'trước khi yêu cầu gửi lại mã OTP.',
      );
    }
    const now = Date.now();

    const user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true, email: true, fullName: true, status: true },
    });

    if (!user) {
      throw new NotFoundException(
        'Email này chưa được đăng ký trong hệ thống. Vui lòng kiểm tra lại hoặc đăng ký tài khoản mới.',
      );
    }

    if (user.status === 'SUSPENDED') {
      throw new ForbiddenException(
        'Tài khoản của bạn đã bị tạm khóa. Vui lòng liên hệ quản trị viên.',
      );
    }

    if (!this.mailService.isConfigured()) {
      throw new BadRequestException(
        'Dịch vụ gửi email tạm thời không khả dụng. Vui lòng thử lại sau.',
      );
    }

    const otp = this.generateOtpCode();
    await this.securityStore.set<PendingPasswordReset>(
      challengeKey,
      'OTP_RESET',
      {
        email: normalizedEmail,
        fullName: user.fullName,
        otp,
        attempts: 0,
        expiresAt: now + OTP_TTL_MS,
        resendAvailableAt: now + OTP_RESEND_COOLDOWN_MS,
        isVerified: false,
      },
      OTP_TTL_MS,
    );

    void this.mailService
      .sendPasswordResetOtpEmail(normalizedEmail, user.fullName, otp)
      .catch((err: unknown) => {
        this.logger.error(
          `Gửi email OTP đặt lại mật khẩu thất bại cho ${normalizedEmail}: ${(err as Error)?.message}`,
        );
      });

    return {
      message: 'Mã xác thực OTP đã được gửi đến email của bạn.',
      email: normalizedEmail,
      expiresInSeconds: 300,
      resendCooldownSeconds: 60,
    };
  }

  async verifyResetOtp(
    verifyResetOtpDto: VerifyResetOtpDto,
    clientIp?: string,
  ): Promise<VerifyResetOtpResponse> {
    await this.enforceIpRateLimit(
      'otp-verify',
      clientIp,
      15,
      'Quá nhiều lần thử xác thực OTP. Vui lòng đợi 1 phút rồi thử lại.',
    );

    const normalizedEmail = verifyResetOtpDto.email.trim().toLowerCase();
    const challengeKey = this.getResetChallengeKey(normalizedEmail);
    const pending = await this.consumeOtpChallenge<PendingPasswordReset>({
      challengeKey,
      kind: 'OTP_RESET',
      inputOtp: verifyResetOtpDto.otp.trim(),
      notFoundMessage:
        'Yêu cầu khôi phục mật khẩu không tồn tại hoặc đã hết hạn. Vui lòng thực hiện lại.',
      expiredMessage: 'Mã OTP đã hết hạn. Vui lòng yêu cầu gửi lại mã mới.',
      maxAttemptsMessage:
        'Bạn đã nhập sai mã OTP quá 5 lần. Yêu cầu khôi phục đã bị hủy, vui lòng gửi lại OTP mới.',
    });

    const resetToken = randomUUID();
    await this.securityStore.set<PendingPasswordReset>(
      challengeKey,
      'OTP_RESET',
      {
        ...pending,
        attempts: 0,
        isVerified: true,
        resetToken,
        expiresAt: Date.now() + RESET_SESSION_TTL_MS,
      },
      RESET_SESSION_TTL_MS,
    );

    return {
      message: 'Xác thực OTP thành công. Vui lòng tạo mật khẩu mới.',
      email: normalizedEmail,
      resetToken,
    };
  }

  async resendResetOtp(
    resendResetOtpDto: ResendResetOtpDto,
    clientIp?: string,
  ): Promise<OtpResponse> {
    await this.enforceIpRateLimit(
      'otp-send',
      clientIp,
      10,
      'Bạn đã gửi quá nhiều yêu cầu OTP từ địa chỉ IP này. Vui lòng thử lại sau 1 phút.',
    );

    const normalizedEmail = resendResetOtpDto.email.trim().toLowerCase();
    const challengeKey = this.getResetChallengeKey(normalizedEmail);
    const pending =
      await this.securityStore.get<PendingPasswordReset>(challengeKey);

    if (!pending) {
      throw new BadRequestException(
        'Không tìm thấy yêu cầu khôi phục mật khẩu cho email này. Vui lòng thực hiện lại từ đầu.',
      );
    }

    this.assertResendCooldown(
      pending.resendAvailableAt,
      'trước khi yêu cầu gửi lại mã OTP.',
    );
    const now = Date.now();

    const newOtp = this.generateOtpCode();
    await this.securityStore.set<PendingPasswordReset>(
      challengeKey,
      'OTP_RESET',
      {
        ...pending,
        otp: newOtp,
        attempts: 0,
        expiresAt: now + OTP_TTL_MS,
        resendAvailableAt: now + OTP_RESEND_COOLDOWN_MS,
        isVerified: false,
        resetToken: undefined,
      },
      OTP_TTL_MS,
    );

    void this.mailService
      .sendPasswordResetOtpEmail(pending.email, pending.fullName, newOtp)
      .catch((err: unknown) => {
        this.logger.error(
          `Gửi lại email OTP đặt lại mật khẩu thất bại cho ${pending.email}: ${(err as Error)?.message}`,
        );
      });

    return {
      message: 'Mã xác thực OTP mới đã được gửi đến email của bạn.',
      email: pending.email,
      expiresInSeconds: 300,
      resendCooldownSeconds: 60,
    };
  }

  async resetPassword(
    resetPasswordDto: ResetPasswordDto,
    clientIp?: string,
  ): Promise<ResetPasswordResponse> {
    await this.enforceIpRateLimit(
      'otp-verify',
      clientIp,
      15,
      'Quá nhiều yêu cầu đặt lại mật khẩu. Vui lòng thử lại sau 1 phút.',
    );

    const normalizedEmail = resetPasswordDto.email.trim().toLowerCase();
    const { resetToken, newPassword } = resetPasswordDto;
    const challengeKey = this.getResetChallengeKey(normalizedEmail);

    const pending =
      await this.securityStore.get<PendingPasswordReset>(challengeKey);
    if (!pending) {
      throw new BadRequestException(
        'Yêu cầu đặt lại mật khẩu không hợp lệ hoặc đã hết hạn. Vui lòng thực hiện lại.',
      );
    }

    if (Date.now() > pending.expiresAt) {
      await this.securityStore.delete(challengeKey);
      throw new BadRequestException(
        'Phiên đặt lại mật khẩu đã hết hạn. Vui lòng thực hiện lại từ đầu.',
      );
    }

    if (
      !pending.isVerified ||
      !pending.resetToken ||
      !safeTimingEqual(pending.resetToken, resetToken)
    ) {
      throw new UnauthorizedException(
        'Mã xác thực phiên đặt lại mật khẩu không hợp lệ. Vui lòng xác thực lại OTP.',
      );
    }

    if (!newPassword || newPassword.length < 6) {
      throw new BadRequestException('Mật khẩu mới phải có tối thiểu 6 ký tự.');
    }

    const passwordHash = await this.hashPassword(newPassword);
    const updatedUser = await this.prisma.user.update({
      where: { email: normalizedEmail },
      data: { passwordHash },
      select: { id: true },
    });

    await Promise.all([
      this.revokeAllUserSessions(updatedUser.id),
      this.securityStore.delete(challengeKey),
    ]);

    return {
      message:
        'Đặt lại mật khẩu thành công! Tất cả phiên cũ đã được đăng xuất. Vui lòng đăng nhập với mật khẩu mới.',
      email: normalizedEmail,
    };
  }

  private async handleDeviceAndSession(
    user: UserResponse,
    verifiedDeviceId: string | undefined,
    deviceName?: string,
    ipAddress?: string,
  ): Promise<AuthResponse> {
    if (!verifiedDeviceId) {
      throw new UnauthorizedException(
        'Thiếu mã định danh thiết bị hợp lệ từ máy chủ.',
      );
    }

    const resolvedDeviceId = verifiedDeviceId.trim();
    const resolvedDeviceName =
      deviceName?.trim().slice(0, 180) || 'Thiết bị không xác định';
    const resolvedIp = ipAddress?.trim().slice(0, 64) || null;

    const existingDevices = await this.prisma.userDevice.findMany({
      where: { userId: user.id },
    });

    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const staleDeviceIds = existingDevices
      .filter((d) => d.sessionToken !== null && d.lastLoginAt < sevenDaysAgo)
      .map((d) => d.id);

    if (staleDeviceIds.length > 0) {
      await this.prisma.userDevice.updateMany({
        where: { id: { in: staleDeviceIds } },
        data: { sessionToken: null },
      });
    }

    const activeOtherDevices = existingDevices.filter(
      (d) =>
        d.sessionToken !== null &&
        d.deviceId !== resolvedDeviceId &&
        d.lastLoginAt >= sevenDaysAgo,
    );

    if (activeOtherDevices.length === 0) {
      await this.enforceConcurrentDeviceLimit(user.id, resolvedDeviceId);

      const sessionToken = randomUUID();
      await this.prisma.userDevice.upsert({
        where: {
          userId_deviceId: {
            userId: user.id,
            deviceId: resolvedDeviceId,
          },
        },
        update: {
          sessionToken,
          lastLoginAt: new Date(),
          deviceName: resolvedDeviceName,
          ipAddress: resolvedIp,
          isTrusted: true,
        },
        create: {
          userId: user.id,
          deviceId: resolvedDeviceId,
          deviceName: resolvedDeviceName,
          ipAddress: resolvedIp,
          isTrusted: true,
          sessionToken,
          lastLoginAt: new Date(),
        },
      });

      const tokens = await this.generateTokens(user, sessionToken);
      return {
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        user,
      };
    }

    const challengeKey = this.getDeviceChallengeKey(user.email, resolvedDeviceId);
    const existingChallenge =
      await this.securityStore.get<PendingDeviceVerification>(challengeKey);
    const now = Date.now();
    const shouldThrottleResend =
      existingChallenge && now < existingChallenge.resendAvailableAt;

    if (!shouldThrottleResend) {
      const otp = this.generateOtpCode();
      await this.securityStore.set<PendingDeviceVerification>(
        challengeKey,
        'OTP_DEVICE',
        {
          userId: user.id,
          email: user.email,
          fullName: user.fullName,
          deviceId: resolvedDeviceId,
          deviceName: resolvedDeviceName,
          ipAddress: resolvedIp ?? undefined,
          otp,
          attempts: 0,
          expiresAt: now + OTP_TTL_MS,
          resendAvailableAt: now + OTP_RESEND_COOLDOWN_MS,
        },
        OTP_TTL_MS,
      );

      void this.mailService
        .sendNewDeviceOtpEmail(
          user.email,
          user.fullName,
          otp,
          resolvedDeviceName,
          resolvedIp || 'Không xác định',
        )
        .catch((mailErr: unknown) => {
          this.logger.error(
            `Lỗi gửi email cảnh báo thiết bị mới: ${(mailErr as Error)?.message}`,
          );
        });
    }

    return {
      requireDeviceVerification: true,
      email: user.email,
      deviceId: resolvedDeviceId,
      deviceName: resolvedDeviceName,
      message:
        'Phát hiện tài khoản đang được đăng nhập trên một thiết bị khác. Để bảo mật tài khoản, mã OTP gồm 6 chữ số đã được gửi tới email của bạn.',
    };
  }

  async verifyDeviceOtp(
    verifyDeviceOtpDto: VerifyDeviceOtpDto,
    verifiedDeviceId?: string,
    clientIp?: string,
  ): Promise<AuthResponse> {
    await this.enforceIpRateLimit(
      'otp-verify',
      clientIp,
      15,
      'Quá nhiều lần thử xác thực OTP thiết bị. Vui lòng đợi 1 phút rồi thử lại.',
    );

    if (!verifiedDeviceId) {
      throw new BadRequestException(
        'Phiên xác thực thiết bị không hợp lệ (thiếu cookie thiết bị). Vui lòng đăng nhập lại.',
      );
    }

    const normalizedEmail = verifyDeviceOtpDto.email.trim().toLowerCase();
    const challengeKey = this.getDeviceChallengeKey(
      normalizedEmail,
      verifiedDeviceId,
    );
    const pending = await this.consumeOtpChallenge<PendingDeviceVerification>({
      challengeKey,
      kind: 'OTP_DEVICE',
      inputOtp: verifyDeviceOtpDto.otp.trim(),
      notFoundMessage:
        'Mã xác thực không hợp lệ hoặc phiên xác thực đã hết hạn. Vui lòng đăng nhập lại.',
      expiredMessage:
        'Mã xác thực OTP đã hết hạn (quá 5 phút). Vui lòng yêu cầu gửi lại mã mới.',
      maxAttemptsMessage:
        'Bạn đã nhập sai mã OTP thiết bị quá 5 lần. Vui lòng đăng nhập lại.',
      mismatchPrefix: 'Mã OTP xác thực không chính xác',
    });

    const sessionToken = randomUUID();
    const resolvedIp = clientIp || pending.ipAddress || null;

    await this.prisma.$transaction(async (tx) => {
      await tx.userDevice.updateMany({
        where: {
          userId: pending.userId,
          deviceId: { not: pending.deviceId },
        },
        data: { sessionToken: null },
      });

      await tx.authToken.updateMany({
        where: {
          userId: pending.userId,
          type: 'REFRESH_TOKEN',
          revokedAt: null,
        },
        data: { revokedAt: new Date() },
      });

      await tx.userDevice.upsert({
        where: {
          userId_deviceId: {
            userId: pending.userId,
            deviceId: pending.deviceId,
          },
        },
        update: {
          isTrusted: true,
          sessionToken,
          lastLoginAt: new Date(),
          deviceName: pending.deviceName,
          ipAddress: resolvedIp,
        },
        create: {
          userId: pending.userId,
          deviceId: pending.deviceId,
          deviceName: pending.deviceName,
          ipAddress: resolvedIp,
          isTrusted: true,
          sessionToken,
          lastLoginAt: new Date(),
        },
      });
    });

    const [, user] = await Promise.all([
      this.securityStore.delete(challengeKey),
      this.getProfile(pending.userId),
    ]);
    const tokens = await this.generateTokens(user, sessionToken);

    return {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      user,
      message: 'Xác thực thiết bị thành công! Đã đăng nhập.',
    };
  }

  async resendDeviceOtp(
    resendDeviceOtpDto: ResendDeviceOtpDto,
    verifiedDeviceId?: string,
    clientIp?: string,
  ): Promise<OtpResponse> {
    await this.enforceIpRateLimit(
      'otp-send',
      clientIp,
      10,
      'Bạn đã gửi quá nhiều yêu cầu OTP từ địa chỉ IP này. Vui lòng thử lại sau 1 phút.',
    );

    if (!verifiedDeviceId) {
      throw new BadRequestException(
        'Không tìm thấy phiên xác thực thiết bị. Vui lòng đăng nhập lại.',
      );
    }

    const normalizedEmail = resendDeviceOtpDto.email.trim().toLowerCase();
    const challengeKey = this.getDeviceChallengeKey(
      normalizedEmail,
      verifiedDeviceId,
    );
    const pending =
      await this.securityStore.get<PendingDeviceVerification>(challengeKey);

    if (!pending) {
      throw new BadRequestException(
        'Không tìm thấy phiên xác thực thiết bị. Vui lòng đăng nhập lại.',
      );
    }

    this.assertResendCooldown(
      pending.resendAvailableAt,
      'trước khi yêu cầu gửi lại mã.',
    );
    const now = Date.now();

    const newOtp = this.generateOtpCode();
    const updatedDeviceName =
      resendDeviceOtpDto.deviceName?.trim() || pending.deviceName;
    const updatedIp = clientIp || pending.ipAddress;

    await this.securityStore.set<PendingDeviceVerification>(
      challengeKey,
      'OTP_DEVICE',
      {
        ...pending,
        otp: newOtp,
        attempts: 0,
        expiresAt: now + OTP_TTL_MS,
        resendAvailableAt: now + OTP_RESEND_COOLDOWN_MS,
        deviceName: updatedDeviceName,
        ipAddress: updatedIp,
      },
      OTP_TTL_MS,
    );

    void this.mailService
      .sendNewDeviceOtpEmail(
        pending.email,
        pending.fullName,
        newOtp,
        updatedDeviceName,
        updatedIp || 'Không xác định',
      )
      .catch((mailErr: unknown) => {
        this.logger.error(
          `Lỗi gửi lại email cảnh báo thiết bị mới: ${(mailErr as Error)?.message}`,
        );
      });

    return {
      message: 'Mã xác thực OTP mới đã được gửi đến email của bạn.',
      email: pending.email,
      expiresInSeconds: 300,
      resendCooldownSeconds: 60,
    };
  }

  async checkSession(
    tokenHeader?: string,
    verifiedDeviceId?: string,
  ): Promise<{ valid: boolean; code?: string; message?: string }> {
    if (!tokenHeader) {
      return {
        valid: false,
        code: 'UNAUTHORIZED',
        message: 'Thiếu token xác thực.',
      };
    }

    const token = tokenHeader.replace(/^Bearer\s+/i, '').trim();
    if (!token) {
      return {
        valid: false,
        code: 'UNAUTHORIZED',
        message: 'Token không hợp lệ.',
      };
    }

    let payload: { sub?: string; sessionId?: string } | null = null;
    try {
      payload = await this.jwtService.verifyAsync(token, {
        secret: getJwtSecret(this.configService),
        algorithms: ['HS256'],
      });
    } catch {
      return {
        valid: false,
        code: 'TOKEN_EXPIRED',
        message: 'Phiên đăng nhập đã hết hạn.',
      };
    }

    if (!payload?.sub || !payload?.sessionId) {
      return {
        valid: false,
        code: 'UNAUTHORIZED',
        message: 'Phiên đăng nhập không hợp lệ.',
      };
    }

    try {
      const device = await this.prisma.userDevice.findFirst({
        where: { sessionToken: payload.sessionId },
        select: {
          userId: true,
          user: { select: { status: true } },
        },
      });

      if (device && device.userId === payload.sub) {
        if (device.user.status !== 'ACTIVE') {
          return {
            valid: false,
            code: 'UNAUTHORIZED',
            message:
              'Tài khoản của bạn đã bị tạm khóa. Vui lòng liên hệ quản trị viên.',
          };
        }
        return { valid: true };
      }

      const activeDevices = await this.prisma.userDevice.findMany({
        where: {
          userId: payload.sub,
          sessionToken: { not: null },
        },
        select: { deviceId: true },
      });

      if (activeDevices.length === 0) {
        return {
          valid: false,
          code: 'UNAUTHORIZED',
          message: 'Phiên đăng nhập không còn hiệu lực.',
        };
      }

      const normalizedDeviceId = verifiedDeviceId?.trim();
      const hasOtherActiveDevice = activeDevices.some(
        (d) => !normalizedDeviceId || d.deviceId !== normalizedDeviceId,
      );

      if (!hasOtherActiveDevice) {
        return {
          valid: false,
          code: 'TOKEN_EXPIRED',
          message: 'Phiên làm việc đã được làm mới trên thiết bị này.',
        };
      }

      return {
        valid: false,
        code: 'SESSION_TERMINATED',
        message:
          'Tài khoản của bạn vừa đăng nhập ở một thiết bị hoặc trình duyệt khác. Phiên này đã bị ngắt kết nối để bảo mật.',
      };
    } catch (err: unknown) {
      this.logger.error(`Lỗi checkSession: ${(err as Error)?.message}`);
      return {
        valid: false,
        code: 'UNAUTHORIZED',
        message: 'Không thể xác minh phiên đăng nhập.',
      };
    }
  }

  async refreshAccessToken(
    refreshTokenDto: RefreshTokenDto,
  ): Promise<AuthResponse> {
    const rawToken = refreshTokenDto.refreshToken?.trim();
    if (!rawToken) {
      throw new UnauthorizedException('Thiếu refresh token.');
    }

    const refreshSecret = getRefreshSecret(this.configService);
    let payload: { sub?: string; sessionId?: string; type?: string } | null =
      null;
    try {
      payload = await this.jwtService.verifyAsync(rawToken, {
        secret: refreshSecret,
        algorithms: ['HS256'],
      });
    } catch {
      throw new UnauthorizedException(
        'Phiên đăng nhập đã hết hạn sau 7 ngày. Vui lòng đăng nhập lại.',
      );
    }

    if (!payload?.sub || !payload?.sessionId || payload?.type !== 'refresh') {
      throw new UnauthorizedException('Refresh token không hợp lệ.');
    }

    const tokenHash = createHash('sha256').update(rawToken).digest('hex');

    const updateResult = await this.prisma.authToken.updateMany({
      where: {
        tokenHash,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      data: { revokedAt: new Date() },
    });

    if (updateResult.count === 0) {
      const existing = await this.prisma.authToken.findUnique({
        where: { tokenHash },
        select: { userId: true, revokedAt: true },
      });
      if (existing?.revokedAt) {
        // Refresh token reuse detection: revoke active sessions for this user
        await this.revokeAllUserSessions(existing.userId);
        throw new UnauthorizedException(
          'Phát hiện dấu hiệu sử dụng lại Refresh token. Phiên đăng nhập đã bị thu hồi để bảo vệ tài khoản.',
        );
      }
      throw new UnauthorizedException(
        'Refresh token không tồn tại, đã bị thu hồi hoặc đã hết hạn.',
      );
    }

    const device = await this.prisma.userDevice.findUnique({
      where: { sessionToken: payload.sessionId },
      select: { id: true, userId: true },
    });

    if (!device || device.userId !== payload.sub) {
      throw new UnauthorizedException(
        'Phiên đăng nhập đã bị ngắt kết nối bởi thiết bị khác.',
      );
    }

    const user = await this.getProfile(payload.sub);
    if (user.status === 'SUSPENDED') {
      throw new ForbiddenException(
        'Tài khoản của bạn đã bị tạm khóa. Vui lòng liên hệ quản trị viên.',
      );
    }

    await this.prisma.userDevice.update({
      where: { id: device.id },
      data: { lastLoginAt: new Date() },
    });

    const tokens = await this.generateTokens(user, payload.sessionId);

    return {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      user,
    };
  }

  async logout(
    tokenHeader?: string,
    refreshToken?: string,
  ): Promise<{ message: string }> {
    if (refreshToken) {
      const tokenHash = createHash('sha256')
        .update(refreshToken.trim())
        .digest('hex');
      await this.prisma.authToken
        .updateMany({
          where: { tokenHash, revokedAt: null },
          data: { revokedAt: new Date() },
        })
        .catch((err: unknown) => {
          this.logger.warn(
            `Lỗi revoke refreshToken: ${(err as Error)?.message}`,
          );
        });
    }

    if (tokenHeader) {
      const token = tokenHeader.replace(/^Bearer\s+/i, '').trim();
      if (token) {
        try {
          const payload = await this.jwtService.verifyAsync<{
            sub?: string;
            sessionId?: string;
          }>(token, {
            secret: getJwtSecret(this.configService),
            ignoreExpiration: true,
            algorithms: ['HS256'],
          });
          if (payload?.sub && payload?.sessionId) {
            await Promise.all([
              this.prisma.userDevice.updateMany({
                where: { userId: payload.sub, sessionToken: payload.sessionId },
                data: { sessionToken: null },
              }),
              this.prisma.authToken.updateMany({
                where: {
                  userId: payload.sub,
                  revokedAt: null,
                  type: 'REFRESH_TOKEN',
                },
                data: { revokedAt: new Date() },
              }),
            ]);
          }
        } catch (err: unknown) {
          this.logger.warn(`Lỗi logout device: ${(err as Error)?.message}`);
        }
      }
    }

    return { message: 'Đăng xuất thành công.' };
  }

  async updateProfile(userId: string, dto: UpdateProfileDto): Promise<UserResponse> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });

    if (!user) {
      throw new NotFoundException('Không tìm thấy tài khoản người dùng.');
    }

    let parsedDob: Date | null | undefined = undefined;
    if (dto.dateOfBirth !== undefined) {
      if (dto.dateOfBirth) {
        const d = new Date(dto.dateOfBirth);
        if (isNaN(d.getTime())) {
          throw new BadRequestException('Ngày sinh không hợp lệ.');
        }
        parsedDob = d;
      } else {
        parsedDob = null;
      }
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(dto.fullName !== undefined ? { fullName: dto.fullName.trim() } : {}),
        ...(dto.phoneNumber !== undefined
          ? { phoneNumber: dto.phoneNumber.trim() || null }
          : {}),
        ...(parsedDob !== undefined ? { dateOfBirth: parsedDob } : {}),
        ...(dto.avatarUrl !== undefined
          ? { avatarUrl: dto.avatarUrl.trim() || null }
          : {}),
      },
    });

    return this.toUserResponse(updated);
  }

  private async enforceConcurrentDeviceLimit(
    userId: string,
    currentDeviceId: string,
  ): Promise<void> {
    const activeDevices = await this.prisma.userDevice.findMany({
      where: {
        userId,
        sessionToken: { not: null },
        deviceId: { not: currentDeviceId },
      },
      orderBy: { lastLoginAt: 'asc' },
    });

    if (activeDevices.length >= this.MAX_CONCURRENT_DEVICES) {
      const countToRevoke =
        activeDevices.length - (this.MAX_CONCURRENT_DEVICES - 1);
      const deviceIdsToRevoke = activeDevices
        .slice(0, countToRevoke)
        .map((d) => d.id);
      if (deviceIdsToRevoke.length > 0) {
        await this.prisma.userDevice.updateMany({
          where: { id: { in: deviceIdsToRevoke } },
          data: { sessionToken: null },
        });
      }
    }
  }

  async getUserDevices(
    userId: string,
    currentSessionId?: string,
  ): Promise<UserDeviceResponse[]> {
    const devices = await this.prisma.userDevice.findMany({
      where: { userId },
      orderBy: { lastLoginAt: 'desc' },
    });

    return devices.map((d) => ({
      id: d.id,
      deviceId: d.deviceId,
      deviceName: d.deviceName,
      ipAddress: d.ipAddress,
      isTrusted: d.isTrusted,
      isActive: Boolean(d.sessionToken),
      isCurrent: Boolean(currentSessionId && d.sessionToken === currentSessionId),
      lastLoginAt: d.lastLoginAt,
      createdAt: d.createdAt,
    }));
  }

  async revokeDevice(
    userId: string,
    deviceIdOrId: string,
  ): Promise<{ message: string }> {
    const device = await this.prisma.userDevice.findFirst({
      where: {
        userId,
        OR: [{ id: deviceIdOrId }, { deviceId: deviceIdOrId }],
      },
    });

    if (!device) {
      throw new NotFoundException('Không tìm thấy thiết bị cần đăng xuất.');
    }

    await this.prisma.userDevice.update({
      where: { id: device.id },
      data: { sessionToken: null },
    });

    return {
      message: `Đã đăng xuất khỏi thiết bị ${device.deviceName} thành công.`,
    };
  }

  async revokeOtherDevices(
    userId: string,
    currentSessionId?: string,
  ): Promise<{ message: string; revokedCount: number }> {
    const result = await this.prisma.userDevice.updateMany({
      where: {
        userId,
        sessionToken: {
          not: null,
          ...(currentSessionId ? { notIn: [currentSessionId] } : {}),
        },
      },
      data: { sessionToken: null },
    });

    return {
      message: 'Đã đăng xuất khỏi tất cả các thiết bị khác thành công.',
      revokedCount: result.count,
    };
  }

  computeHasPassword(passwordHash?: string | null): boolean {
    if (!passwordHash) return false;
    const trimmed = passwordHash.trim();
    if (!trimmed) return false;
    if (trimmed === 'GOOGLE_NO_PASSWORD') return false;
    if (trimmed.startsWith('GOOGLE_')) return false;
    if (trimmed.includes('NO_PASSWORD')) return false;
    return true;
  }

  async setInitialPassword(
    userId: string,
    dto: SetInitialPasswordDto,
  ): Promise<{ message: string }> {
    const password = dto.newPassword?.trim();
    if (!password || password.length < 6) {
      throw new BadRequestException('Mật khẩu mới phải có tối thiểu 6 ký tự.');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, passwordHash: true },
    });

    if (!user) {
      throw new NotFoundException('Không tìm thấy tài khoản người dùng.');
    }

    if (this.computeHasPassword(user.passwordHash)) {
      throw new BadRequestException(
        'Tài khoản đã có mật khẩu. Vui lòng sử dụng chức năng Đổi mật khẩu.',
      );
    }

    const newHash = await this.hashPassword(password);
    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash: newHash },
    });

    await this.revokeAllUserSessions(userId);

    return {
      message:
        'Thiết lập mật khẩu thành công! Vui lòng đăng nhập lại bằng mật khẩu mới hoặc Google.',
    };
  }

  async changePassword(
    userId: string,
    dto: ChangePasswordDto,
  ): Promise<{ message: string }> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, passwordHash: true },
    });

    if (!user) {
      throw new NotFoundException('Không tìm thấy tài khoản người dùng.');
    }

    if (!this.computeHasPassword(user.passwordHash)) {
      throw new BadRequestException(
        'Tài khoản Google chưa thiết lập mật khẩu. Vui lòng dùng tính năng Thiết lập mật khẩu lần đầu.',
      );
    }

    const isMatch = await this.verifyPassword(
      user.passwordHash,
      dto.currentPassword,
    );
    if (!isMatch) {
      throw new BadRequestException('Mật khẩu hiện tại không chính xác.');
    }

    if (dto.currentPassword === dto.newPassword) {
      throw new BadRequestException(
        'Mật khẩu mới không được trùng với mật khẩu hiện tại.',
      );
    }

    if (dto.newPassword.length < 6) {
      throw new BadRequestException('Mật khẩu mới phải có tối thiểu 6 ký tự.');
    }

    const newHash = await this.hashPassword(dto.newPassword);
    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash: newHash },
    });

    await this.revokeAllUserSessions(userId);

    return {
      message:
        'Đổi mật khẩu thành công. Tất cả phiên đăng nhập đã được thu hồi, vui lòng đăng nhập lại.',
    };
  }

  async uploadAvatar(
    userId: string,
    file: UploadedFileDto,
  ): Promise<{ avatarUrl: string; user: UserResponse }> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });

    if (!user) {
      throw new NotFoundException('Không tìm thấy tài khoản người dùng.');
    }

    const avatarUrl = await this.cloudinaryService.uploadImage(file, 'avatars', {
      allowPdf: false,
    });

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { avatarUrl },
    });

    return {
      avatarUrl,
      user: this.toUserResponse(updated),
    };
  }

  /**
   * Xuất bản sao dữ liệu cá nhân & học tập của người dùng đang đăng nhập
   * (Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15, NĐ 356/2025/NĐ-CP & Luật Dữ liệu).
   */
  async exportPersonalData(userId: string) {
    const EXPORT_RECORD_LIMIT = 2000;
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException('Không tìm thấy tài khoản người dùng.');
    }

    // Chia thành 2 đợt truy vấn song song nhỏ để tránh quá tải connection pool Postgres/Neon
    const [
      devices,
      enrollments,
      lessonProgresses,
      lessonNotes,
      lessonBookmarks,
      flashcardProgresses,
    ] = await Promise.all([
      this.prisma.userDevice.findMany({
        where: { userId },
        orderBy: { lastLoginAt: 'desc' },
        take: 100,
        select: {
          id: true,
          deviceName: true,
          ipAddress: true,
          isTrusted: true,
          lastLoginAt: true,
          createdAt: true,
        },
      }),
      this.prisma.courseEnrollment.findMany({
        where: { studentId: userId },
        orderBy: { enrolledAt: 'desc' },
        take: EXPORT_RECORD_LIMIT,
        select: {
          courseId: true,
          enrolledAt: true,
          completedAt: true,
          progressPercent: true,
          teacherNote: true,
          course: { select: { title: true, grade: true } },
        },
      }),
      this.prisma.lessonProgress.findMany({
        where: { studentId: userId },
        orderBy: { updatedAt: 'desc' },
        take: EXPORT_RECORD_LIMIT,
        select: {
          lessonId: true,
          progressPercent: true,
          lastPosition: true,
          isCompleted: true,
          completedAt: true,
          updatedAt: true,
          lesson: { select: { title: true } },
        },
      }),
      this.prisma.lessonNote.findMany({
        where: { studentId: userId },
        orderBy: { createdAt: 'desc' },
        take: EXPORT_RECORD_LIMIT,
        select: {
          id: true,
          lessonId: true,
          videoTimestamp: true,
          content: true,
          createdAt: true,
          updatedAt: true,
          lesson: { select: { title: true } },
        },
      }),
      this.prisma.lessonBookmark.findMany({
        where: { studentId: userId },
        orderBy: { createdAt: 'desc' },
        take: EXPORT_RECORD_LIMIT,
        select: {
          id: true,
          lessonId: true,
          createdAt: true,
          lesson: { select: { title: true } },
        },
      }),
      this.prisma.flashcardProgress.findMany({
        where: { studentId: userId },
        orderBy: { lastReviewedAt: 'desc' },
        take: EXPORT_RECORD_LIMIT,
        select: {
          flashcardId: true,
          isMastered: true,
          reviewCount: true,
          lastReviewedAt: true,
        },
      }),
    ]);

    const [
      certificates,
      assessmentSubmissions,
      comments,
      lessonFeedbacks,
      courseReviews,
      aiHistories,
    ] = await Promise.all([
      this.prisma.courseCertificate.findMany({
        where: { studentId: userId },
        orderBy: { issuedAt: 'desc' },
        take: EXPORT_RECORD_LIMIT,
        select: {
          certificateCode: true,
          courseId: true,
          completedLessons: true,
          totalLessons: true,
          averageScore: true,
          issuedAt: true,
          course: { select: { title: true } },
        },
      }),
      this.prisma.assessmentSubmission.findMany({
        where: { studentId: userId },
        orderBy: { createdAt: 'desc' },
        take: EXPORT_RECORD_LIMIT,
        select: {
          id: true,
          assessmentId: true,
          attemptNumber: true,
          score: true,
          feedback: true,
          submittedAt: true,
          createdAt: true,
          assessment: { select: { title: true, type: true } },
        },
      }),
      this.prisma.comment.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: EXPORT_RECORD_LIMIT,
        select: {
          id: true,
          lessonId: true,
          parentId: true,
          content: true,
          videoTimestamp: true,
          createdAt: true,
        },
      }),
      this.prisma.lessonFeedback.findMany({
        where: { studentId: userId },
        orderBy: { createdAt: 'desc' },
        take: EXPORT_RECORD_LIMIT,
        select: {
          id: true,
          lessonId: true,
          understanding: true,
          rating: true,
          comment: true,
          createdAt: true,
        },
      }),
      this.prisma.courseReview.findMany({
        where: { studentId: userId },
        orderBy: { createdAt: 'desc' },
        take: EXPORT_RECORD_LIMIT,
        select: {
          id: true,
          courseId: true,
          rating: true,
          comment: true,
          createdAt: true,
        },
      }),
      this.prisma.aiHistory.findMany({
        where: { studentId: userId },
        orderBy: { createdAt: 'desc' },
        take: EXPORT_RECORD_LIMIT,
        select: {
          id: true,
          lessonId: true,
          sessionId: true,
          question: true,
          answer: true,
          createdAt: true,
        },
      }),
    ]);

    return {
      exportedAt: new Date().toISOString(),
      schemaVersion: '1.0',
      platform: 'TKU Chemistry Center (TKU E-Learning)',
      maxRecordsPerCategory: EXPORT_RECORD_LIMIT,
      dataSubject: this.toUserResponse(user),
      devices,
      enrollments,
      learningRecords: {
        lessonProgresses,
        lessonNotes,
        lessonBookmarks,
        flashcardProgresses,
      },
      assessmentSubmissions,
      certificates,
      communityInteractions: {
        comments,
        lessonFeedbacks,
        courseReviews,
      },
      aiInteractions: aiHistories,
    };
  }

  /**
   * Xóa toàn bộ lịch sử hội thoại Gia sư AI của người dùng theo quyền kiểm soát dữ liệu AI.
   */
  async clearAllAiHistory(
    userId: string,
  ): Promise<{ message: string; deletedCount: number }> {
    const result = await this.prisma.aiHistory.deleteMany({
      where: { studentId: userId },
    });

    return {
      message:
        result.count > 0
          ? `Đã xóa toàn bộ ${result.count} lượt trao đổi với Gia sư AI khỏi tài khoản của bạn.`
          : 'Tài khoản của bạn hiện không có dữ liệu hội thoại Gia sư AI nào để xóa.',
      deletedCount: result.count,
    };
  }
}
