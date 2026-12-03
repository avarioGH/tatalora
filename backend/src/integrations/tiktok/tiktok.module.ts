import { Module } from '@nestjs/common';
import { TiktokController, TiktokWebhookController } from './tiktok.controller';
import { TiktokService } from './tiktok.service';
import { PrismaModule } from '../../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [TiktokController, TiktokWebhookController],
  providers: [TiktokService],
  exports: [TiktokService],
})
export class TiktokModule {}
