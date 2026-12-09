import { randomUUID } from 'node:crypto';
import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Ip,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import type { CookieOptions, Request, Response } from 'express';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConflictResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import { JwtAuthGuard } from './guards/index.js';
import { CurrentUser, Public, type RequestUser } from './decorators/index.js';
import {
  signDeviceCookieValue,
  verifyDeviceCookieValue,
} from './jwt-secret.util.js';
import { getAllowedCorsOrigins } from '../common/cors-origins.util.js';

import { RegisterDto } from './dto/register.dto.js';
import { VerifyOtpDto } from './dto/verify-otp.dto.js';
import { ResendOtpDto } from './dto/resend-otp.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { ForgotPasswordDto } from './dto/forgot-password.dto.js';
import { VerifyResetOtpDto } from './dto/verify-reset-otp.dto.js';
import { ResendResetOtpDto } from './dto/resend-reset-otp.dto.js';
import { ResetPasswordDto } from './dto/reset-password.dto.js';
import { GoogleAuthDto } from './dto/google-auth.dto.js';
import { VerifyDeviceOtpDto } from './dto/verify-device-otp.dto.js';
import { ResendDeviceOtpDto } from './dto/resend-device-otp.dto.js';
import { UpdateProfileDto } from './dto/update-profile.dto.js';
import { ChangePasswordDto } from './dto/change-password.dto.js';
import { SetInitialPasswordDto } from './dto/set-initial-password.dto.js';
import { type UploadedFileDto } from '../cloudinary/cloudinary.service.js';
import {
  AuthService,
  type AuthResponse,
  type OtpResponse,
  type VerifyOtpResponse,
  type VerifyResetOtpResponse,
  type ResetPasswordResponse,
  type UserResponse,
  type UserDeviceResponse,
} from './auth.service.js';

const REFRESH_COOKIE_NAME = 'refreshToken';
const DEVICE_COOKIE_NAME = 'tkuDeviceId';
const REFRESH_COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const DEVICE_COOKIE_MAX_AGE_MS = 365 * 24 * 60 * 60 * 1000;

const resolveSameSitePolicy = (): CookieOptions['sameSite'] => {
  const configuredSameSite = process.env.COOKIE_SAME_SITE?.toLowerCase();
  if (
    configuredSameSite === 'strict' ||
    configuredSameSite === 'none' ||
    configuredSameSite === 'lax'
  ) {
    return configuredSameSite;
  }
  return 'lax';
};

const getCookieOptions = (maxAge: number): CookieOptions => {
  const isProd = process.env.NODE_ENV === 'production';
  const sameSite = resolveSameSitePolicy();
  return {
    httpOnly: true,
    secure: isProd || sameSite === 'none',
    sameSite,
    path: '/',
    maxAge,
  };
};

const setRefreshTokenCookie = (res: Response, token?: string) => {
  if (!token) return;
  res.cookie(REFRESH_COOKIE_NAME, token, getCookieOptions(REFRESH_COOKIE_MAX_AGE_MS));
};

const attachRefreshCookieAndStrip = (
  res: Response,
  result: AuthResponse,
): AuthResponse => {
  setRefreshTokenCookie(res, result.refreshToken);
  const { refreshToken: _refreshToken, ...safeResult } = result;
  void _refreshToken;
  return safeResult;
};

const clearRefreshTokenCookie = (res: Response) => {
  const { maxAge: _maxAge, ...clearOptions } = getCookieOptions(REFRESH_COOKIE_MAX_AGE_MS);
  void _maxAge;
  res.clearCookie(REFRESH_COOKIE_NAME, clearOptions);
};

const extractCookieValue = (
  req: Request | undefined,
  cookieName: string,
): string | undefined => {
  const parsedCookie = (req as Request & { cookies?: Record<string, string> })
    ?.cookies?.[cookieName];
  if (parsedCookie) {
    return parsedCookie;
  }
  const cookieHeader = req?.headers?.cookie;
  if (cookieHeader) {
    const match = cookieHeader
      .split(';')
      .map((c) => c.trim())
      .find((c) => c.startsWith(`${cookieName}=`));
    if (match) {
      try {
        return decodeURIComponent(match.substring(cookieName.length + 1));
      } catch {
        return undefined;
      }
    }
  }
  return undefined;
};

const resolveClientIp = (ip?: string, req?: Request): string => {
  return ip?.trim() || req?.ip?.trim() || req?.socket?.remoteAddress || '127.0.0.1';
};

