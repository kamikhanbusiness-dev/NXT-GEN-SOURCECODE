import { Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, Patch, Post, Put } from '@nestjs/common';
import { ApiBody, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { pageDocumentSchema, type PageDocument } from '@nxtgen/shared-types';
import { PageUseCases } from '../../../application/pages/page.use-cases';
import {
  CreatePageDto,
  PageDetailResponse,
  PageRevisionResponse,
  PageSummaryResponse,
  PageVersionDto,
  PreviewLinkResponse,
  PublishPageDto,
  RenamePageDto,
} from '../../../application/pages/pages.dto';
import { AdminApi, Roles } from '../../http/decorators/route.decorators';
import { Id } from '../../http/decorators/id-param.decorator';
import { ZodBody } from '../../http/pipes/zod-body.pipe';

const saveDraftBody = z.object({ version: z.number().int().min(1), doc: pageDocumentSchema });

@ApiTags('admin: pages')
@AdminApi()
@Controller('admin/v1/pages')
export class AdminPagesController {
  constructor(private readonly pages: PageUseCases) {}

  @Get()
  @ApiOkResponse({ type: [PageSummaryResponse] })
  list() {
    return this.pages.list();
  }

  @Post()
  @ApiOperation({ summary: 'Create a custom page (starts as an unpublished draft)' })
  @ApiOkResponse({ type: PageSummaryResponse })
  create(@Body() dto: CreatePageDto) {
    return this.pages.create(dto);
  }

  @Get(':id')
  @ApiOkResponse({ type: PageDetailResponse })
  get(@Id() id: string) {
    return this.pages.get(id);
  }

  @Put(':id/draft')
  @ApiOperation({ summary: 'Save the draft document (validated against the block schemas; rich text sanitised)' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: { version: { type: 'integer' }, doc: { type: 'object', additionalProperties: true } },
      required: ['version', 'doc'],
    },
  })
  @ApiOkResponse({ type: PageDetailResponse })
  saveDraft(@Id() id: string, @ZodBody(saveDraftBody) body: { version: number; doc: PageDocument }) {
    return this.pages.saveDraft(id, body.version, body.doc);
  }

  @Post(':id/publish')
  @HttpCode(200)
  @ApiOperation({ summary: 'Make the draft live and record a revision' })
  @ApiOkResponse({ type: PageSummaryResponse })
  publish(@Id() id: string, @Body() dto: PublishPageDto) {
    return this.pages.publish(id, dto);
  }

  @Post(':id/unpublish')
  @HttpCode(200)
  @ApiOkResponse({ type: PageSummaryResponse })
  unpublish(@Id() id: string, @Body() dto: PageVersionDto) {
    return this.pages.unpublish(id, dto.version);
  }

  @Post(':id/discard')
  @HttpCode(200)
  @ApiOperation({ summary: 'Throw away unpublished changes (draft = live version)' })
  @ApiOkResponse({ type: PageDetailResponse })
  discard(@Id() id: string, @Body() dto: PageVersionDto) {
    return this.pages.discardDraft(id, dto.version);
  }

  @Get(':id/revisions')
  @ApiOkResponse({ type: [PageRevisionResponse] })
  revisions(@Id() id: string) {
    return this.pages.revisions(id);
  }

  @Post(':id/revisions/:revisionNo/restore')
  @HttpCode(200)
  @ApiOperation({ summary: 'Load an older version into the draft (publish to make it live)' })
  @ApiOkResponse({ type: PageDetailResponse })
  restore(@Id() id: string, @Param('revisionNo', ParseIntPipe) revisionNo: number, @Body() dto: PageVersionDto) {
    return this.pages.restoreRevision(id, revisionNo, dto.version);
  }

  @Patch(':id/slug')
  @ApiOkResponse({ type: PageSummaryResponse })
  rename(@Id() id: string, @Body() dto: RenamePageDto) {
    return this.pages.rename(id, dto);
  }

  @Delete(':id')
  @Roles('admin')
  @HttpCode(204)
  remove(@Id() id: string, @Body() dto: PageVersionDto) {
    return this.pages.remove(id, dto.version);
  }

  @Post(':id/preview-link')
  @HttpCode(200)
  @ApiOperation({ summary: 'Signed link that shows the draft on the real website' })
  @ApiOkResponse({ type: PreviewLinkResponse })
  previewLink(@Id() id: string) {
    return this.pages.previewLink(id);
  }
}
