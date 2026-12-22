import { SetMetadata } from '@nestjs/common';

export type RateLimitName = 'short' | 'login' | 'token';

export const RATE_LIMIT_KEY = 'sso:rate-limit';

/** Applies one of the limits configured in SecurityModule. Routes without it are not limited. */
export const RateLimit = (name: RateLimitName) => SetMetadata(RATE_LIMIT_KEY, name);
