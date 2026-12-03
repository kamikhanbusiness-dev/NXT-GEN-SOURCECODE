import { Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, Post, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { QuotationUseCases } from '../../../application/quotations/quotation.use-cases';
import {
  ListQuotationsQueryDto,
  QuotationDetailResponse,
  QuotationPageResponse,
  QuotationResponse,
  QuotationScheduledResponse,
  QuotationStatusCountsResponse,
  RejectQuotationDto,
} from '../../../application/quotations/quotations.dto';
import { ActivityResponse, AddActivityDto, ScheduleVisitDto } from '../../../application/visits/visits.dto';
import { VersionDto } from '../../../application/content/content.dto';
import { SignedUrlResponse, UploadUseCases } from '../../../application/uploads/uploads.use-cases';
import { Id } from '../../http/decorators/id-param.decorator';
import { AdminApi, Roles } from '../../http/decorators/route.decorators';

/** Quotations: Owner only (spec §1.2). Created by the website; reviewed here. */
@ApiTags('admin: quotations')
@AdminApi()
@Roles('admin')
@Controller('admin/v1/quotations')
export class AdminQuotationsController {
  constructor(
    private readonly quotations: QuotationUseCases,
    private readonly uploads: UploadUseCases,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Offset pagination by default; pass `cursor` (empty for the first page) for keyset pagination',
  })
  @ApiOkResponse({ type: QuotationPageResponse })
  list(@Query() q: ListQuotationsQueryDto) {
    return this.quotations.list(q);
  }

  @Get('status-counts')
  @ApiOkResponse({ type: QuotationStatusCountsResponse })
  statusCounts() {
    return this.quotations.statusCounts();
  }

  @Get(':id')
  @ApiOkResponse({ type: QuotationDetailResponse })
  get(@Id() id: string) {
    return this.quotations.get(id);
  }

  @Get(':id/attachments/:index')
  @ApiOperation({ summary: 'Short-lived (2 min) download link for a customer upload' })
  @ApiOkResponse({ type: SignedUrlResponse })
  attachment(@Id() id: string, @Param('index', ParseIntPipe) index: number) {
    return this.uploads.attachmentUrl(id, index);
  }

  @Post(':id/activity')
  @ApiOperation({ summary: 'Add a note, or log a call / email, while reviewing' })
  @ApiOkResponse({ type: ActivityResponse })
  addActivity(@Id() id: string, @Body() dto: AddActivityDto) {
    return this.quotations.addActivity(id, dto);
  }

  @Post(':id/schedule-visit')
  @ApiOperation({
    summary: 'New → Scheduled. Creates the visit, copies the customer details onto it, emails the assignee',
  })
  @ApiOkResponse({ type: QuotationScheduledResponse })
  scheduleVisit(@Id() id: string, @Body() dto: ScheduleVisitDto) {
    return this.quotations.scheduleVisit(id, dto);
  }

  @Post(':id/reject')
  @HttpCode(200)
  @ApiOperation({ summary: 'New → Rejected (remarks required)' })
  @ApiOkResponse({ type: QuotationResponse })
  reject(@Id() id: string, @Body() dto: RejectQuotationDto) {
    return this.quotations.reject(id, dto);
  }

  @Post(':id/expire')
  @HttpCode(200)
  @ApiOperation({ summary: 'New → Expired' })
  @ApiOkResponse({ type: QuotationResponse })
  expire(@Id() id: string, @Body() dto: VersionDto) {
    return this.quotations.expire(id, dto.version);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Soft delete a spam / test submission (New, no visit)' })
  remove(@Id() id: string, @Body() dto: VersionDto) {
    return this.quotations.remove(id, dto.version);
  }
}
