import { PermissionsGuard } from '../auth/permissions.guard';
import { Permissions } from '../auth/permissions.decorator';
import {
  Controller,
  Post,
  Body,
  UseGuards,
  Request,
  Get,
  Query,
  Patch,
  Param,
  Delete,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PosService } from './pos.service';
import { PosFoundationService } from './pos-foundation.service';
import { PosWorkforceService } from './pos-workforce.service';
import {
  CloseShiftDto,
  OpenShiftDto,
  PosCheckoutDto,
  PosHistoryQueryDto,
} from './dto/pos.dto';
import {
  AssignOutletEmployeeDto,
  CreateOutletDto,
  CreateTerminalDto,
  UpdateOutletDto,
  UpdateTerminalDto,
  UpsertPaymentMappingDto,
  UpsertPosSettingDto,
} from './dto/pos-foundation.dto';
import {
  AttendanceCorrectionDto,
  ClockInDto,
  CreateAvailabilityDto,
  CreateHandoverDto,
  CreateLeaveRequestDto,
  CreatePicAssignmentDto,
  CreateShiftSwapDto,
  CreateShiftTemplateDto,
  CreateWorkScheduleDto,
  DecideApprovalDto,
  RespondShiftSwapDto,
  UpdateShiftTemplateDto,
} from './dto/pos-workforce.dto';

@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('pos')
export class PosController {
  constructor(
    private readonly posService: PosService,
    private readonly foundationService: PosFoundationService,
    private readonly workforceService: PosWorkforceService,
  ) {}

  @Permissions('pos.create')
  @Post('checkout')
  async checkout(@Request() req, @Body() dto: PosCheckoutDto) {
    const companyId = req.user.company_id || req.user.companyId;
    const userId = req.user.userId || req.user.id;
    return await this.posService.processCheckout(companyId, userId, dto);
  }

  @Permissions('pos.view')
  @Get('products')
  async getProducts(@Request() req) {
    const companyId = req.user.company_id || req.user.companyId;
    return this.posService.getProducts(companyId);
  }

  @Permissions('pos.view')
  @Get('history')
  async getHistory(@Request() req, @Query() query: PosHistoryQueryDto) {
    const companyId = req.user.company_id || req.user.companyId;
    return this.posService.getHistory(companyId, query.warehouseId);
  }

  @Permissions('pos.view')
  @Get('hold-orders')
  async listHeldOrders(@Request() req) {
    const companyId = req.user.company_id || req.user.companyId;
    return this.posService.listHeldOrders(companyId);
  }

  @Permissions('pos.create')
  @Post('hold-orders')
  async holdOrder(
    @Request() req,
    @Body() dto: { warehouseId?: string; customerId?: string; items: Array<{ productId: string; qty: number }> },
  ) {
    const companyId = req.user.company_id || req.user.companyId;
    const userId = req.user.userId || req.user.id;
    return this.posService.holdOrder(companyId, userId, dto);
  }

  @Permissions('pos.create')
  @Patch('hold-orders/:id/cancel')
  async cancelHeldOrder(@Request() req, @Param('id') id: string) {
    const companyId = req.user.company_id || req.user.companyId;
    return this.posService.cancelHeldOrder(companyId, id);
  }

  // ==================== PHASE 6: CASH DRAWER & REFUNDS ====================
  @Permissions('pos.view')
  @Get('cash-drawer')
  async listCashMovements(@Request() req, @Query('shiftId') shiftId?: string) {
    const companyId = req.user.company_id || req.user.companyId;
    return this.posService.listCashMovements(companyId, shiftId);
  }

  @Permissions('pos.create')
  @Post('cash-drawer')
  async recordCashMovement(
    @Request() req,
    @Body() dto: { movement_type: 'CASH_IN' | 'CASH_OUT' | 'SAFE_DROP'; amount: number; reason: string },
  ) {
    const companyId = req.user.company_id || req.user.companyId;
    const userId = req.user.userId || req.user.id;
    return this.posService.recordCashMovement(companyId, userId, dto);
  }

