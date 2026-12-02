import { Test, TestingModule } from '@nestjs/testing';
import { describe, beforeEach, it, expect, vi } from 'vitest';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Reflector } from '@nestjs/core';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

describe('AuthController', () => {
  let controller: AuthController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        Reflector,
        {
          provide: AuthService,
          useValue: {
            login: vi.fn(),
            refreshAccessToken: vi.fn(),
            checkSession: vi.fn(),
            logout: vi.fn(),
          },
        },
        {
          provide: JwtService,
          useValue: {
            verifyAsync: vi.fn(),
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
        {
          provide: PrismaService,
          useValue: {
            user: { findUnique: vi.fn() },
            userDevice: { findFirst: vi.fn() },
          },
        },
      ],
    }).compile();

    controller = module.get<AuthController>(AuthController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