const assertTrustedCookieOrigin = (req?: Request): void => {
  const originHeader = req?.headers?.origin;
  const refererHeader = req?.headers?.referer;
  const allowedOrigins = getAllowedCorsOrigins();

  let candidateOrigin =
    typeof originHeader === 'string' && originHeader.trim()
      ? originHeader.trim().replace(/\/+$/, '')
      : '';

  if (!candidateOrigin && typeof refererHeader === 'string' && refererHeader.trim()) {
    try {
      candidateOrigin = new URL(refererHeader.trim()).origin.replace(/\/+$/, '');
    } catch {
      throw new ForbiddenException('Nguồn gốc yêu cầu không hợp lệ.');
    }
  }

  if (!candidateOrigin) {
    if (process.env.NODE_ENV === 'production') {
      throw new ForbiddenException('Thiếu tiêu đề Origin/Referer hợp lệ.');
    }
    return;
  }

  if (allowedOrigins.includes(candidateOrigin)) {
    return;
  }

  // Allow exact same-host origin behind reverse proxy
  const hostHeader = req?.headers?.host;
  if (typeof hostHeader === 'string' && hostHeader.trim()) {
    try {
      if (new URL(candidateOrigin).host === hostHeader.trim()) {
        return;
      }
    } catch {
      // Fall through to reject
    }
  }

  throw new ForbiddenException('Yêu cầu từ nguồn gốc (Origin) không được phép.');
};

