import { BadRequestException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MailService } from './mail.service.js';

function createMockConfigService(
  values: Record<string, string | undefined>,
): ConfigService {
  return {
    get: vi.fn((key: string) => values[key]),
  } as unknown as ConfigService;
}

describe('MailService', () => {
  const originalEnv = { ...process.env };
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    delete process.env.MAIL_WEBHOOK_URL;
    delete process.env.MAIL_WEBHOOK_SECRET;
    delete process.env.RESEND_API_KEY;
    delete process.env.RESEND_FROM;
    delete process.env.BREVO_API_KEY;
    delete process.env.BREVO_FROM;
    delete process.env.MAIL_USER;
    delete process.env.MAIL_PASS;
    delete process.env.MAIL_FROM;
    delete process.env.GMAIL_USER;
    delete process.env.GMAIL_APP_PASSWORD;
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASS;
    delete process.env.SMTP_FROM;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('reports configured when RESEND_API_KEY is set without SMTP credentials', () => {
    const service = new MailService(
      createMockConfigService({ RESEND_API_KEY: 're_test_123' }),
    );

    expect(service.isConfigured()).toBe(true);
  });

  it('sends OTP email via Resend HTTP API and skips Gmail SMTP verification', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: vi.fn().mockResolvedValue('{"id":"email_1"}'),
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const service = new MailService(
      createMockConfigService({
        RESEND_API_KEY: 're_test_123',
        RESEND_FROM: 'TKU Chemistry Center <no-reply@tkuchemistry.vn>',
        MAIL_USER: 'support@tkuchemistry.vn',
      }),
    );

    await expect(service.onModuleInit()).resolves.toBeUndefined();
    const sent = await service.sendOtpEmail(
      'student@example.com',
      'Nguyễn Văn A',
      '123456',
    );

    expect(sent).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.resend.com/emails');
    expect(options.method).toBe('POST');
    expect(options.headers).toMatchObject({
      'Content-Type': 'application/json',
      Authorization: 'Bearer re_test_123',
    });
    const parsedBody = JSON.parse(options.body as string) as Record<
      string,
      unknown
    >;
    expect(parsedBody).toMatchObject({
      from: 'TKU Chemistry Center <no-reply@tkuchemistry.vn>',
      to: ['student@example.com'],
      reply_to: 'support@tkuchemistry.vn',
    });
    expect(String(parsedBody.html)).toContain('123456');
  });

  it('sends password reset OTP via Brevo HTTP API with parsed sender', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 201,
      text: vi.fn().mockResolvedValue('{"messageId":"<1@brevo>"}'),
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const service = new MailService(
      createMockConfigService({
        BREVO_API_KEY: 'xkeysib_test_456',
        MAIL_FROM: '"TKU Chemistry Center" <ndk3012k7@gmail.com>',
      }),
    );

    expect(service.isConfigured()).toBe(true);
    await expect(service.onModuleInit()).resolves.toBeUndefined();

    const sent = await service.sendPasswordResetOtpEmail(
      'student@example.com',
      'Trần Thị B',
      '654321',
    );

    expect(sent).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.brevo.com/v3/smtp/email');
    expect(options.headers).toMatchObject({
      'api-key': 'xkeysib_test_456',
    });
    const parsedBody = JSON.parse(options.body as string) as Record<
      string,
      unknown
    >;
    expect(parsedBody).toMatchObject({
      sender: {
        name: 'TKU Chemistry Center',
        email: 'ndk3012k7@gmail.com',
      },
      to: [{ email: 'student@example.com' }],
      replyTo: { email: 'ndk3012k7@gmail.com' },
    });
    expect(String(parsedBody.htmlContent)).toContain('654321');
  });

  it('throws BadRequestException when HTTP email API returns an error status', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 403,
      statusText: 'Forbidden',
      text: vi.fn().mockResolvedValue('{"message":"Domain not verified"}'),
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const service = new MailService(
      createMockConfigService({
        RESEND_API_KEY: 're_test_123',
      }),
    );

    await expect(
      service.sendOtpEmail('student@example.com', 'Học viên', '999999'),
    ).rejects.toThrow(BadRequestException);
  });

  it('sends new device OTP via HTTPS mail webhook with higher priority than Resend', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: vi.fn().mockResolvedValue('{"ok":true}'),
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const service = new MailService(
      createMockConfigService({
        MAIL_WEBHOOK_URL: 'https://script.google.com/macros/s/abc/exec',
        MAIL_WEBHOOK_SECRET: 'super_secret_token',
        RESEND_API_KEY: 're_ignored_when_webhook_present',
      }),
    );

    expect(service.isConfigured()).toBe(true);
    await expect(service.onModuleInit()).resolves.toBeUndefined();

    const sent = await service.sendNewDeviceOtpEmail(
      'nguyennamphong2111@gmail.com',
      'Nguyễn Nam Phong',
      '777888',
      'Google Chrome (Windows 10/11)',
      '1.2.3.4',
    );

    expect(sent).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://script.google.com/macros/s/abc/exec');
    const parsedBody = JSON.parse(options.body as string) as Record<
      string,
      unknown
    >;
    expect(parsedBody).toMatchObject({
      secret: 'super_secret_token',
      to: 'nguyennamphong2111@gmail.com',
      senderName: 'TKU Chemistry Center',
    });
    expect(String(parsedBody.html)).toContain('777888');
  });

  it('throws BadRequestException when HTTPS mail webhook rejects or returns HTML', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: vi.fn().mockResolvedValue('<html>Sign in</html>'),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: vi.fn().mockResolvedValue('{"ok":false,"error":"Unauthorized"}'),
      });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const service = new MailService(
      createMockConfigService({
        MAIL_WEBHOOK_URL: 'https://script.google.com/macros/s/abc/exec',
        MAIL_WEBHOOK_SECRET: 'wrong_secret',
      }),
    );

    await expect(
      service.sendOtpEmail('student@example.com', 'Học viên', '111222'),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.sendOtpEmail('student@example.com', 'Học viên', '111222'),
    ).rejects.toThrow(BadRequestException);
  });

  it('reports not configured when no HTTP API keys or SMTP credentials are set', () => {
    const service = new MailService(createMockConfigService({}));

    expect(service.isConfigured()).toBe(false);
  });
});
