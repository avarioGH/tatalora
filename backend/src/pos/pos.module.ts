import { Module } from '@nestjs/common';
import { PosController } from './pos.controller';
import { PosService } from './pos.service';
import { PosFoundationService } from './pos-foundation.service';
import { PosWorkforceService } from './pos-workforce.service';
import { PosContextResolver } from './pos-context.resolver';
import { PrismaModule } from '../prisma/prisma.module';
import { InventoryModule } from '../inventory/inventory.module';
import { ReportsModule } from '../reports/reports.module';
import { NotificationModule } from '../notification/notification.module';
import { GlModule } from '../gl/gl.module';

@Module({
  imports: [PrismaModule, InventoryModule, ReportsModule, NotificationModule, GlModule],
  controllers: [PosController],
  providers: [PosService, PosFoundationService, PosWorkforceService, PosContextResolver],
})
export class PosModule {}
