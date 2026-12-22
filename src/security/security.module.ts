import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { DatabaseModule } from '../database/database.module';
import { BruteForceProtectionService } from './brute-force-protection.service';
import { TimingSafeService } from './timing-safe.service';
import { CsrfMiddleware } from './csrf.middleware';
import { RateLimitGuard } from './rate-limit.guard';

@Module({
  imports: [
    DatabaseModule,
    // Async so that values from .env are loaded before the limits are read
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const ttl = config.getOrThrow<number>('SSO_RATE_LIMIT_TTL');
        return {
          skipIf: () => !config.getOrThrow<boolean>('SSO_RATE_LIMIT_ENABLED'),
          throttlers: [
            { name: 'short', ttl, limit: config.getOrThrow<number>('SSO_RATE_LIMIT_SHORT_LIMIT') },
            { name: 'login', ttl, limit: config.getOrThrow<number>('SSO_RATE_LIMIT_LOGIN_LIMIT') },
            { name: 'token', ttl, limit: config.getOrThrow<number>('SSO_RATE_LIMIT_TOKEN_LIMIT') },
          ],
        };
      },
    }),
  ],
  providers: [
    BruteForceProtectionService,
    TimingSafeService,
    CsrfMiddleware,
    { provide: APP_GUARD, useClass: RateLimitGuard },
  ],
  exports: [BruteForceProtectionService, TimingSafeService, CsrfMiddleware, ThrottlerModule],
})
export class SecurityModule {}
