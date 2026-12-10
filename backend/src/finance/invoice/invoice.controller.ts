import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { PermissionsGuard } from '../../auth/permissions.guard';
import { Permissions } from '../../auth/permissions.decorator';
import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
  DefaultValuePipe,
  ParseIntPipe,
} from '@nestjs/common';
import { InvoiceService } from './invoice.service';
import { PrismaService } from '../../prisma/prisma.service';

@Controller('finance/invoices')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class InvoiceController {
  constructor(
    private service: InvoiceService,
    private prisma: PrismaService,
  ) {}

  @Permissions('invoice.create')
  @Post()
  createStandardInvoice(@Request() req: any, @Body() data: any) {
    const companyId = req.user.company_id || req.user.companyId;
    const userId = req.user.userId || req.user.id;
    return this.service.create(companyId, data, userId);
  }

  @Permissions('invoice.create')
  @Post('bulk-import')
  bulkImport(@Request() req: any, @Body() body: { invoices: any[] }) {
    const companyId = req.user.company_id || req.user.companyId;
    const userId = req.user.userId || req.user.id;
    return this.service.bulkImport(companyId, body?.invoices || [], userId);
  }

  @Permissions('invoice.create')
  @Post('from-so')
  create(
    @Request() req: any,
    @Body()
    data: {
      salesOrderId: string;
      items?: any[];
      notes?: string;
      paymentTerms?: string;
      autoPost?: boolean;
    },
  ) {
    const companyId = req.user.company_id || req.user.companyId;
    const userId = req.user.userId || req.user.id;
    return this.service.createFromSO(companyId, data.salesOrderId, data, userId);
  }

  @Permissions('invoice.create')
  @Post('from-deliveries')
  createFromDeliveries(@Request() req: any, @Body() data: any) {
    const companyId = req.user.company_id || req.user.companyId;
    const userId = req.user.userId || req.user.id;
    return this.service.createFromDeliveries(companyId, data, userId);
  }

  @Permissions('invoice.view')
  @Get()
  async findAll(
    @Request() req: any,
    @Query('type') type?: string,
    @Query('status') status?: string,
    @Query('search') search?: string,
    @Query('customer_id') customerId?: string,
    @Query('supplier_id') supplierId?: string,
    @Query('limit', new DefaultValuePipe(50), ParseIntPipe) limit?: number,
  ) {
    const companyId = req.user.company_id || req.user.companyId;
    const where: any = { company_id: companyId, deleted_at: null };
    if (type) where.type = type;
    if (status && status !== 'Semua') where.status = status;
    if (customerId) where.customer_id = customerId;
    if (supplierId) where.supplier_id = supplierId;
    if (search) {
      where.OR = [
        { invoice_number: { contains: search, mode: 'insensitive' } },
        { customer: { name: { contains: search, mode: 'insensitive' } } },
        { supplier: { name: { contains: search, mode: 'insensitive' } } },
      ];
    }

    const [total, data] = await Promise.all([
      this.prisma.invoice.count({ where }),
      this.prisma.invoice.findMany({
        where,
        take: limit || 50,
        orderBy: [{ invoice_date: 'desc' }, { created_at: 'desc' }],
        include: {
          customer: true,
          supplier: true,
          sales_order: true,
          purchase_order: true,
          items: { include: { product: true } },
        },
      }),
    ]);

    return { total, limit: limit || 50, data };
  }

  @Permissions('invoice.view')
  @Get(':id')
  findOne(@Request() req: any, @Param('id') id: string) {
    const companyId = req.user.company_id || req.user.companyId;
    return this.prisma.invoice.findFirst({
      where: { id, company_id: companyId },
      include: {
        items: { include: { product: true } },
        customer: true,
        supplier: true,
        sales_order: true,
        purchase_order: true,
        payments: true,
        PaymentAllocation: {
          include: {
            payment: true,
            sales_order: true,
          },
        },
      },
    });
  }

  @Permissions('invoice.create')
  @Post(':id/post')
  post(@Request() req: any, @Param('id') id: string) {
    const companyId = req.user.company_id || req.user.companyId;
    const userId = req.user.userId || req.user.id;
    return this.service.post(companyId, id, userId);
  }

  @Permissions('invoice.create')
  @Post(':id/cancel')
  cancel(@Request() req: any, @Param('id') id: string) {
    const companyId = req.user.company_id || req.user.companyId;
    const userId = req.user.userId || req.user.id;
    return this.service.cancel(companyId, id, userId);
  }

  @Permissions('invoice.create')
  @Put(':id')
  update(@Request() req: any, @Param('id') id: string, @Body() data: any) {
    const companyId = req.user.company_id || req.user.companyId;
    return this.service.update(companyId, id, data);
  }

  @Permissions('invoice.create')
  @Delete(':id')
  delete(@Request() req: any, @Param('id') id: string) {
    const companyId = req.user.company_id || req.user.companyId;
    return this.service.delete(companyId, id);
  }
}
