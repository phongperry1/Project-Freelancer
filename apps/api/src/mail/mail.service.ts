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

  private renderOtpEmailShell(params: {
    title: string;
    brandSub: string;
    headerGradient?: string;
    extraCss?: string;
    greetingName: string;
    bodyHtml: string;
    footerNote?: string;
  }): string {
    const safeTitle = this.escapeHtml(params.title);
    const safeBrandSub = this.escapeHtml(params.brandSub);
    const safeName = this.escapeHtml(params.greetingName);
    const gradient =
      params.headerGradient || 'linear-gradient(135deg, #1d68f2 0%, #1754c7 100%)';
    const footer =
      params.footerNote ||
      `Đây là email tự động từ hệ thống TKU, vui lòng không trả lời thư này.<br>© ${new Date().getFullYear()} TKU Chemistry Center. All rights reserved.`;

    return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${safeTitle}</title>
  <style>
    body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #f8fafc; margin: 0; padding: 0; color: #1e293b; }
    .container { max-width: 540px; margin: 30px auto; background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 16px rgba(0,0,0,0.06); border: 1px solid #e2e8f0; }
    .header { background: ${gradient}; color: #ffffff; padding: 28px 24px; text-align: center; }
    .brand-title { font-size: 24px; font-weight: 800; letter-spacing: -0.02em; margin: 0; }
    .brand-sub { font-size: 11px; letter-spacing: 0.1em; opacity: 0.9; margin-top: 4px; font-weight: 600; text-transform: uppercase; }
    .content { padding: 32px 28px; line-height: 1.6; }
    .greeting { font-size: 17px; font-weight: 700; color: #0f172a; margin-bottom: 12px; }
    .desc { font-size: 14.5px; color: #475569; margin-bottom: 24px; }
    .otp-wrapper { text-align: center; margin: 28px 0; }
    .otp-code { display: inline-block; font-size: 32px; font-weight: 800; letter-spacing: 8px; color: #1d68f2; background-color: #eff6ff; padding: 14px 28px; border-radius: 10px; border: 2px dashed #93c5fd; }
    .note { font-size: 13px; color: #64748b; background-color: #f1f5f9; padding: 12px 16px; border-radius: 8px; margin-top: 24px; }
    .footer { text-align: center; padding: 20px; font-size: 12px; color: #94a3b8; border-top: 1px solid #f1f5f9; }
    ${params.extraCss || ''}
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div class="brand-title">TKU CHEMISTRY CENTER</div>
      <div class="brand-sub">${safeBrandSub}</div>
    </div>
    <div class="content">
      <div class="greeting">Xin chào ${safeName},</div>
      ${params.bodyHtml}
    </div>
    <div class="footer">${footer}</div>
  </div>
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
      priority: 'high',
      headers: {
        'X-Priority': '1 (Highest)',
        'X-MSMail-Priority': 'High',
        Importance: 'High',
        'X-Mailer': 'TKU-Learning-Platform',
      },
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
      title: 'Mã xác thực đăng ký TKU',
      brandSub: 'Tư Duy • Kiến Thức • Ước Mơ',
      greetingName: fullName,
      bodyHtml: `
        <div class="desc">
          Cảm ơn bạn đã lựa chọn nền tảng học tập Hóa học <strong>TKU</strong>. Để hoàn tất đăng ký tài khoản học sinh, vui lòng nhập mã xác thực (OTP) dưới đây:
        </div>
        <div class="otp-wrapper"><span class="otp-code">${safeOtp}</span></div>
        <div class="note">
          ⏱️ Mã xác thực này có hiệu lực trong vòng <strong>5 phút</strong>.<br>
          🔒 Vì lý do bảo mật, tuyệt đối không chia sẻ mã này cho bất kỳ ai.
        </div>`,
    });

    const text = `Xin chào ${fullName},

Cảm ơn bạn đã đăng ký tài khoản tại TKU Chemistry Center.
Mã xác thực (OTP) hoàn tất đăng ký của bạn là: ${otp}

Mã xác thực này có hiệu lực trong vòng 5 phút. Vì lý do bảo mật, tuyệt đối không chia sẻ mã này cho bất kỳ ai.

Trân trọng,
TKU Chemistry Center
Tư Duy • Kiến Thức • Ước Mơ`;

    return this.sendTemplatedEmail({
      to,
      subject: `[TKU] ${otp} là mã xác thực đăng ký tài khoản của bạn`,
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
      title: 'Khôi phục mật khẩu TKU',
      brandSub: 'Tư Duy • Kiến Thức • Ước Mơ',
      extraCss:
        '.note { background-color: #f8fafc; border-left: 4px solid #1d68f2; border-radius: 4px; } .warning { font-size: 12.5px; color: #b91c1c; margin-top: 14px; }',
      greetingName: fullName,
      bodyHtml: `
        <div class="desc">
          Chúng tôi đã nhận được yêu cầu đặt lại mật khẩu cho tài khoản <strong>TKU</strong> của bạn. Vui lòng nhập mã xác thực (OTP) dưới đây để tiếp tục quá trình khôi phục:
        </div>
        <div class="otp-wrapper"><span class="otp-code">${safeOtp}</span></div>
        <div class="note">
          ⏱️ Mã xác thực này có hiệu lực trong vòng <strong>5 phút</strong>.<br>
          🔒 Tuyệt đối không chia sẻ mã này cho bất kỳ ai để đảm bảo an toàn cho tài khoản của bạn.
        </div>
        <div class="warning">
          Nếu bạn không thực hiện yêu cầu này, vui lòng bỏ qua email hoặc đổi mật khẩu để bảo vệ tài khoản.
        </div>`,
    });

    const text = `Xin chào ${fullName},

Chúng tôi đã nhận được yêu cầu đặt lại mật khẩu cho tài khoản TKU của bạn.
Mã xác thực (OTP) đặt lại mật khẩu của bạn là: ${otp}

Mã xác thực này có hiệu lực trong vòng 5 phút. Nếu bạn không yêu cầu, vui lòng bỏ qua thư này.

Trân trọng,
TKU Chemistry Center
Tư Duy • Kiến Thức • Ước Mơ`;

    return this.sendTemplatedEmail({
      to,
      subject: `[TKU] ${otp} là mã xác thực đặt lại mật khẩu của bạn`,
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
    const safeIpAddress = this.escapeHtml(ipAddress || 'Không xác định');
    const nowFormatted = new Date().toLocaleString('vi-VN', {
      timeZone: 'Asia/Ho_Chi_Minh',
      dateStyle: 'full',
      timeStyle: 'medium',
    });

    const html = this.renderOtpEmailShell({
      title: 'Xác thực thiết bị mới TKU',
      brandSub: 'Cảnh Báo An Ninh • Xác Thực Thiết Bị',
      headerGradient: 'linear-gradient(135deg, #1d68f2 0%, #0d3278 100%)',
      extraCss:
        '.device-box { background-color: #f1f5f9; border-radius: 8px; padding: 14px 18px; margin-bottom: 24px; border-left: 4px solid #3b82f6; font-size: 13.5px; } .device-row { margin: 4px 0; color: #334155; } .device-row strong { color: #0f172a; } .warning { font-size: 13px; color: #b91c1c; background-color: #fef2f2; border: 1px solid #fecaca; padding: 12px 16px; border-radius: 8px; margin-top: 24px; }',
      greetingName: fullName,
      footerNote:
        'Đây là email cảnh báo tự động từ hệ thống bảo mật TKU, vui lòng không trả lời thư này.',
      bodyHtml: `
        <div class="desc">
          Hệ thống phát hiện tài khoản TKU của bạn vừa đăng nhập từ một <strong>thiết bị mới</strong> chưa từng được xác thực trước đây:
        </div>
        <div class="device-box">
          <div class="device-row">📱 <strong>Thiết bị:</strong> ${safeDeviceName}</div>
          <div class="device-row">🌐 <strong>Địa chỉ IP:</strong> ${safeIpAddress}</div>
          <div class="device-row">🕒 <strong>Thời gian:</strong> ${this.escapeHtml(nowFormatted)}</div>
        </div>
        <div class="desc">
          Nếu chính bạn đang thực hiện đăng nhập, vui lòng nhập mã xác thực OTP 6 số dưới đây để cấp quyền cho thiết bị này:
        </div>
        <div class="otp-wrapper"><span class="otp-code">${safeOtp}</span></div>
        <div class="warning">
          ⚠️ Mã OTP có hiệu lực trong <strong>5 phút</strong>.<br>
          Nếu bạn <strong>KHÔNG</strong> thực hiện đăng nhập này, rất có thể mật khẩu của bạn đã bị lộ. Vui lòng đổi mật khẩu ngay lập tức!
        </div>`,
    });

    const text = `Xin chào ${fullName},

Hệ thống phát hiện tài khoản TKU của bạn vừa đăng nhập từ thiết bị mới:
- Thiết bị: ${deviceName}
- IP: ${ipAddress || 'Không xác định'}
- Thời gian: ${nowFormatted}

Mã xác thực (OTP) cho thiết bị mới là: ${otp} (Hiệu lực 5 phút).

Nếu không phải bạn, hãy đổi mật khẩu tài khoản ngay!

Trân trọng,
TKU Chemistry Center`;

    return this.sendTemplatedEmail({
      to,
      subject: `[Bảo Mật TKU] ${otp} là mã xác thực thiết bị mới của bạn`,
      text,
      html,
      successLog: 'Đã gửi email OTP xác thực thiết bị mới tới',
      errorLogPrefix: 'Gửi email OTP xác thực thiết bị thất bại tới',
      errorUserMessage:
        'Không thể gửi mã xác thực thiết bị mới vào lúc này. Vui lòng thử lại sau.',
    });
  }
}


