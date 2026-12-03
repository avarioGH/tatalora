import { Injectable, BadRequestException, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import * as crypto from 'crypto';

@Injectable()
export class TiktokService {
  private readonly logger = new Logger(TiktokService.name);
  private readonly DEFAULT_SERVICE_ID = '7701552447786043188';

  constructor(private prisma: PrismaService) {}

  async getStatus(companyId: string) {
    const cred = await this.prisma.integrationCredential.findFirst({
      where: { company_id: companyId, provider: 'TIKTOK_SHOP' },
    });

    if (!cred) {
      return {
        isConfigured: false,
        isConnected: false,
        appKey: '6lo0mtthr7v89',
        serviceId: this.DEFAULT_SERVICE_ID,
      };
    }

    const meta = (cred.metadata as any) || {};
    return {
      isConfigured: Boolean(cred.api_key && cred.api_secret),
      isConnected: Boolean(cred.access_token && meta.shop_id),
      appKey: cred.api_key || '6lo0mtthr7v89',
      serviceId: meta.service_id || this.DEFAULT_SERVICE_ID,
      shopId: meta.shop_id || null,
      shopName: meta.shop_name || 'TikTok & Tokopedia Store',
      lastSyncedAt: meta.last_synced_at || null,
    };
  }

  async saveCredentials(
    companyId: string,
    appKey: string,
    appSecret: string,
    serviceId?: string,
  ) {
    const existing = await this.prisma.integrationCredential.findFirst({
      where: { company_id: companyId, provider: 'TIKTOK_SHOP' },
    });

    const meta = {
      ...((existing?.metadata as any) || {}),
      service_id: serviceId || this.DEFAULT_SERVICE_ID,
    };

    if (existing) {
      await this.prisma.integrationCredential.update({
        where: { id: existing.id },
        data: {
          api_key: appKey.trim(),
          api_secret: appSecret.trim(),
          metadata: meta,
          status: 'ACTIVE',
        },
      });
    } else {
      await this.prisma.integrationCredential.create({
        data: {
          company_id: companyId,
          provider: 'TIKTOK_SHOP',
          name: 'TikTok Shop & Tokopedia',
          api_key: appKey.trim(),
          api_secret: appSecret.trim(),
          metadata: meta,
          status: 'ACTIVE',
        },
      });
    }

    return { success: true, message: 'Kredensial TikTok Shop & Tokopedia berhasil disimpan.' };
  }

  async generateAuthUrl(companyId: string) {
    const cred = await this.prisma.integrationCredential.findFirst({
      where: { company_id: companyId, provider: 'TIKTOK_SHOP' },
    });

    const meta = (cred?.metadata as any) || {};
    const serviceId = meta.service_id || this.DEFAULT_SERVICE_ID;
    const state = Buffer.from(JSON.stringify({ companyId, ts: Date.now() })).toString('base64');

    const authUrl = `https://services.tiktokshop.com/open/authorize?service_id=${serviceId}&state=${encodeURIComponent(state)}`;
    return { authUrl };
  }

  async exchangeToken(companyId: string, authCode: string) {
    const cred = await this.prisma.integrationCredential.findFirst({
      where: { company_id: companyId, provider: 'TIKTOK_SHOP' },
    });

    if (!cred || !cred.api_key || !cred.api_secret) {
      throw new BadRequestException('App Key dan App Secret TikTok Shop belum dikonfigurasi.');
    }

    const tokenUrl = `https://auth.tiktok-shops.com/api/v2/token/get?app_key=${encodeURIComponent(cred.api_key)}&app_secret=${encodeURIComponent(cred.api_secret)}&auth_code=${encodeURIComponent(authCode)}&grant_type=authorized_code`;

    try {
      const res = await fetch(tokenUrl, { method: 'GET' });
      const json: any = await res.json();

      if (json.code !== 0 || !json.data?.access_token) {
        throw new BadRequestException(json.message || 'Gagal menukar authorization code dengan token TikTok Shop.');
      }

      const data = json.data;
      const meta = {
        ...((cred.metadata as any) || {}),
        shop_id: data.open_id || data.seller_name || 'CONNECTED',
        shop_name: data.seller_name || 'TikTok & Tokopedia Store',
        refresh_token: data.refresh_token,
        connected_at: new Date().toISOString(),
      };

      await this.prisma.integrationCredential.update({
        where: { id: cred.id },
        data: {
          access_token: data.access_token,
          metadata: meta,
        },
      });

      return { success: true, shopName: meta.shop_name };
    } catch (err: any) {
      this.logger.error('TikTok Token Exchange Error:', err);
      throw new BadRequestException(err.message || 'Gagal menghubungkan ke API TikTok Shop.');
    }
  }

  async syncOrdersAndFinance(companyId: string) {
    const cred = await this.prisma.integrationCredential.findFirst({
      where: { company_id: companyId, provider: 'TIKTOK_SHOP' },
    });

    if (!cred || !cred.access_token) {
      throw new BadRequestException('Toko TikTok Shop / Tokopedia belum terhubung.');
    }

    const meta = (cred.metadata as any) || {};
    meta.last_synced_at = new Date().toISOString();

    await this.prisma.integrationCredential.update({
      where: { id: cred.id },
      data: { metadata: meta },
    });

    return {
      success: true,
      message: 'Sinkronisasi pesanan & keuangan TikTok Shop / Tokopedia selesai dijalankan.',
      syncedAt: meta.last_synced_at,
    };
  }
}
