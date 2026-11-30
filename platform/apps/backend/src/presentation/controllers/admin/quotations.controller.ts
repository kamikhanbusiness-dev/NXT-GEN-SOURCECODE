import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  Res,
  StreamableFile,
} from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiProduces, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { QuotationUseCases } from '../../../application/quotations/quotation.use-cases';
import {
  AssignQuotationDto,
  BulkQuotationStatusDto,
  BulkResultResponse,
  ChangeQuotationStatusDto,
  ListQuotationsQueryDto,
  QuotationDetailResponse,
  QuotationPageResponse,
  QuotationResponse,
  RepriceQuotationDto,
  SetQuotationItemsDto,
} from '../../../application/quotations/quotations.dto';
import { ActivityNoteResponse, AddNoteDto } from '../../../application/leads/leads.dto';
import { VersionDto } from '../../../application/content/content.dto';
import { Id } from '../../http/decorators/id-param.decorator';
import { AdminApi, Roles } from '../../http/decorators/route.decorators';
import { SignedUrlResponse, UploadUseCases } from '../../../application/uploads/uploads.use-cases';
import { ParseIntPipe } from '@nestjs/common';

@ApiTags('admin: quotations')
@AdminApi()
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

  @Get('export.csv')
  @ApiProduces('text/csv')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  async exportCsv(@Query() q: ListQuotationsQueryDto, @Res({ passthrough: true }) res: Response) {
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="quotations-${new Date().toISOString().slice(0, 10)}.csv"`,
    );
    return `\uFEFF${await this.quotations.exportCsv(q)}`;
  }

  @Get('status-counts')
  statusCounts() {
    return this.quotations.statusCounts();
  }

  // Static routes before ':id' routes so 'bulk' is never parsed as an id.
  @Post('bulk/status')
  @HttpCode(200)
  @ApiOperation({ summary: 'Per-item results; failures do not affect the others' })
  @ApiOkResponse({ type: BulkResultResponse })
  bulkStatus(@Body() dto: BulkQuotationStatusDto) {
    return this.quotations.bulkStatus(dto);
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

  @Get(':id/pdf')
  @ApiProduces('application/pdf')
  async pdf(@Id() id: string, @Res({ passthrough: true }) res: Response) {
    const { filename, body } = await this.quotations.pdf(id);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
    return new StreamableFile(body);
  }

  @Post(':id/status')
  @HttpCode(200)
  @ApiOkResponse({ type: QuotationResponse })
  changeStatus(@Id() id: string, @Body() dto: ChangeQuotationStatusDto) {
    return this.quotations.changeStatus(id, dto);
  }

  @Patch(':id/assignee')
  @ApiOkResponse({ type: QuotationResponse })
  assign(@Id() id: string, @Body() dto: AssignQuotationDto) {
    return this.quotations.assign(id, dto);
  }

  @Post(':id/notes')
  @ApiOkResponse({ type: ActivityNoteResponse })
  addNote(@Id() id: string, @Body() dto: AddNoteDto) {
    return this.quotations.addNote(id, dto.body, dto.kind);
  }

  @Post(':id/items')
  @HttpCode(200)
  @ApiOperation({ summary: 'Replace priced lines using prices in effect now (new snapshot)' })
  @ApiOkResponse({ type: QuotationResponse })
  setItems(@Id() id: string, @Body() dto: SetQuotationItemsDto) {
    return this.quotations.setItems(id, dto);
  }

  @Post(':id/reprice')
  @HttpCode(200)
  @Roles('admin')
  @ApiOperation({ summary: 'Re-price existing lines at current prices (explicit; never automatic)' })
  @ApiOkResponse({ type: QuotationResponse })
  reprice(@Id() id: string, @Body() dto: RepriceQuotationDto) {
    return this.quotations.reprice(id, dto.version);
  }

  @Delete(':id')
  @Roles('admin')
  @HttpCode(204)
  remove(@Id() id: string, @Body() dto: VersionDto) {
    return this.quotations.remove(id, dto.version);
  }
}