  @Permissions('pos.create')
  @Post('refunds')
  async processRefund(
    @Request() req,
    @Body()
    dto: {
      salesOrderId: string;
      refundAmount: number;
      reason: string;
      disposition: 'RESTOCK' | 'DAMAGED';
      items?: Array<{ productId: string; qty: number }>;
    },
  ) {
    const companyId = req.user.company_id || req.user.companyId;
    const userId = req.user.userId || req.user.id;
    return this.posService.processRefund(companyId, userId, dto);
  }

  @Permissions('pos.view')
  @Get('shift')
  async getCurrentShift(@Request() req) {
    const companyId = req.user.company_id || req.user.companyId;
    const userId = req.user.userId || req.user.id;
    return this.posService.getCurrentShift(companyId, userId);
  }

  @Permissions('pos.view')
  @Get('sessions')
  async listSessions(
    @Request() req,
    @Query('status') status?: string,
    @Query('outletId') outletId?: string,
    @Query('terminalId') terminalId?: string,
    @Query('userId') userId?: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    const companyId = req.user.company_id || req.user.companyId;
    return this.posService.listSessions(companyId, {
      status,
      outletId,
      terminalId,
      userId,
      page,
      limit,
    });
  }

  @Permissions('pos.view')
  @Get('sessions/:id')
  async getSessionDetails(@Request() req, @Param('id') id: string) {
    const companyId = req.user.company_id || req.user.companyId;
    return this.posService.getSessionDetails(companyId, id);
  }

  @Permissions('pos.view')
  @Get('sessions/:id/summary')
  async getSessionSummary(@Request() req, @Param('id') id: string) {
    const companyId = req.user.company_id || req.user.companyId;
    return this.posService.getSessionSummary(companyId, id);
  }

  @Permissions('pos.create')
  @Post('sessions/exceptions')
  async requestSessionException(
    @Request() req,
    @Body()
    dto: {
      outlet_id: string;
      target_id: string;
      blocker_code: 'ATTENDANCE_REQUIRED' | 'PIC_REQUIRED';
      reason: string;
      expires_in_minutes?: number;
    },
  ) {
    const companyId = req.user.company_id || req.user.companyId;
    const userId = req.user.userId || req.user.id;
    return this.workforceService.requestSessionException(companyId, userId, dto);
  }

  @Permissions('pos.view')
  @Get('shift/readiness')
  async checkSessionReadiness(
    @Request() req,
    @Query('outletId') outletId: string,
    @Query('terminalId') terminalId: string,
  ) {
    const companyId = req.user.company_id || req.user.companyId;
    const userId = req.user.userId || req.user.id;
    return this.posService.checkSessionReadiness(
      companyId,
      userId,
      outletId,
      terminalId,
    );
  }

  @Permissions('pos.create')
  @Post('shift/open')
  async openShift(@Request() req, @Body() dto: OpenShiftDto) {
    const companyId = req.user.company_id || req.user.companyId;
    const userId = req.user.userId || req.user.id;
    return this.posService.openShift(companyId, userId, dto);
  }

  @Permissions('pos.create')
  @Post('shift/close')
  async closeShift(@Request() req, @Body() dto: CloseShiftDto) {
    const companyId = req.user.company_id || req.user.companyId;
    const userId = req.user.userId || req.user.id;
    return this.posService.closeShift(companyId, userId, dto);
  }

  // ==================== PHASE 1: OVERVIEW ====================
  @Permissions('pos.view')
  @Get('overview')
  async getOverview(@Request() req) {
    const companyId = req.user.company_id || req.user.companyId;
    return this.foundationService.getOverview(companyId);
  }

  // ==================== PHASE 1: OUTLETS ====================
  @Permissions('pos.view')
  @Get('outlets')
  async listOutlets(@Request() req) {
    const companyId = req.user.company_id || req.user.companyId;
    return this.foundationService.listOutlets(companyId);
  }

  @Permissions('pos.settings.manage')
  @Post('outlets')
  async createOutlet(@Request() req, @Body() dto: CreateOutletDto) {
    const companyId = req.user.company_id || req.user.companyId;
    return this.foundationService.createOutlet(companyId, dto);
  }

  @Permissions('pos.settings.manage')
  @Patch('outlets/:id')
  async updateOutlet(
    @Request() req,
    @Param('id') id: string,
    @Body() dto: UpdateOutletDto,
  ) {
    const companyId = req.user.company_id || req.user.companyId;
    return this.foundationService.updateOutlet(companyId, id, dto);
  }