@ApiTags('Auth')
@Controller('api/v1/auth')
@UseGuards(JwtAuthGuard)
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly configService: ConfigService,
  ) {}

  private extractVerifiedDeviceId(req?: Request): string | undefined {
    const rawCookie = extractCookieValue(req, DEVICE_COOKIE_NAME);
    return (
      verifyDeviceCookieValue(rawCookie, this.configService) ?? undefined
    );
  }

  private resolveOrIssueDeviceId(req: Request, res: Response): string {
    const existing = this.extractVerifiedDeviceId(req);
    if (existing) {
      return existing;
    }
    const freshDeviceId = randomUUID();
    res.cookie(
      DEVICE_COOKIE_NAME,
      signDeviceCookieValue(freshDeviceId, this.configService),
      getCookieOptions(DEVICE_COOKIE_MAX_AGE_MS),
    );
    return freshDeviceId;
  }

  @Public()
  @Post('register')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Bước 1: Khởi tạo đăng ký tài khoản & gửi OTP',
  })
  @ApiBody({ type: RegisterDto })
  @ApiResponse({ status: 200, description: 'Mã OTP đã được gửi đến email thành công.' })
  @ApiConflictResponse({ description: 'Email này đã được sử dụng.' })
  @ApiBadRequestResponse({ description: 'Dữ liệu đăng ký không hợp lệ.' })
  async register(
    @Body() registerDto: RegisterDto,
    @Ip() ip?: string,
    @Req() req?: Request,
  ): Promise<OtpResponse> {
    return this.authService.initiateRegister(
      registerDto,
      resolveClientIp(ip, req),
    );
  }

  @Public()
  @Post('verify-otp')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Bước 2: Xác thực mã OTP & hoàn tất đăng ký' })
  @ApiBody({ type: VerifyOtpDto })
  @ApiResponse({ status: 200, description: 'Xác thực OTP và đăng ký tài khoản thành công.' })
  @ApiBadRequestResponse({ description: 'Mã OTP không chính xác hoặc đã hết hạn.' })
  async verifyOtp(
    @Body() verifyOtpDto: VerifyOtpDto,
    @Ip() ip?: string,
    @Req() req?: Request,
  ): Promise<VerifyOtpResponse> {
    return this.authService.verifyOtp(verifyOtpDto, resolveClientIp(ip, req));
  }

  @Public()
  @Post('resend-otp')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Gửi lại mã OTP xác thực' })
  @ApiBody({ type: ResendOtpDto })
  @ApiResponse({ status: 200, description: 'Đã gửi lại mã OTP mới.' })
  @ApiBadRequestResponse({ description: 'Yêu cầu không hợp lệ hoặc đang trong thời gian chờ cooldown.' })
  async resendOtp(
    @Body() resendOtpDto: ResendOtpDto,
    @Ip() ip?: string,
    @Req() req?: Request,
  ): Promise<OtpResponse> {
    return this.authService.resendOtp(resendOtpDto, resolveClientIp(ip, req));
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Đăng nhập tài khoản' })
  @ApiBody({ type: LoginDto })
  @ApiResponse({ status: 200, description: 'Đăng nhập thành công.' })
  @ApiUnauthorizedResponse({ description: 'Email hoặc mật khẩu không chính xác.' })
  @ApiBadRequestResponse({ description: 'Dữ liệu đầu vào không hợp lệ.' })
  async login(
    @Body() loginDto: LoginDto,
    @Res({ passthrough: true }) res: Response,
    @Ip() ip: string | undefined,
    @Req() req: Request,
  ): Promise<AuthResponse> {
    const clientIp = resolveClientIp(ip, req);
    const verifiedDeviceId = this.resolveOrIssueDeviceId(req, res);
    const result = await this.authService.login(
      loginDto,
      clientIp,
      verifiedDeviceId,
    );
    return attachRefreshCookieAndStrip(res, result);
  }

  @Public()
  @Post('google')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Đăng nhập hoặc đăng ký bằng tài khoản Google' })
  @ApiBody({ type: GoogleAuthDto })
  @ApiResponse({ status: 200, description: 'Đăng nhập Google thành công.' })
  @ApiUnauthorizedResponse({ description: 'Mã xác thực Google không hợp lệ.' })
  @ApiBadRequestResponse({ description: 'Dữ liệu xác thực không hợp lệ.' })
  async loginWithGoogle(
    @Body() googleAuthDto: GoogleAuthDto,
    @Res({ passthrough: true }) res: Response,
    @Ip() ip: string | undefined,
    @Req() req: Request,
  ): Promise<AuthResponse> {
    const clientIp = resolveClientIp(ip, req);
    const verifiedDeviceId = this.resolveOrIssueDeviceId(req, res);
    const result = await this.authService.loginWithGoogle(
      googleAuthDto,
      clientIp,
      verifiedDeviceId,
    );
    return attachRefreshCookieAndStrip(res, result);
  }

  @Public()
  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Bước 1: Yêu cầu khôi phục mật khẩu & gửi OTP' })
  @ApiBody({ type: ForgotPasswordDto })
  async forgotPassword(
    @Body() forgotPasswordDto: ForgotPasswordDto,
    @Ip() ip?: string,
    @Req() req?: Request,
  ): Promise<OtpResponse> {
    return this.authService.initiateForgotPassword(
      forgotPasswordDto,
      resolveClientIp(ip, req),
    );
  }

  @Public()
  @Post('verify-reset-otp')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Bước 2: Xác minh mã OTP đặt lại mật khẩu' })
  @ApiBody({ type: VerifyResetOtpDto })
  async verifyResetOtp(
    @Body() verifyResetOtpDto: VerifyResetOtpDto,
    @Ip() ip?: string,
    @Req() req?: Request,
  ): Promise<VerifyResetOtpResponse> {
    return this.authService.verifyResetOtp(
      verifyResetOtpDto,
      resolveClientIp(ip, req),
    );
  }

  @Public()
  @Post('resend-reset-otp')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Gửi lại mã OTP đặt lại mật khẩu' })
  @ApiBody({ type: ResendResetOtpDto })
  async resendResetOtp(
    @Body() resendResetOtpDto: ResendResetOtpDto,
    @Ip() ip?: string,
    @Req() req?: Request,
  ): Promise<OtpResponse> {
    return this.authService.resendResetOtp(
      resendResetOtpDto,
      resolveClientIp(ip, req),
    );
  }

  @Public()
  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Bước 3: Tạo mật khẩu mới' })
  @ApiBody({ type: ResetPasswordDto })
  async resetPassword(
    @Body() resetPasswordDto: ResetPasswordDto,
    @Ip() ip?: string,
    @Req() req?: Request,
  ): Promise<ResetPasswordResponse> {
    return this.authService.resetPassword(
      resetPasswordDto,
      resolveClientIp(ip, req),
    );
  }

  @Public()
  @Post('verify-device-otp')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Xác thực OTP thiết bị mới và cấp token phiên' })
  @ApiBody({ type: VerifyDeviceOtpDto })
  async verifyDeviceOtp(
    @Body() verifyDeviceOtpDto: VerifyDeviceOtpDto,
    @Res({ passthrough: true }) res: Response,
    @Ip() ip: string | undefined,
    @Req() req: Request,
  ): Promise<AuthResponse> {
    const verifiedDeviceId = this.extractVerifiedDeviceId(req);
    const result = await this.authService.verifyDeviceOtp(
      verifyDeviceOtpDto,
      verifiedDeviceId,
      resolveClientIp(ip, req),
    );
    return attachRefreshCookieAndStrip(res, result);
  }

  @Public()
  @Post('resend-device-otp')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Gửi lại OTP xác thực thiết bị mới' })
  @ApiBody({ type: ResendDeviceOtpDto })
  async resendDeviceOtp(
    @Body() resendDeviceOtpDto: ResendDeviceOtpDto,
    @Ip() ip?: string,
    @Req() req?: Request,
  ): Promise<OtpResponse> {
    const verifiedDeviceId = this.extractVerifiedDeviceId(req);
    return this.authService.resendDeviceOtp(
      resendDeviceOtpDto,
      verifiedDeviceId,
      resolveClientIp(ip, req),
    );
  }

  @Public()
  @Get('check-session')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Kiểm tra trạng thái phiên đăng nhập của thiết bị hiện tại',
  })
  async checkSession(
    @Headers('authorization') authorization?: string,
    @Req() req?: Request,
  ): Promise<{ valid: boolean; code?: string; message?: string }> {
    const verifiedDeviceId = this.extractVerifiedDeviceId(req);
    return this.authService.checkSession(authorization, verifiedDeviceId);
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Làm mới Access Token bằng Refresh Token (hiệu lực 7 ngày)',
  })
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponse> {
    assertTrustedCookieOrigin(req);
    const token = extractCookieValue(req, REFRESH_COOKIE_NAME);
    if (!token) {
      clearRefreshTokenCookie(res);
      throw new UnauthorizedException('Thiếu refresh token.');
    }
    const result = await this.authService.refreshAccessToken({
      refreshToken: token,
    });
    return attachRefreshCookieAndStrip(res, result);
  }

  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Đăng xuất khỏi thiết bị hiện tại' })
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Headers('authorization') authorization?: string,
  ): Promise<{ message: string }> {
    assertTrustedCookieOrigin(req);
    const token = extractCookieValue(req, REFRESH_COOKIE_NAME);
    clearRefreshTokenCookie(res);
    return this.authService.logout(authorization, token);
  }

  @Get('devices')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Lấy danh sách các thiết bị đã đăng nhập của người dùng' })
  async getDevices(
    @CurrentUser() user: RequestUser,
  ): Promise<UserDeviceResponse[]> {
    return this.authService.getUserDevices(user.id, user.sessionId);
  }

  @Delete('devices/others')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Đăng xuất khỏi tất cả các thiết bị khác' })
  async logoutOtherDevices(
    @CurrentUser() user: RequestUser,
  ): Promise<{ message: string; revokedCount: number }> {
    return this.authService.revokeOtherDevices(user.id, user.sessionId);
  }

  @Delete('devices/:id')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Đăng xuất khỏi một thiết bị cụ thể' })
  async logoutDevice(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('id') userId: string,
  ): Promise<{ message: string }> {
    return this.authService.revokeDevice(userId, id);
  }

  @Get('profile')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Lấy thông tin trang cá nhân của người dùng hiện tại' })
  async getProfile(@CurrentUser('id') userId: string): Promise<UserResponse> {
    return this.authService.getProfile(userId);
  }

  @Patch('profile')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Cập nhật thông tin trang cá nhân người dùng' })
  @ApiBody({ type: UpdateProfileDto })
  async updateProfile(
    @Body() updateProfileDto: UpdateProfileDto,
    @CurrentUser('id') userId: string,
  ): Promise<UserResponse> {
    return this.authService.updateProfile(userId, updateProfileDto);
  }

  @Post('set-initial-password')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Thiết lập mật khẩu lần đầu cho tài khoản (dành cho người dùng Google)',
  })
  @ApiBody({ type: SetInitialPasswordDto })
  async setInitialPassword(
    @Body() setInitialPasswordDto: SetInitialPasswordDto,
    @CurrentUser('id') userId: string,
  ): Promise<{ message: string }> {
    return this.authService.setInitialPassword(userId, setInitialPasswordDto);
  }

  @Post('change-password')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Đổi mật khẩu người dùng' })
  @ApiBody({ type: ChangePasswordDto })
  async changePassword(
    @Body() changePasswordDto: ChangePasswordDto,
    @CurrentUser('id') userId: string,
  ): Promise<{ message: string }> {
    return this.authService.changePassword(userId, changePasswordDto);
  }

  @Post('upload-avatar')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 5 * 1024 * 1024 },
    }),
  )
  @ApiOperation({ summary: 'Tải lên ảnh đại diện cá nhân lên Cloudinary' })
  async uploadAvatar(
    @UploadedFile() file: UploadedFileDto,
    @CurrentUser('id') userId: string,
  ): Promise<{ avatarUrl: string; user: UserResponse }> {
    return this.authService.uploadAvatar(userId, file);
  }

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Get('export-my-data')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Xuất bản sao toàn bộ dữ liệu cá nhân & học tập của người dùng (JSON)',
  })
  async exportMyData(@CurrentUser('id') userId: string) {
    return this.authService.exportPersonalData(userId);
  }

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Delete('ai-history')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Xóa toàn bộ lịch sử trò chuyện Gia sư AI của tài khoản hiện tại',
  })
  async clearMyAiHistory(
    @CurrentUser('id') userId: string,
  ): Promise<{ message: string; deletedCount: number }> {
    return this.authService.clearAllAiHistory(userId);
  }
}
