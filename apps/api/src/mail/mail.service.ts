import {
  BadRequestException,
  Injectable,
  Logger,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';

const HTTP_EMAIL_TIMEOUT_MS = 15_000;
const DEFAULT_SENDER_NAME = 'TKU Chemistry Center';
const DEFAULT_RESEND_FROM = `${DEFAULT_SENDER_NAME} <onboarding@resend.dev>`;

interface EmailSender {
  name?: string;
  email: string;
}

@Injectable()
export class MailService implements OnModuleInit {
  private readonly logger = new Logger(MailService.name);
  private transporter: nodemailer.Transporter | null = null;
  private currentUser: string | null = null;
  private currentPass: string | null = null;

  constructor(private readonly configService: ConfigService) {
    this.initTransporter();
  }

  private getConfigValue(...keys: string[]): string | undefined {
    for (const key of keys) {
      const value =
        this.configService.get<string>(key) ?? process.env[key];
      const trimmed = value?.trim();
      if (trimmed) {
        return trimmed;
      }
    }
    return undefined;
  }

  private getResendApiKey(): string | undefined {
    return this.getConfigValue('RESEND_API_KEY');
  }

  private getBrevoApiKey(): string | undefined {
    return this.getConfigValue('BREVO_API_KEY');
  }

  private getMailWebhookConfig(): { url: string; secret: string } | null {
    const url = this.getConfigValue('MAIL_WEBHOOK_URL');
    const secret = this.getConfigValue('MAIL_WEBHOOK_SECRET');
    if (!url || !secret) {
      return null;
    }
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== 'https:') {
        return null;
      }
      return { url: parsed.toString(), secret };
    } catch {
      return null;
    }
  }

  private getResendFromAddress(): string {
    return (
      this.getConfigValue('RESEND_FROM', 'MAIL_FROM', 'SMTP_FROM') ??
      DEFAULT_RESEND_FROM
    );
  }

  private parseSenderAddress(
    raw: string | undefined,
    fallbackEmail?: string,
  ): EmailSender | null {
    if (raw) {
      const namedMatch = raw.match(
        /^(?:"?([^"]*?)"?\s*)?<([^>\s]+@[^>\s]+)>$/,
      );
      if (namedMatch) {
        const name = namedMatch[1]?.trim() || DEFAULT_SENDER_NAME;
        return { name, email: namedMatch[2].trim() };
      }

      if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw)) {
        return { name: DEFAULT_SENDER_NAME, email: raw };
      }
    }

    if (fallbackEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fallbackEmail)) {
      return { name: DEFAULT_SENDER_NAME, email: fallbackEmail };
    }

    return null;
  }

  private getBrevoSender(): EmailSender | null {
    const rawFrom = this.getConfigValue('BREVO_FROM', 'MAIL_FROM', 'SMTP_FROM');
    const fallbackEmail = this.getConfigValue(
      'MAIL_USER',
      'GMAIL_USER',
      'SMTP_USER',
    );
    return this.parseSenderAddress(rawFrom, fallbackEmail);
  }

  private initTransporter(): nodemailer.Transporter | null {
    const user = this.getConfigValue('MAIL_USER', 'GMAIL_USER', 'SMTP_USER');
    const rawPass = this.getConfigValue(
      'MAIL_PASS',
      'GMAIL_APP_PASSWORD',
      'SMTP_PASS',
    );

    if (!user || !rawPass) {
      return null;
    }

    const cleanPass = rawPass.replace(/\s+/g, '');

    if (
      this.transporter &&
      this.currentUser === user &&
      this.currentPass === cleanPass
    ) {
      return this.transporter;
    }

    try {
      this.transporter = nodemailer.createTransport({
        host: 'smtp.gmail.com',
        port: 465,
        secure: true,
        pool: true,
        maxConnections: 5,
        maxMessages: Infinity,
        family: 4,
        connectionTimeout: 8000,
        greetingTimeout: 5000,
        socketTimeout: 15000,
        tls: {
          rejectUnauthorized: true,
          servername: 'smtp.gmail.com',
        },
        auth: {
          user,
          pass: cleanPass,
        },
      } as nodemailer.TransportOptions);

      this.currentUser = user;
      this.currentPass = cleanPass;
      this.logger.log(
        `Google Mail Transporter (Pool IPv4) đã kết nối với tài khoản: ${user}`,
      );
      return this.transporter;
    } catch (err: unknown) {
      this.logger.error(
        `Không thể khởi tạo Google Mail Transporter: ${(err as Error).message}`,
      );
      return null;
    }
  }

  isConfigured(): boolean {
    if (this.getMailWebhookConfig() !== null) {
      return true;
    }
    if (this.getResendApiKey()) {
      return true;
    }
    if (this.getBrevoApiKey() && this.getBrevoSender() !== null) {
      return true;
    }
    return this.initTransporter() !== null;
  }

  async onModuleInit(): Promise<void> {
    if (this.getMailWebhookConfig() !== null) {
      this.logger.log(
        'Dịch vụ email đã sẵn sàng qua HTTPS Mail Webhook (Google Apps Script).',
      );
      return;
    }

    if (this.getResendApiKey()) {
      const fromAddress = this.getResendFromAddress();
      this.logger.log(
        `Dịch vụ email đã sẵn sàng qua Resend HTTP API (${fromAddress}).`,
      );
      if (fromAddress.toLowerCase().includes('@gmail.com')) {
        this.logger.warn(
          'RESEND_API_KEY đang dùng địa chỉ @gmail.com; hãy đặt RESEND_FROM sang tên miền đã xác thực hoặc onboarding@resend.dev để Resend chấp nhận.',
        );
      }
      return;
    }

    if (this.getBrevoApiKey()) {
      const sender = this.getBrevoSender();
      if (sender) {
        this.logger.log(
          `Dịch vụ email đã sẵn sàng qua Brevo HTTP API (${sender.email}).`,
        );
      } else {
        this.logger.warn(
          'Đã bật BREVO_API_KEY nhưng thiếu địa chỉ người gửi hợp lệ (BREVO_FROM / MAIL_FROM / MAIL_USER).',
        );
      }
      return;
    }

    const transporter = this.initTransporter();
    if (transporter && this.currentUser) {
      try {
        await transporter.verify();
        this.logger.log(
          `Google Mail SMTP đã xác thực thành công cho [${this.currentUser}].`,
        );
      } catch (err: unknown) {
        this.logger.warn(
          `Cảnh báo kết nối Google Mail SMTP: ${(err as Error).message}.`,
        );
      }
    } else {
      this.logger.warn(
        'Chưa cấu hình RESEND_API_KEY, BREVO_API_KEY hoặc MAIL_USER/MAIL_PASS để gửi email.',
      );
    }
  }

  private escapeHtml(value: string): string {
    return value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  private formatIpDisplay(ipAddress?: string): string {
    const trimmed = ipAddress?.trim();
    if (!trimmed) return 'Không xác định';
    if (trimmed === '::1' || trimmed === '127.0.0.1' || trimmed === '::ffff:127.0.0.1') {
      return `Máy cá nhân (${trimmed})`;
    }
    return trimmed;
  }

  private renderEmailNoticeBox(messageHtml: string): string {
    return `
      <div style="background-color: #f8fafc; border-left: 3px solid #1d68f2; border-radius: 0 8px 8px 0; padding: 12px 16px; font-size: 13px; color: #475569;">
        ${messageHtml}
      </div>`;
  }

  private renderOtpCodeBox(safeOtp: string): string {
    return `
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin: 22px 0;">
        <tr>
          <td align="center" style="background-color: #f8faff; border: 1px solid #bfdbfe; border-radius: 12px; padding: 20px 24px;">
            <div style="font-size: 11px; font-weight: 700; letter-spacing: 1.4px; text-transform: uppercase; color: #2563eb; margin-bottom: 10px;">
              Mã xác nhận của bạn
            </div>
            <div style="font-family: 'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace; font-size: 34px; font-weight: 800; letter-spacing: 10px; color: #0f172a; line-height: 1.2; padding-left: 10px;">
              ${safeOtp}
            </div>
            <div style="font-size: 12px; color: #64748b; margin-top: 10px;">
              Có hiệu lực trong vòng <strong style="color: #334155;">5 phút</strong>
            </div>
          </td>
        </tr>
      </table>`;
  }

  private renderOtpEmailShell(params: {
    title: string;
    badgeLabel: string;
    greetingName: string;
    bodyHtml: string;
  }): string {
    const safeTitle = this.escapeHtml(params.title);
    const safeBadge = this.escapeHtml(params.badgeLabel);
    const safeName = this.escapeHtml(params.greetingName);
    const currentYear = new Date().getFullYear();

    return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${safeTitle}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f1f5f9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1e293b; -webkit-font-smoothing: antialiased;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #f1f5f9; padding: 28px 14px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width: 560px; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 14px; overflow: hidden;">
          <tr>
            <td style="height: 4px; background-color: #1d68f2; background-image: linear-gradient(90deg, #1d68f2 0%, #0ea5e9 100%); font-size: 0; line-height: 0;">&nbsp;</td>
          </tr>
          <tr>
            <td style="padding: 22px 28px 18px; border-bottom: 1px solid #f1f5f9;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td valign="middle">
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                      <tr>
                        <td width="40" height="40" align="center" valign="middle" style="background-color: #1d68f2; border-radius: 10px; color: #ffffff; font-size: 14px; font-weight: 800; letter-spacing: 0.5px;">
                          TKU
                        </td>
                        <td style="padding-left: 12px;">
                          <div style="font-size: 16px; font-weight: 700; color: #0f172a; line-height: 1.25;">
                            TKU Chemistry Center
                          </div>
                          <div style="font-size: 11.5px; color: #64748b; margin-top: 2px;">
                            Tư Duy &bull; Kiến Thức &bull; Ước Mơ
                          </div>
                        </td>
                      </tr>
                    </table>
                  </td>
                  <td align="right" valign="middle">
                    <span style="display: inline-block; background-color: #eff6ff; color: #1d68f2; border: 1px solid #dbeafe; border-radius: 999px; padding: 5px 11px; font-size: 11.5px; font-weight: 600; white-space: nowrap;">
                      ${safeBadge}
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding: 26px 28px 22px; line-height: 1.65;">
              <div style="font-size: 17px; font-weight: 700; color: #0f172a; margin-bottom: 12px;">
                Xin chào ${safeName},
              </div>
              ${params.bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="padding: 18px 28px 22px; background-color: #f8fafc; border-top: 1px solid #e2e8f0; text-align: center;">
              <div style="font-size: 12.5px; font-weight: 600; color: #334155;">
                Nền tảng học tập Hóa học trực tuyến TKU Chemistry Center
              </div>
              <div style="font-size: 11.5px; color: #94a3b8; margin-top: 4px;">
                &copy; ${currentYear} TKU Chemistry Center &bull; Email tự động từ hệ thống, vui lòng không phản hồi trực tiếp.
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
  }

  private async postJsonEmail(params: {
    provider: string;
    url: string;
    headers?: Record<string, string>;
    body: unknown;
  }): Promise<string> {
    const response = await fetch(params.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...params.headers,
      },
      body: JSON.stringify(params.body),
      signal: AbortSignal.timeout(HTTP_EMAIL_TIMEOUT_MS),
    });

    const responseText = (await response.text().catch(() => '')).trim();
    if (!response.ok) {
      throw new Error(
        `${params.provider} API lỗi (${response.status}): ${responseText || response.statusText}`,
      );
    }
    return responseText;
  }

  private async sendViaWebhook(params: {
    url: string;
    secret: string;
    to: string;
    subject: string;
    text: string;
    html: string;
  }): Promise<void> {
    const responseText = await this.postJsonEmail({
      provider: 'Mail Webhook',
      url: params.url,
      body: {
        secret: params.secret,
        to: params.to,
        subject: params.subject,
        text: params.text,
        html: params.html,
        senderName: DEFAULT_SENDER_NAME,
      },
    });

    let parsed: { ok?: boolean; error?: string };
    try {
      parsed = JSON.parse(responseText) as { ok?: boolean; error?: string };
    } catch {
      throw new Error(
        'Mail Webhook không trả về JSON hợp lệ (hãy kiểm tra quyền Deploy Web App: Who has access = Anyone).',
      );
    }

    if (!parsed.ok) {
      throw new Error(
        `Mail Webhook từ chối: ${parsed.error || 'Unknown error'}`,
      );
    }
  }

  private async sendViaResend(params: {
    apiKey: string;
    to: string;
    subject: string;
    text: string;
    html: string;
  }): Promise<void> {
    const from = this.getResendFromAddress();
    const replyTo = this.getConfigValue('MAIL_USER', 'GMAIL_USER', 'SMTP_USER');
    await this.postJsonEmail({
      provider: 'Resend',
      url: 'https://api.resend.com/emails',
      headers: { Authorization: `Bearer ${params.apiKey}` },
      body: {
        from,
        to: [params.to],
        subject: params.subject,
        html: params.html,
        text: params.text,
        ...(replyTo ? { reply_to: replyTo } : {}),
      },
    });
  }

  private async sendViaBrevo(params: {
    apiKey: string;
    sender: EmailSender;
    to: string;
    subject: string;
    text: string;
    html: string;
  }): Promise<void> {
    await this.postJsonEmail({
      provider: 'Brevo',
      url: 'https://api.brevo.com/v3/smtp/email',
      headers: {
        accept: 'application/json',
        'api-key': params.apiKey,
      },
      body: {
        sender: params.sender,
        to: [{ email: params.to }],
        replyTo: { email: params.sender.email },
        subject: params.subject,
        htmlContent: params.html,
        textContent: params.text,
      },
    });
  }

  private async sendViaSmtp(params: {
    transporter: nodemailer.Transporter;
    to: string;
    subject: string;
    text: string;
    html: string;
  }): Promise<void> {
    const mailUser = this.currentUser || '';
    const fromAddress =
      this.getConfigValue('MAIL_FROM', 'SMTP_FROM') ??
      `"${DEFAULT_SENDER_NAME}" <${mailUser}>`;

    await params.transporter.sendMail({
      from: fromAddress,
      sender: mailUser,
      replyTo: mailUser,
      to: params.to,
      subject: params.subject,
      text: params.text,
      html: params.html,
    });
  }

  private async sendTemplatedEmail(params: {
    to: string;
    subject: string;
    text: string;
    html: string;
    successLog: string;
    errorLogPrefix: string;
    errorUserMessage: string;
  }): Promise<boolean> {
    const webhookConfig = this.getMailWebhookConfig();
    const resendApiKey = webhookConfig ? undefined : this.getResendApiKey();
    const brevoApiKey =
      webhookConfig || resendApiKey ? undefined : this.getBrevoApiKey();
    const brevoSender = brevoApiKey ? this.getBrevoSender() : null;
    const transporter =
      webhookConfig || resendApiKey || (brevoApiKey && brevoSender)
        ? null
        : this.initTransporter();

    if (
      !webhookConfig &&
      !resendApiKey &&
      !(brevoApiKey && brevoSender) &&
      !transporter
    ) {
      this.logger.error('Hệ thống chưa cấu hình dịch vụ gửi mail.');
      throw new BadRequestException(
        'Dịch vụ gửi email tạm thời không khả dụng. Vui lòng thử lại sau.',
      );
    }

    try {
      if (webhookConfig) {
        await this.sendViaWebhook({ ...webhookConfig, ...params });
      } else if (resendApiKey) {
        await this.sendViaResend({ apiKey: resendApiKey, ...params });
      } else if (brevoApiKey && brevoSender) {
        await this.sendViaBrevo({
          apiKey: brevoApiKey,
          sender: brevoSender,
          ...params,
        });
      } else if (transporter) {
        await this.sendViaSmtp({ transporter, ...params });
      }
      this.logger.log(`${params.successLog}: ${params.to}`);
      return true;
    } catch (err: unknown) {
      const errMsg = (err as Error)?.message || 'Lỗi gửi email';
      this.logger.error(`${params.errorLogPrefix} [${params.to}]: ${errMsg}`);
      throw new BadRequestException(params.errorUserMessage);
    }
  }

  async sendOtpEmail(to: string, fullName: string, otp: string): Promise<boolean> {
    const safeOtp = this.escapeHtml(otp);
    const html = this.renderOtpEmailShell({
      title: 'Mã xác nhận đăng ký TKU Chemistry Center',
      badgeLabel: 'Xác nhận đăng ký',
      greetingName: fullName,
      bodyHtml: `
        <p style="font-size: 14.5px; color: #334155; margin: 0 0 18px;">
          Chào mừng bạn đến với nền tảng học tập Hóa học <strong>TKU Chemistry Center</strong>. Để hoàn tất tạo tài khoản học viên và bắt đầu lộ trình học tập, vui lòng nhập mã xác nhận dưới đây:
        </p>
        ${this.renderOtpCodeBox(safeOtp)}
        ${this.renderEmailNoticeBox(
          'Vui lòng giữ bí mật mã xác nhận này và không chia sẻ cho bất kỳ ai khác.',
        )}`,
    });

    const text = `Xin chào ${fullName},

Chào mừng bạn đến với nền tảng học tập Hóa học TKU Chemistry Center.
Mã xác nhận (OTP) hoàn tất đăng ký của bạn là: ${otp}

Mã có hiệu lực trong vòng 5 phút. Vui lòng không chia sẻ mã này cho người khác.

Trân trọng,
TKU Chemistry Center`;

    return this.sendTemplatedEmail({
      to,
      subject: `TKU Chemistry Center - Mã xác nhận đăng ký: ${otp}`,
      text,
      html,
      successLog: 'Đã gửi email OTP thành công tới',
      errorLogPrefix: 'Gửi email OTP thất bại tới',
      errorUserMessage:
        'Không thể gửi mã xác thực tới email của bạn vào lúc này. Vui lòng thử lại sau.',
    });
  }

  async sendPasswordResetOtpEmail(
    to: string,
    fullName: string,
    otp: string,
  ): Promise<boolean> {
    const safeOtp = this.escapeHtml(otp);
    const html = this.renderOtpEmailShell({
      title: 'Đặt lại mật khẩu TKU Chemistry Center',
      badgeLabel: 'Đặt lại mật khẩu',
      greetingName: fullName,
      bodyHtml: `
        <p style="font-size: 14.5px; color: #334155; margin: 0 0 18px;">
          Chúng tôi vừa nhận được yêu cầu đặt lại mật khẩu cho tài khoản học tập <strong>TKU Chemistry Center</strong> của bạn. Vui lòng nhập mã xác nhận dưới đây để tiếp tục:
        </p>
        ${this.renderOtpCodeBox(safeOtp)}
        ${this.renderEmailNoticeBox(
          'Nếu bạn không thực hiện yêu cầu đặt lại mật khẩu, bạn có thể bỏ qua email này — mật khẩu hiện tại của bạn vẫn giữ nguyên.',
        )}`,
    });

    const text = `Xin chào ${fullName},

Chúng tôi đã nhận được yêu cầu đặt lại mật khẩu cho tài khoản TKU Chemistry Center của bạn.
Mã xác nhận (OTP) đặt lại mật khẩu của bạn là: ${otp}

Mã này có hiệu lực trong vòng 5 phút. Nếu bạn không yêu cầu, bạn có thể bỏ qua thư này.

Trân trọng,
TKU Chemistry Center`;

    return this.sendTemplatedEmail({
      to,
      subject: `TKU Chemistry Center - Mã đặt lại mật khẩu: ${otp}`,
      text,
      html,
      successLog: 'Đã gửi email OTP đặt lại mật khẩu tới',
      errorLogPrefix: 'Gửi email OTP đặt lại mật khẩu thất bại tới',
      errorUserMessage:
        'Không thể gửi mã xác thực đặt lại mật khẩu vào lúc này. Vui lòng thử lại sau.',
    });
  }

  async sendNewDeviceOtpEmail(
    to: string,
    fullName: string,
    otp: string,
    deviceName: string,
    ipAddress?: string,
  ): Promise<boolean> {
    const safeOtp = this.escapeHtml(otp);
    const safeDeviceName = this.escapeHtml(deviceName || 'Thiết bị không xác định');
    const safeIpAddress = this.escapeHtml(this.formatIpDisplay(ipAddress));
    const nowFormatted = new Date().toLocaleString('vi-VN', {
      timeZone: 'Asia/Ho_Chi_Minh',
      dateStyle: 'full',
      timeStyle: 'medium',
    });

    const html = this.renderOtpEmailShell({
      title: 'Xác nhận đăng nhập TKU Chemistry Center',
      badgeLabel: 'Xác nhận thiết bị',
      greetingName: fullName,
      bodyHtml: `
        <p style="font-size: 14.5px; color: #334155; margin: 0 0 16px;">
          Tài khoản học tập TKU của bạn đang thực hiện đăng nhập trên một thiết bị hoặc trình duyệt mới:
        </p>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; margin-bottom: 18px;">
          <tr>
            <td style="padding: 14px 18px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="font-size: 13px;">
                <tr>
                  <td style="padding: 4px 0; color: #64748b; width: 92px; vertical-align: top;">Thiết bị</td>
                  <td style="padding: 4px 0; color: #0f172a; font-weight: 600; text-align: right;">${safeDeviceName}</td>
                </tr>
                <tr>
                  <td style="padding: 4px 0; color: #64748b; border-top: 1px solid #e2e8f0; vertical-align: top;">Địa chỉ IP</td>
                  <td style="padding: 4px 0; color: #0f172a; font-weight: 600; text-align: right; border-top: 1px solid #e2e8f0;">${safeIpAddress}</td>
                </tr>
                <tr>
                  <td style="padding: 4px 0; color: #64748b; border-top: 1px solid #e2e8f0; vertical-align: top;">Thời gian</td>
                  <td style="padding: 4px 0; color: #0f172a; font-weight: 600; text-align: right; border-top: 1px solid #e2e8f0;">${this.escapeHtml(nowFormatted)}</td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
        <p style="font-size: 14.5px; color: #334155; margin: 0 0 4px;">
          Vui lòng nhập mã xác nhận 6 số dưới đây để tiếp tục vào lớp học:
        </p>
        ${this.renderOtpCodeBox(safeOtp)}
        ${this.renderEmailNoticeBox(
          'Nếu bạn không thực hiện đăng nhập này, vui lòng bỏ qua email và đổi mật khẩu tài khoản để bảo vệ dữ liệu học tập của bạn.',
        )}`,
    });

    const text = `Xin chào ${fullName},

Tài khoản học tập TKU của bạn đang thực hiện đăng nhập từ một thiết bị mới:
- Thiết bị: ${deviceName}
- IP: ${ipAddress || 'Không xác định'}
- Thời gian: ${nowFormatted}

Mã xác nhận (OTP) đăng nhập của bạn là: ${otp} (hiệu lực 5 phút).

Nếu không phải bạn thực hiện, vui lòng bỏ qua email và đổi mật khẩu tài khoản.

Trân trọng,
TKU Chemistry Center`;

    return this.sendTemplatedEmail({
      to,
      subject: `TKU Chemistry Center - Mã xác nhận đăng nhập: ${otp}`,
      text,
      html,
      successLog: 'Đã gửi email OTP xác thực thiết bị mới tới',
      errorLogPrefix: 'Gửi email OTP xác thực thiết bị thất bại tới',
      errorUserMessage:
        'Không thể gửi mã xác thực thiết bị mới vào lúc này. Vui lòng thử lại sau.',
    });
  }
}


