import {
  Controller,
  Get,
  Post,
  Body,
  UseGuards,
  Request,
} from '@nestjs/common';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { TiktokService } from './tiktok.service';

@UseGuards(JwtAuthGuard)
@Controller('integrations/tiktok')
export class TiktokController {
  constructor(private readonly tiktokService: TiktokService) {}

  @Get('status')
  async getStatus(@Request() req: any) {
    return this.tiktokService.getStatus(req.user.company_id || req.user.companyId);
  }

  @Post('save-credentials')
  async saveCredentials(
    @Request() req: any,
    @Body() body: { appKey: string; appSecret: string; serviceId?: string },
  ) {
    return this.tiktokService.saveCredentials(
      req.user.company_id || req.user.companyId,
      body.appKey,
      body.appSecret,
      body.serviceId,
    );
  }

  @Post('auth-url')
  async getAuthUrl(@Request() req: any) {
    return this.tiktokService.generateAuthUrl(req.user.company_id || req.user.companyId);
  }

  @Post('callback')
  async handleCallback(
    @Request() req: any,
    @Body() body: { code: string },
  ) {
    return this.tiktokService.exchangeToken(
      req.user.company_id || req.user.companyId,
      body.code,
    );
  }

  @Post('sync')
  async syncData(@Request() req: any) {
    return this.tiktokService.syncOrdersAndFinance(req.user.company_id || req.user.companyId);
  }
}

@Controller('integrations/tiktok/webhook')
export class TiktokWebhookController {
  @Post()
  async handleWebhook(@Body() body: any) {
    console.log('[TikTok Webhook Received]', JSON.stringify(body));
    return { code: 0, message: 'success' };
  }
}
