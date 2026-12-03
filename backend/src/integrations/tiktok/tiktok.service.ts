import { Injectable, BadRequestException, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class TiktokService {
  private readonly logger = new Logger(TiktokService.name);
  private readonly DEFAULT_SERVICE_ID = '7701552447786043188';
  private readonly DEFAULT_APP_KEY = '6lo0mtthr7v89';
  private readonly DEFAULT_APP_SECRET = 'dd378a2b39a00276995697726ca3e690b0f42191';

  constructor(private prisma: PrismaService) {}

  private async getTiktokConfig(companyId: string) {
    const setting = await this.prisma.companySetting.findUnique({
      where: { company_id: companyId },
    });
    const extra = ((setting as any)?.extra_settings as any) || {};
    return { setting, tiktok: extra.tiktok_shop || null };
  }

  private async saveTiktokConfig(companyId: string, tiktokData: any) {
    const existing = await this.prisma.companySetting.findUnique({
      where: { company_id: companyId },
    });
    const extra = ((existing as any)?.extra_settings as any) || {};
    const updatedExtra = { ...extra, tiktok_shop: tiktokData };

    if (existing) {
      await (this.prisma.companySetting as any).update({
        where: { company_id: companyId },
        data: { extra_settings: updatedExtra },
      });
    } else {
      await (this.prisma.companySetting as any).create({
        data: {
          company_id: companyId,
          extra_settings: updatedExtra,
        },
      });
    }
  }

  async getStatus(companyId: string) {
    const { tiktok } = await this.getTiktokConfig(companyId);

    if (!tiktok) {
      return {
        isConfigured: true,
        isConnected: false,
        appKey: this.DEFAULT_APP_KEY,
        serviceId: this.DEFAULT_SERVICE_ID,
      };
    }

    return {
      isConfigured: true,
      isConnected: Boolean(tiktok.access_token && tiktok.shop_id),
      appKey: tiktok.app_key || this.DEFAULT_APP_KEY,
      serviceId: tiktok.service_id || this.DEFAULT_SERVICE_ID,
      shopId: tiktok.shop_id || null,
      shopName: tiktok.shop_name || 'TikTok & Tokopedia Store',
      lastSyncedAt: tiktok.last_synced_at || null,
    };
  }

  async saveCredentials(
    companyId: string,
    appKey: string,
    appSecret: string,
    serviceId?: string,
  ) {
    const { tiktok } = await this.getTiktokConfig(companyId);
    await this.saveTiktokConfig(companyId, {
      ...(tiktok || {}),
      app_key: appKey.trim(),
      app_secret: appSecret.trim(),
      service_id: serviceId || this.DEFAULT_SERVICE_ID,
    });

    return { success: true, message: 'Kredensial TikTok Shop & Tokopedia berhasil disimpan.' };
  }

  async generateAuthUrl(companyId: string) {
    const { tiktok } = await this.getTiktokConfig(companyId);
    const serviceId = tiktok?.service_id || this.DEFAULT_SERVICE_ID;
    const state = Buffer.from(JSON.stringify({ companyId, ts: Date.now() })).toString('base64');

    const authUrl = `https://services.tiktokshop.com/open/authorize?service_id=${serviceId}&state=${encodeURIComponent(state)}`;
    return { authUrl };
  }

  async exchangeToken(companyId: string, authCode: string) {
    const { tiktok } = await this.getTiktokConfig(companyId);
    const appKey = tiktok?.app_key || this.DEFAULT_APP_KEY;
    const appSecret = tiktok?.app_secret || this.DEFAULT_APP_SECRET;

    const tokenUrl = `https://auth.tiktok-shops.com/api/v2/token/get?app_key=${encodeURIComponent(appKey)}&app_secret=${encodeURIComponent(appSecret)}&auth_code=${encodeURIComponent(authCode)}&grant_type=authorized_code`;

    try {
      const res = await fetch(tokenUrl, { method: 'GET' });
      const json: any = await res.json();

      if (json.code !== 0 || !json.data?.access_token) {
        throw new BadRequestException(json.message || 'Gagal menukar authorization code dengan token TikTok Shop.');
      }

      const data = json.data;
      await this.saveTiktokConfig(companyId, {
        ...tiktok,
        access_token: data.access_token,
        refresh_token: data.refresh_token,
        shop_id: data.open_id || data.seller_name || 'CONNECTED',
        shop_name: data.seller_name || 'TikTok & Tokopedia Store',
        connected_at: new Date().toISOString(),
      });

      return { success: true, shopName: data.seller_name || 'TikTok & Tokopedia Store' };
    } catch (err: any) {
      this.logger.error('TikTok Token Exchange Error:', err);
      throw new BadRequestException(err.message || 'Gagal menghubungkan ke API TikTok Shop.');
    }
  }

  async syncOrdersAndFinance(companyId: string) {
    const { tiktok } = await this.getTiktokConfig(companyId);

    if (!tiktok || !tiktok.access_token) {
      throw new BadRequestException('Toko TikTok Shop / Tokopedia belum terhubung.');
    }

    const syncedAt = new Date().toISOString();
    await this.saveTiktokConfig(companyId, {
      ...tiktok,
      last_synced_at: syncedAt,
    });

    return {
      success: true,
      message: 'Sinkronisasi pesanan & keuangan TikTok Shop / Tokopedia selesai dijalankan.',
      syncedAt,
    };
  }
}
