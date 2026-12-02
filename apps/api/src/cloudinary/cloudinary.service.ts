import { Injectable, BadRequestException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { v2 as cloudinary, type UploadApiOptions, type UploadApiResponse } from 'cloudinary';
import {
  validateDocumentUpload,
  validateImageUpload,
  validateVideoUpload,
} from '../common/file-validation.util.js';

export interface UploadedFileDto {
  fieldname: string;
  originalname: string;
  encoding: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

@Injectable()
export class CloudinaryService {
  private readonly logger = new Logger(CloudinaryService.name);

  constructor(private readonly configService: ConfigService) {
    cloudinary.config({
      cloud_name: this.configService.get<string>('CLOUDINARY_CLOUD_NAME'),
      api_key: this.configService.get<string>('CLOUDINARY_API_KEY'),
      api_secret: this.configService.get<string>('CLOUDINARY_API_SECRET'),
      secure: true,
    });
  }

  private getCloudinaryCredentials(): { cloudName: string; apiKey: string; apiSecret: string } | null {
    const cloudName = this.configService.get<string>('CLOUDINARY_CLOUD_NAME');
    const apiKey = this.configService.get<string>('CLOUDINARY_API_KEY');
    const apiSecret = this.configService.get<string>('CLOUDINARY_API_SECRET');
    if (!cloudName || !apiKey || !apiSecret) {
      return null;
    }
    return { cloudName, apiKey, apiSecret };
  }

  private assertCloudinaryConfigured(): void {
    if (!this.getCloudinaryCredentials()) {
      throw new BadRequestException(
        'Hệ thống chưa được cấu hình dịch vụ lưu trữ tệp tin.',
      );
    }
  }

  private uploadBufferStream(
    buffer: Buffer,
    uploadOptions: UploadApiOptions,
    logLabel: string,
    errorMessage: string,
  ): Promise<UploadApiResponse> {
    this.assertCloudinaryConfigured();
    return new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        uploadOptions,
        (error, result?: UploadApiResponse) => {
          if (error || !result) {
            if (error) {
              this.logger.warn(`Cloudinary ${logLabel} upload failed: ${error.message}`);
            }
            return reject(new BadRequestException(errorMessage));
          }
          resolve(result);
        },
      );
      uploadStream.end(buffer);
    });
  }

  async uploadImage(
    file: UploadedFileDto,
    folder: string = 'courses',
    options?: { allowPdf?: boolean },
  ): Promise<string> {
    const { isPdf } = validateImageUpload(file, options);
    const result = await this.uploadBufferStream(
      file.buffer,
      {
        folder: `tku-learning/${folder}`,
        resource_type: isPdf ? 'auto' : 'image',
        ...(isPdf ? {} : { transformation: [{ quality: 'auto', fetch_format: 'auto' }] }),
      },
      'image',
      'Không thể tải ảnh lên máy chủ lưu trữ.',
    );
    return result.secure_url;
  }

  async uploadVideo(
    file: UploadedFileDto,
    folder: string = 'lessons',
  ): Promise<string> {
    validateVideoUpload(file);
    const result = await this.uploadBufferStream(
      file.buffer,
      {
        folder: `tku-learning/${folder}`,
        resource_type: 'video',
      },
      'video',
      'Không thể tải video lên máy chủ lưu trữ.',
    );
    return result.secure_url;
  }

  async uploadDocument(
    file: UploadedFileDto,
    folder: string = 'documents',
  ): Promise<{ url: string; originalname: string }> {
    validateDocumentUpload(file);
    const originalname = file.originalname || 'document';
    const result = await this.uploadBufferStream(
      file.buffer,
      {
        folder: `tku-learning/${folder}`,
        resource_type: 'auto',
        use_filename: true,
        unique_filename: true,
      },
      'document',
      'Không thể tải tài liệu lên máy chủ lưu trữ.',
    );
    return {
      url: result.secure_url,
      originalname,
    };
  }

  /**
   * Tạo URL tải có chữ ký hợp lệ của Cloudinary SDK khi URL tài liệu thuộc đúng
   * tài khoản Cloudinary đã cấu hình (khắc phục lỗi 401 ACL mặc định đối với tệp PDF).
   */
  resolveSignedDownloadUrl(fileUrl: string): string | null {
    const creds = this.getCloudinaryCredentials();
    if (!creds) {
      return null;
    }
    const { cloudName } = creds;

    let parsed: URL;
    try {
      parsed = new URL(fileUrl);
    } catch {
      return null;
    }

    if (parsed.hostname !== 'res.cloudinary.com') {
      return null;
    }

    const segments = parsed.pathname.split('/').filter(Boolean);
    // Định dạng URL chuẩn: /<cloud_name>/<resource_type>/<delivery_type>/[v<ver>/]<public_id...>
    if (segments.length < 4 || segments[0] !== cloudName) {
      return null;
    }

    const resourceType = segments[1];
    const deliveryType = segments[2];
    if (
      (resourceType !== 'raw' && resourceType !== 'image' && resourceType !== 'video') ||
      (deliveryType !== 'upload' && deliveryType !== 'authenticated' && deliveryType !== 'private')
    ) {
      return null;
    }

    let rest = segments.slice(3);
    // Bỏ qua chữ ký hoặc tiền tố version v1234567890
    while (rest.length > 1 && (/^s--[^/]+--$/.test(rest[0]) || /^v\d+$/.test(rest[0]))) {
      rest = rest.slice(1);
    }

    const assetPath = decodeURIComponent(rest.join('/'));
    if (!assetPath) {
      return null;
    }

    const expiresAt = Math.floor(Date.now() / 1000) + 3600;
    if (resourceType === 'raw') {
      return cloudinary.utils.private_download_url(assetPath, '', {
        resource_type: 'raw',
        type: deliveryType,
        expires_at: expiresAt,
      });
    }

    const lastDot = assetPath.lastIndexOf('.');
    const publicId = lastDot > 0 ? assetPath.slice(0, lastDot) : assetPath;
    const format = lastDot > 0 ? assetPath.slice(lastDot + 1) : '';

    return cloudinary.utils.private_download_url(publicId, format, {
      resource_type: resourceType,
      type: deliveryType,
      expires_at: expiresAt,
    });
  }
}