  // ==================== PHASE 1: TERMINALS ====================
  @Permissions('pos.view')
  @Get('terminals')
  async listTerminals(@Request() req, @Query('outletId') outletId?: string) {
    const companyId = req.user.company_id || req.user.companyId;
    return this.foundationService.listTerminals(companyId, outletId);
  }

  @Permissions('pos.settings.manage')
  @Post('terminals')
  async createTerminal(@Request() req, @Body() dto: CreateTerminalDto) {
    const companyId = req.user.company_id || req.user.companyId;
    return this.foundationService.createTerminal(companyId, dto);
  }

  @Permissions('pos.settings.manage')
  @Patch('terminals/:id')
  async updateTerminal(
    @Request() req,
    @Param('id') id: string,
    @Body() dto: UpdateTerminalDto,
  ) {
    const companyId = req.user.company_id || req.user.companyId;
    return this.foundationService.updateTerminal(companyId, id, dto);
  }

  // ==================== PHASE 1: EMPLOYEE ACCESS ====================
  @Permissions('pos.view')
  @Get('outlets/:outletId/employees')
  async listOutletEmployees(
    @Request() req,
    @Param('outletId') outletId: string,
  ) {
    const companyId = req.user.company_id || req.user.companyId;
    return this.foundationService.listOutletEmployees(companyId, outletId);
  }

  @Permissions('pos.settings.manage')
  @Post('outlets/:outletId/employees')
  async assignOutletEmployee(
    @Request() req,
    @Param('outletId') outletId: string,
    @Body() dto: AssignOutletEmployeeDto,
  ) {
    const companyId = req.user.company_id || req.user.companyId;
    return this.foundationService.assignOutletEmployee(companyId, outletId, dto);
  }

  // ==================== PHASE 1: PAYMENT MAPPINGS ====================
  @Permissions('pos.view')
  @Get('payment-mappings')
  async listPaymentMappings(
    @Request() req,
    @Query('outletId') outletId?: string,
  ) {
    const companyId = req.user.company_id || req.user.companyId;
    return this.foundationService.listPaymentMappings(companyId, outletId);
  }

  @Permissions('pos.settings.manage')
  @Post('payment-mappings')
  async upsertPaymentMapping(
    @Request() req,
    @Body() dto: UpsertPaymentMappingDto,
  ) {
    const companyId = req.user.company_id || req.user.companyId;
    return this.foundationService.upsertPaymentMapping(companyId, dto);
  }

  // ==================== PHASE 1: SETTINGS ====================
  @Permissions('pos.view')
  @Get('settings')
  async getEffectiveSettings(
    @Request() req,
    @Query('outletId') outletId?: string,
    @Query('terminalId') terminalId?: string,
  ) {
    const companyId = req.user.company_id || req.user.companyId;
    return this.foundationService.getEffectiveSettings(
      companyId,
      outletId,
      terminalId,
    );
  }

  @Permissions('pos.settings.manage')
  @Post('settings')
  async upsertSetting(@Request() req, @Body() dto: UpsertPosSettingDto) {
    const companyId = req.user.company_id || req.user.companyId;
    const userId = req.user.userId || req.user.id;
    return this.foundationService.upsertSetting(companyId, userId, dto);
  }

  @Permissions('pos.view')
  @Get('settings/definitions')
  getPolicyDefinitions() {
    return this.foundationService.getPolicyDefinitions();
  }

  @Permissions('pos.settings.manage')
  @Delete('settings')
  async resetSetting(
    @Request() req,
    @Query('key') key: string,
    @Query('outletId') outletId?: string,
    @Query('terminalId') terminalId?: string,
  ) {
    const companyId = req.user.company_id || req.user.companyId;
    return this.foundationService.resetSetting(companyId, key, outletId, terminalId);
  }

  @Permissions('pos.view')
  @Get('settings/presets/:preset/preview')
  async previewPreset(
    @Request() req,
    @Param('preset') preset: 'SIMPLE' | 'STANDARD' | 'ENTERPRISE',
    @Query('outletId') outletId?: string,
  ) {
    const companyId = req.user.company_id || req.user.companyId;
    return this.foundationService.previewPreset(companyId, preset, outletId);
  }

