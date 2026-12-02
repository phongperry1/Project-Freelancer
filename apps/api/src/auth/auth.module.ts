import { Global, Module, type OnModuleInit } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';

import { MailModule } from '../mail/mail.module.js';
import { CloudinaryModule } from '../cloudinary/cloudinary.module.js';
import { AuthController } from './auth.controller.js';
import { AuthSecurityStore } from './auth-security.store.js';
import { AuthService } from './auth.service.js';
import { JwtAuthGuard, RolesGuard } from './guards/index.js';
import { getJwtSecret, validateAuthEnvironment } from './jwt-secret.util.js';

@Global()
@Module({
  imports: [
    MailModule,
    CloudinaryModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: getJwtSecret(configService),
        signOptions: {
          expiresIn: '15m',
          algorithm: 'HS256',
        },
        verifyOptions: {
          algorithms: ['HS256'],
        },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [AuthSecurityStore, AuthService, JwtAuthGuard, RolesGuard],
  exports: [AuthSecurityStore, AuthService, JwtModule, JwtAuthGuard, RolesGuard],
})
export class AuthModule implements OnModuleInit {
  constructor(private readonly configService: ConfigService) {}

  onModuleInit(): void {
    validateAuthEnvironment(this.configService);
  }
}
