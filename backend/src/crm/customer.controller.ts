import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  UseGuards,
  Request,
  Query,
  Param,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PermissionsGuard } from '../auth/permissions.guard';
import { Permissions } from '../auth/permissions.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { CustomerService } from './customer.service';

@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('customers')
export class CustomerController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly customerService: CustomerService,
  ) {}

  @Permissions('crm.customer.view')
  @Get()
  async getCustomers(
    @Request() req,
    @Query('page') page: string = '1',
    @Query('limit') limit: string = '10',
    @Query('search') search?: string,
    @Query('warehouse_id') warehouseId?: string,
  ) {
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, parseInt(limit, 10) || 10);
    return this.customerService.getCustomersWithReceivables(req.user.company_id || req.user.companyId, search, pageNum, limitNum, warehouseId);
  }

  @Permissions('crm.customer.view')
  @Get(':id')
  async getCustomerDetail(@Request() req, @Param('id') id: string) {
    return this.customerService.getCustomerWithFinancials(
      req.user.company_id || req.user.companyId,
      id,
    );
  }

  @Permissions('crm.customer.create')
  @Post()
  async createCustomer(@Request() req, @Body() data: any) {
    let roles: string[] = [];
    if (Array.isArray(data.roles) && data.roles.length > 0) {
      roles = data.roles.map((r: any) => String(r).toUpperCase());
    } else if (data.type) {
      roles = [String(data.type).toUpperCase()];
    } else if (data.is_supplier) {
      roles = ['SUPPLIER'];
    } else {
      roles = ['CUSTOMER'];
    }

    const primaryRole = roles[0] || 'CUSTOMER';
    const companyId = req.user.company_id || req.user.companyId;
    const randSuffix = Math.random().toString(36).substring(2, 6).toUpperCase();
    const prefix = (primaryRole === 'VENDOR' || primaryRole === 'SUPPLIER') ? 'VEND' : (primaryRole === 'CUSTOMER' ? 'CUST' : primaryRole.slice(0, 4));
    const code = data.code || (prefix + '-' + Date.now() + '-' + randSuffix);

    return this.prisma.customer.create({
      data: {
        company_id: companyId,
        code: code,
        name: data.name,
        phone: data.phone || null,
        email: data.email || null,
        address: data.address || null,
        tax_id: data.tax_id || data.npwp || null,
        company_name: data.company_name || data.company || null,
        roles: roles,
        warehouse_id: data.warehouse_id || undefined,
      },
    });
  }

  @Permissions('crm.customer.update')
  @Put(':id')
  async updateCustomer(
    @Request() req,
    @Param('id') id: string,
    @Body() data: any,
  ) {
    const updateData: any = {
      name: data.name,
      phone: data.phone,
      email: data.email,
      address: data.address,
    };
    if (data.company_name !== undefined || data.company !== undefined) {
      updateData.company_name = data.company_name || data.company || null;
    }
    if (data.roles !== undefined && Array.isArray(data.roles)) {
      updateData.roles = data.roles.map((r: any) => String(r).toUpperCase());
    }
    if (data.tax_id !== undefined || data.npwp !== undefined) {
      updateData.tax_id = data.tax_id || data.npwp || null;
    }

    return this.prisma.customer.update({
      where: { id, company_id: req.user.company_id || req.user.companyId },
      data: updateData,
    });
  }

  @Permissions('crm.customer.delete')
  @Delete(':id')
  async deleteCustomer(@Request() req, @Param('id') id: string) {
    return this.prisma.customer.delete({
      where: { id, company_id: req.user.company_id || req.user.companyId },
    });
  }
}
