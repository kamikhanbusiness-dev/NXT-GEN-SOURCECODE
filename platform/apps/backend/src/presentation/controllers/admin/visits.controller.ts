import { Body, Controller, Get, HttpCode, Patch, Post, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { VisitUseCases } from '../../../application/visits/visit.use-cases';
import {
  ActivityResponse,
  AddActivityDto,
  AssigneeResponse,
  CompleteVisitDto,
  ListVisitsQueryDto,
  RecordOutcomeDto,
  UpdateVisitDto,
  VisitCountsResponse,
  VisitDetailResponse,
  VisitPageResponse,
  VisitResponse,
} from '../../../application/visits/visits.dto';
import { AdminApi, Roles } from '../../http/decorators/route.decorators';
import { Id } from '../../http/decorators/id-param.decorator';

/**
 * Scheduled visits. Workers reach these routes too, but only ever see and complete their own
 * (the use cases scope them, and RLS does the same in the database). Someone else's visit is a 404.
 */
@ApiTags('admin: visits')
@AdminApi()
@Roles('worker')
@Controller('admin/v1/visits')
export class AdminVisitsController {
  constructor(private readonly visits: VisitUseCases) {}

  @Get()
  @ApiOperation({ summary: 'Owners: every visit (filter by assignee). Workers: their own' })
  @ApiOkResponse({ type: VisitPageResponse })
  list(@Query() q: ListVisitsQueryDto) {
    return this.visits.list(q);
  }

  @Get('counts')
  @ApiOkResponse({ type: VisitCountsResponse })
  counts() {
    return this.visits.counts();
  }

  @Get('assignees')
  @Roles('admin')
  @ApiOperation({ summary: 'Active Workers and Owners a visit can be assigned to' })
  @ApiOkResponse({ type: [AssigneeResponse] })
  assignees() {
    return this.visits.assignees();
  }

  @Get(':id')
  @ApiOkResponse({ type: VisitDetailResponse })
  get(@Id() id: string) {
    return this.visits.get(id);
  }

  @Patch(':id')
  @Roles('admin')
  @ApiOperation({ summary: 'Reschedule, reassign or correct details (while Scheduled). Emails the assignee' })
  @ApiOkResponse({ type: VisitResponse })
  update(@Id() id: string, @Body() dto: UpdateVisitDto) {
    return this.visits.update(id, dto);
  }

  @Post(':id/complete')
  @HttpCode(200)
  @ApiOperation({ summary: 'Scheduled → Done with remarks (the assignee or an Owner)' })
  @ApiOkResponse({ type: VisitResponse })
  complete(@Id() id: string, @Body() dto: CompleteVisitDto) {
    return this.visits.complete(id, dto);
  }

  @Post(':id/outcome')
  @HttpCode(200)
  @Roles('admin')
  @ApiOperation({ summary: 'Owner: won (with the agreed price), lost (with a reason) or waiting, on a done visit' })
  @ApiOkResponse({ type: VisitResponse })
  recordOutcome(@Id() id: string, @Body() dto: RecordOutcomeDto) {
    return this.visits.recordOutcome(id, dto);
  }

  @Post(':id/activity')
  @ApiOkResponse({ type: ActivityResponse })
  addActivity(@Id() id: string, @Body() dto: AddActivityDto) {
    return this.visits.addActivity(id, dto);
  }
}
