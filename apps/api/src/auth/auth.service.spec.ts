import { Test, TestingModule } from '@nestjs/testing';
import { describe, beforeEach, it, expect, vi } from 'vitest';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { AuthService } from './auth.service.js';
import { AuthSecurityStore } from './auth-security.store.js';
import { CloudinaryService } from '../cloudinary/cloudinary.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { MailService } from '../mail/mail.service.js';

describe('AuthService', () => {
  let service: AuthService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        AuthSecurityStore,
        {
          provide: PrismaService,
          useValue: {
            user: {
              findUnique: vi.fn(),
              create: vi.fn(),
              update: vi.fn(),
            },
            userDevice: {
              findMany: vi.fn().mockResolvedValue([]),
              findFirst: vi.fn(),
              findUnique: vi.fn(),
              upsert: vi.fn(),
              update: vi.fn(),
              updateMany: vi.fn(),
            },
            authToken: {
              findFirst: vi.fn(),
              findUnique: vi.fn(),
              create: vi.fn(),
              update: vi.fn(),
              updateMany: vi.fn(),
              deleteMany: vi.fn().mockResolvedValue({ count: 0 }),
            },
            authSecurityState: {
              findUnique: vi.fn().mockResolvedValue(null),
              upsert: vi.fn().mockResolvedValue(null),
              deleteMany: vi.fn().mockResolvedValue({ count: 0 }),
            },
          },
        },
        {
          provide: JwtService,
          useValue: {
            signAsync: vi.fn().mockResolvedValue('test_token'),
            verifyAsync: vi.fn().mockResolvedValue({ sub: '1', email: 'test@example.com' }),
          },
        },
        {
          provide: MailService,
          useValue: {
            isConfigured: vi.fn().mockReturnValue(true),
            sendOtpEmail: vi.fn().mockResolvedValue(true),
            sendPasswordResetOtpEmail: vi.fn().mockResolvedValue(true),
            sendNewDeviceOtpEmail: vi.fn().mockResolvedValue(true),
          },
        },
        {
          provide: CloudinaryService,
          useValue: {
            uploadImage: vi.fn().mockResolvedValue('https://res.cloudinary.com/demo/image.png'),
          },
        },
        {
          provide: ConfigService,
          useValue: {
            get: vi.fn((key: string) => {
              if (key === 'JWT_SECRET') return 'test_jwt_secret_12345678901234567890';
              if (key === 'JWT_REFRESH_SECRET') return 'test_refresh_secret_1234567890123456';
              return null;
            }),
          },
        },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
