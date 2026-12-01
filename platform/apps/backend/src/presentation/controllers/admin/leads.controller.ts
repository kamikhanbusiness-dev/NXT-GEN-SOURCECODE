import { Body, Controller, Get, Patch, Post, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { LeadUseCases } from '../../../application/leads/lead.use-cases';
import {
  ActivityNoteResponse,
  AddNoteDto,
  CreateLeadDto,
  LeadDetailResponse,
  LeadResponse,
  ListLeadsQueryDto,
  UpdateLeadDto,
} from '../../../application/leads/leads.dto';
import { AdminApi } from '../../http/decorators/route.decorators';
import { Id } from '../../http/decorators/id-param.decorator';

@ApiTags('admin: leads')
@AdminApi()
@Controller('admin/v1/leads')
export class AdminLeadsController {
  constructor(private readonly leads: LeadUseCases) {}

  @Get()
  list(@Query() q: ListLeadsQueryDto) {
    return this.leads.list(q);
  }

  @Get(':id')
  @ApiOkResponse({ type: LeadDetailResponse })
  get(@Id() id: string) {
    return this.leads.get(id);
  }

  @Post()
  @ApiOperation({
    summary: 'Manual lead (phone/walk-in). Runs duplicate detection; may attach to an existing open lead',
  })
  create(@Body() dto: CreateLeadDto) {
    return this.leads.createManual(dto);
  }

  @Patch(':id')
  @ApiOkResponse({ type: LeadResponse })
  update(@Id() id: string, @Body() dto: UpdateLeadDto) {
    return this.leads.update(id, dto);
  }

  @Post(':id/notes')
  @ApiOkResponse({ type: ActivityNoteResponse })
  addNote(@Id() id: string, @Body() dto: AddNoteDto) {
    return this.leads.addNote(id, dto);
  }
}