  @Permissions('pos.settings.manage')
  @Post('settings/presets/:preset/apply')
  async applyPreset(
    @Request() req,
    @Param('preset') preset: 'SIMPLE' | 'STANDARD' | 'ENTERPRISE',
    @Query('outletId') outletId?: string,
  ) {
    const companyId = req.user.company_id || req.user.companyId;
    const userId = req.user.userId || req.user.id;
    return this.foundationService.applyPreset(companyId, userId, preset, outletId);
  }

  // ==================== PHASE 7: PROMOTIONS & LOYALTY ====================
  @Permissions('pos.view')
  @Get('promotions')
  async listPromotions(@Request() req) {
    const companyId = req.user.company_id || req.user.companyId;
    return this.foundationService.listPromotions(companyId);
  }

  @Permissions('pos.settings.manage')
  @Post('promotions')
  async createPromotion(
    @Request() req,
    @Body()
    dto: {
      outlet_id?: string;
      code: string;
      name: string;
      discount_type: 'PERCENT' | 'FIXED';
      discount_value: number;
      min_purchase?: number;
    },
  ) {
    const companyId = req.user.company_id || req.user.companyId;
    return this.foundationService.createPromotion(companyId, dto);
  }

  @Permissions('pos.view')
  @Get('loyalty/:customerId')
  async getCustomerLoyalty(@Request() req, @Param('customerId') customerId: string) {
    const companyId = req.user.company_id || req.user.companyId;
    return this.foundationService.getCustomerLoyalty(companyId, customerId);
  }

  @Permissions('pos.create')
  @Post('loyalty')
  async recordLoyaltyPoints(
    @Request() req,
    @Body() dto: { customer_id: string; sales_order_id?: string; points_delta: number; reason: string },
  ) {
    const companyId = req.user.company_id || req.user.companyId;
    return this.foundationService.recordLoyaltyPoints(companyId, dto);
  }

  // ==================== PHASE 2: PIC ====================
  @Permissions('pos.view')
  @Get('pic')
  async listPicAssignments(
    @Request() req,
    @Query('outletId') outletId?: string,
  ) {
    const companyId = req.user.company_id || req.user.companyId;
    return this.workforceService.listPicAssignments(companyId, outletId);
  }

  @Permissions('pos.view')
  @Get('pic/active')
  async resolveActivePic(@Request() req, @Query('outletId') outletId: string) {
    const companyId = req.user.company_id || req.user.companyId;
    return this.workforceService.resolveActivePic(companyId, outletId);
  }

  @Permissions('pos.pic.manage')
  @Post('pic')
  async assignPic(@Request() req, @Body() dto: CreatePicAssignmentDto) {
    const companyId = req.user.company_id || req.user.companyId;
    const userId = req.user.userId || req.user.id;
    return this.workforceService.assignPic(companyId, userId, dto);
  }

  @Permissions('pos.pic.manage')
  @Patch('pic/:id/cancel')
  async cancelPicAssignment(@Request() req, @Param('id') id: string) {
    const companyId = req.user.company_id || req.user.companyId;
    return this.workforceService.cancelPicAssignment(companyId, id);
  }

  // ==================== PHASE 2: SCHEDULING ====================
  @Permissions('pos.view')
  @Get('shift-templates')
  async listShiftTemplates(@Request() req) {
    const companyId = req.user.company_id || req.user.companyId;
    return this.workforceService.listShiftTemplates(companyId);
  }

  @Permissions('pos.schedule.manage')
  @Post('shift-templates')
  async createShiftTemplate(
    @Request() req,
    @Body() dto: CreateShiftTemplateDto,
  ) {
    const companyId = req.user.company_id || req.user.companyId;
    return this.workforceService.createShiftTemplate(companyId, dto);
  }

  @Permissions('pos.schedule.manage')
  @Patch('shift-templates/:id')
  async updateShiftTemplate(
    @Request() req,
    @Param('id') id: string,
    @Body() dto: UpdateShiftTemplateDto,
  ) {
    const companyId = req.user.company_id || req.user.companyId;
    return this.workforceService.updateShiftTemplate(companyId, id, dto);
  }

  @Permissions('pos.view')
  @Get('schedules')
  async listSchedules(@Request() req, @Query('outletId') outletId?: string) {
    const companyId = req.user.company_id || req.user.companyId;
    return this.workforceService.listSchedules(companyId, outletId);
  }

