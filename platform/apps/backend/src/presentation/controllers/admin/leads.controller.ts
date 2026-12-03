import { Body, Controller, Delete, Get, HttpCode, Patch, Post, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { LeadUseCases } from '../../../application/leads/lead.use-cases';
import {
  CreateLeadDto,
  LeadCreatedResponse,
  LeadDetailResponse,
  LeadPageResponse,
  LeadResponse,
  LeadScheduledResponse,
  LeadStatusCountsResponse,
  ListLeadsQueryDto,
  MarkContactedDto,
  MarkNotInterestedDto,
  UpdateLeadDto,
} from '../../../application/leads/leads.dto';
import { ActivityResponse, AddActivityDto, ScheduleVisitDto } from '../../../application/visits/visits.dto';
import { VersionDto } from '../../../application/content/content.dto';
import { AdminApi, Roles } from '../../http/decorators/route.decorators';
import { Id } from '../../http/decorators/id-param.decorator';

/** Leads: Owner only (spec §1.2). The Owner handles every lead and delegates visits. */
@ApiTags('admin: leads')
@AdminApi()
@Roles('admin')
@Controller('admin/v1/leads')
export class AdminLeadsController {
  constructor(private readonly leads: LeadUseCases) {}

  @Get()
  @ApiOkResponse({ type: LeadPageResponse })
  list(@Query() q: ListLeadsQueryDto) {
    return this.leads.list(q);
  }

  @Get('status-counts')
  @ApiOkResponse({ type: LeadStatusCountsResponse })
  statusCounts() {
    return this.leads.statusCounts();
  }

  @Get(':id')
  @ApiOkResponse({ type: LeadDetailResponse })
  get(@Id() id: string) {
    return this.leads.get(id);
  }

  @Post()
  @ApiOperation({ summary: 'Manual lead (phone call, walk-in). A repeat of an open lead joins it instead' })
  @ApiOkResponse({ type: LeadCreatedResponse })
  create(@Body() dto: CreateLeadDto) {
    return this.leads.createManual(dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Correct contact details' })
  @ApiOkResponse({ type: LeadResponse })
  update(@Id() id: string, @Body() dto: UpdateLeadDto) {
    return this.leads.update(id, dto);
  }

  @Post(':id/activity')
  @ApiOperation({ summary: 'Add a note or log a call / email (a call or email stamps "last contacted")' })
  @ApiOkResponse({ type: ActivityResponse })
  addActivity(@Id() id: string, @Body() dto: AddActivityDto) {
    return this.leads.addActivity(id, dto);
  }

  @Post(':id/mark-contacted')
  @HttpCode(200)
  @ApiOperation({ summary: 'New → Contacted (optional call summary)' })
  @ApiOkResponse({ type: LeadResponse })
  markContacted(@Id() id: string, @Body() dto: MarkContactedDto) {
    return this.leads.markContacted(id, dto);
  }

  @Post(':id/mark-not-interested')
  @HttpCode(200)
  @ApiOperation({ summary: 'New / Contacted → Not interested (optional reason)' })
  @ApiOkResponse({ type: LeadResponse })
  markNotInterested(@Id() id: string, @Body() dto: MarkNotInterestedDto) {
    return this.leads.markNotInterested(id, dto);
  }

  @Post(':id/schedule-visit')
  @ApiOperation({ summary: 'New / Contacted → Visit scheduled. Creates the visit and emails the assignee' })
  @ApiOkResponse({ type: LeadScheduledResponse })
  scheduleVisit(@Id() id: string, @Body() dto: ScheduleVisitDto) {
    return this.leads.scheduleVisit(id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Soft delete a spam / test enquiry (New, no visit)' })
  remove(@Id() id: string, @Body() dto: VersionDto) {
    return this.leads.remove(id, dto.version);
  }
}
