import { ExecutionContext, Injectable } from '@nestjs/common';
import {
  ThrottlerException,
  ThrottlerGuard,
  ThrottlerLimitDetail,
  ThrottlerRequest,
} from '@nestjs/throttler';
import { RATE_LIMIT_KEY, RateLimitName } from './rate-limit.decorator';

@Injectable()
export class RateLimitGuard extends ThrottlerGuard {
  // ThrottlerGuard runs every configured limit on every route; keep only the one the route asked for
  protected async handleRequest(request: ThrottlerRequest): Promise<boolean> {
    const name = this.reflector.getAllAndOverride<RateLimitName | undefined>(RATE_LIMIT_KEY, [
      request.context.getHandler(),
      request.context.getClass(),
    ]);
    return request.throttler.name === name ? super.handleRequest(request) : true;
  }

  protected async throwThrottlingException(
    context: ExecutionContext,
    detail: ThrottlerLimitDetail,
  ): Promise<void> {
    context.switchToHttp().getResponse().header('Retry-After', String(detail.timeToBlockExpire));
    throw new ThrottlerException('Quá nhiều yêu cầu. Vui lòng thử lại sau ít phút.');
  }
}