  @Permissions('pos.schedule.manage')
  @Post('schedules')
  async createSchedule(@Request() req, @Body() dto: CreateWorkScheduleDto) {
    const companyId = req.user.company_id || req.user.companyId;
    return this.workforceService.createSchedule(companyId, dto);
  }

  @Permissions('pos.view')
  @Get('schedules/me')
  async getMySchedules(@Request() req) {
    const companyId = req.user.company_id || req.user.companyId;
    const userId = req.user.userId || req.user.id;
    return this.workforceService.getMySchedules(companyId, userId);
  }

  @Permissions('pos.schedule.publish')
  @Post('schedules/:id/publish')
  async publishSchedule(@Request() req, @Param('id') id: string) {
    const companyId = req.user.company_id || req.user.companyId;
    const userId = req.user.userId || req.user.id;
    return this.workforceService.publishSchedule(companyId, id, userId);
  }

  @Permissions('pos.schedule.manage')
  @Patch('schedules/:id/cancel')
  async cancelSchedule(@Request() req, @Param('id') id: string) {
    const companyId = req.user.company_id || req.user.companyId;
    return this.workforceService.cancelSchedule(companyId, id);
  }

  // ==================== PHASE 2: ATTENDANCE ====================
  @Permissions('pos.view')
  @Get('attendance')
  async listAttendance(@Request() req, @Query('outletId') outletId?: string) {
    const companyId = req.user.company_id || req.user.companyId;
    return this.workforceService.listAttendance(companyId, outletId);
  }

  @Permissions('pos.attendance.clock')
  @Post('attendance/clock-in')
  async clockIn(@Request() req, @Body() dto: ClockInDto) {
    const companyId = req.user.company_id || req.user.companyId;
    const userId = req.user.userId || req.user.id;
    return this.workforceService.clockIn(companyId, userId, dto);
  }

  @Permissions('pos.attendance.clock')
  @Post('attendance/clock-out')
  async clockOut(@Request() req) {
    const companyId = req.user.company_id || req.user.companyId;
    const userId = req.user.userId || req.user.id;
    return this.workforceService.clockOut(companyId, userId);
  }

  @Permissions('pos.attendance.clock')
  @Post('attendance/break-start')
  async startBreak(@Request() req) {
    const companyId = req.user.company_id || req.user.companyId;
    const userId = req.user.userId || req.user.id;
    return this.workforceService.startBreak(companyId, userId);
  }

  @Permissions('pos.attendance.clock')
  @Post('attendance/break-end')
  async endBreak(@Request() req) {
    const companyId = req.user.company_id || req.user.companyId;
    const userId = req.user.userId || req.user.id;
    return this.workforceService.endBreak(companyId, userId);
  }

  @Permissions('pos.attendance.clock')
  @Post('attendance/correction')
  async requestAttendanceCorrection(
    @Request() req,
    @Body() dto: AttendanceCorrectionDto,
  ) {
    const companyId = req.user.company_id || req.user.companyId;
    const userId = req.user.userId || req.user.id;
    return this.workforceService.requestAttendanceCorrection(
      companyId,
      userId,
      dto,
    );
  }

  // ==================== PHASE 2: HANDOVER & APPROVALS ====================
  @Permissions('pos.view')
  @Get('handovers')
  async listHandovers(@Request() req, @Query('outletId') outletId?: string) {
    const companyId = req.user.company_id || req.user.companyId;
    return this.workforceService.listHandovers(companyId, outletId);
  }

  @Permissions('pos.handover.request')
  @Post('handovers')
  async requestHandover(@Request() req, @Body() dto: CreateHandoverDto) {
    const companyId = req.user.company_id || req.user.companyId;
    const userId = req.user.userId || req.user.id;
    return this.workforceService.requestHandover(companyId, userId, dto);
  }

  @Permissions('pos.view')
  @Post('handovers/:id/respond')
  async respondHandover(
    @Request() req,
    @Param('id') id: string,
    @Body() dto: RespondShiftSwapDto,
  ) {
    const companyId = req.user.company_id || req.user.companyId;
    const userId = req.user.userId || req.user.id;
    return this.workforceService.respondHandover(
      companyId,
      id,
      userId,
      dto.decision,
    );
  }

