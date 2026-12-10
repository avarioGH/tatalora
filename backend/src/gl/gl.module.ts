import { Module } from '@nestjs/common';
import { GlService } from './gl.service';
import { CoaService } from '../accounting/coa.service';
import { ReconciliationService } from './reconciliation.service';

import { PrismaModule } from '../prisma/prisma.module';

import { GlController } from './gl.controller';

@Module({
  imports: [PrismaModule],
  controllers: [GlController],
  providers: [GlService, CoaService, ReconciliationService],
  exports: [GlService, CoaService, ReconciliationService],
})
export class GlModule {}
