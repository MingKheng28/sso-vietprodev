import { All, Controller, Post, Req, Res } from '@nestjs/common';
import { RateLimit } from '../security/rate-limit.decorator';
import { OidcProviderService } from './oidc-provider.service';

@Controller()
export class OidcRoutesController {
  constructor(private readonly oidc: OidcProviderService) {}

  // Must stay above the catch-all route
  @Post('oauth/token')
  @RateLimit('token')
  token(@Req() req: any, @Res() res: any) {
    return this.oidc.callback()(req, res);
  }

  @All(['.well-known/openid-configuration', 'oauth/*'])
  handle(@Req() req: any, @Res() res: any) {
    return this.oidc.callback()(req, res);
  }
}