  @Permissions('pos.view')
  @Patch('handovers/:id/cancel')
  async cancelHandover(@Request() req, @Param('id') id: string) {
    const companyId = req.user.company_id || req.user.companyId;
    const userId = req.user.userId || req.user.id;
    return this.workforceService.cancelHandover(companyId, id, userId);
  }

  @Permissions('pos.approval.decide')
  @Post('handovers/:id/resolve')
  async resolveAbandonedHandover(
    @Request() req,
    @Param('id') id: string,
    @Body() dto: { resolution: 'CANCELLED' | 'EXPIRED'; notes?: string },
  ) {
    const companyId = req.user.company_id || req.user.companyId;
    const userId = req.user.userId || req.user.id;
    return this.workforceService.resolveAbandonedHandover(
      companyId,
      id,
      userId,
      dto.resolution,
      dto.notes,
    );
  }

  @Permissions('pos.view')
  @Get('approvals')
  async listApprovals(@Request() req) {
    const companyId = req.user.company_id || req.user.companyId;
    return this.workforceService.listApprovals(companyId);
  }

  @Permissions('pos.approval.decide')
  @Post('approvals/:id/decide')
  async decideApproval(
    @Request() req,
    @Param('id') id: string,
    @Body() dto: DecideApprovalDto,
  ) {
    const companyId = req.user.company_id || req.user.companyId;
    const userId = req.user.userId || req.user.id;
    return this.workforceService.decideApproval(companyId, id, userId, dto);
  }

  @Permissions('pos.view')
  @Patch('approvals/:id/cancel')
  async cancelApproval(@Request() req, @Param('id') id: string) {
    const companyId = req.user.company_id || req.user.companyId;
    const userId = req.user.userId || req.user.id;
    return this.workforceService.cancelApproval(companyId, id, userId);
  }

  // ==================== D2: AVAILABILITY, LEAVE & SHIFT SWAP ====================
  @Permissions('pos.view')
  @Get('availability')
  async listAvailability(@Request() req, @Query('userId') userId?: string) {
    const companyId = req.user.company_id || req.user.companyId;
    return this.workforceService.listAvailability(companyId, userId);
  }

  @Permissions('pos.view')
  @Post('availability')
  async setAvailability(@Request() req, @Body() dto: CreateAvailabilityDto) {
    const companyId = req.user.company_id || req.user.companyId;
    const userId = req.user.userId || req.user.id;
    return this.workforceService.setAvailability(companyId, userId, dto);
  }

  @Permissions('pos.view')
  @Get('leaves')
  async listLeaves(@Request() req, @Query('userId') userId?: string) {
    const companyId = req.user.company_id || req.user.companyId;
    return this.workforceService.listLeaves(companyId, userId);
  }

  @Permissions('pos.view')
  @Post('leaves')
  async requestLeave(@Request() req, @Body() dto: CreateLeaveRequestDto) {
    const companyId = req.user.company_id || req.user.companyId;
    const userId = req.user.userId || req.user.id;
    return this.workforceService.requestLeave(companyId, userId, dto);
  }

  @Permissions('pos.view')
  @Get('shift-swaps')
  async listShiftSwaps(@Request() req, @Query('outletId') outletId?: string) {
    const companyId = req.user.company_id || req.user.companyId;
    return this.workforceService.listShiftSwaps(companyId, outletId);
  }

  @Permissions('pos.view')
  @Post('shift-swaps')
  async requestShiftSwap(@Request() req, @Body() dto: CreateShiftSwapDto) {
    const companyId = req.user.company_id || req.user.companyId;
    const userId = req.user.userId || req.user.id;
    return this.workforceService.requestShiftSwap(companyId, userId, dto);
  }

  @Permissions('pos.view')
  @Post('shift-swaps/:id/respond')
  async respondShiftSwap(
    @Request() req,
    @Param('id') id: string,
    @Body() dto: RespondShiftSwapDto,
  ) {
    const companyId = req.user.company_id || req.user.companyId;
    const userId = req.user.userId || req.user.id;
    return this.workforceService.respondShiftSwap(
      companyId,
      id,
      userId,
      dto.decision,
    );
  }
}
