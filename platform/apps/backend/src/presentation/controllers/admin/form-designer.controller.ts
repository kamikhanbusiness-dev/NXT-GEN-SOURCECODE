import { Body, Controller, Delete, Get, HttpCode, Patch, Post, Put } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags, ApiUnprocessableEntityResponse } from '@nestjs/swagger';
import { FormDesignerUseCases } from '../../../application/forms/form-designer.use-cases';
import {
  CreateFieldDto,
  CreateFormDto,
  FormDetailResponse,
  FormFieldResponse,
  FormResponse,
  FormSummaryResponse,
  FormVersionResponse,
  PreviewValidationResponse,
  PublishFormDto,
  UpdateFieldDto,
  UpdateFormDto,
  ValidatePreviewDto,
} from '../../../application/forms/forms.dto';
import { ReorderDto } from '../../../application/services/services.dto';
import { Id } from '../../http/decorators/id-param.decorator';
import { AdminApi, Roles } from '../../http/decorators/route.decorators';

@ApiTags('admin: form designer')
@AdminApi()
@Controller('admin/v1/forms')
export class AdminFormsController {
  constructor(private readonly forms: FormDesignerUseCases) {}

  @Get()
  @ApiOkResponse({ type: [FormSummaryResponse] })
  list() {
    return this.forms.list();
  }

  @Get(':id')
  @ApiOkResponse({ type: FormDetailResponse })
  get(@Id() id: string) {
    return this.forms.get(id);
  }

  @Post()
  @Roles('admin')
  @ApiOkResponse({ type: FormResponse })
  create(@Body() dto: CreateFormDto) {
    return this.forms.create(dto);
  }

  @Patch(':id')
  @Roles('admin')
  @ApiOkResponse({ type: FormResponse })
  update(@Id() id: string, @Body() dto: UpdateFormDto) {
    return this.forms.update(id, dto);
  }

  @Post(':id/fields')
  @Roles('admin')
  @ApiOkResponse({ type: FormFieldResponse })
  addField(@Id() id: string, @Body() dto: CreateFieldDto) {
    return this.forms.addField(id, dto);
  }

  @Patch('fields/:fieldId')
  @Roles('admin')
  @ApiOperation({
    summary: 'Edit a working-copy field. Renaming a key used by a published version → 409 FIELD_KEY_LOCKED',
  })
  @ApiOkResponse({ type: FormFieldResponse })
  updateField(@Id('fieldId') fieldId: string, @Body() dto: UpdateFieldDto) {
    return this.forms.updateField(fieldId, dto);
  }

  @Delete('fields/:fieldId')
  @Roles('admin')
  @ApiOperation({
    summary: 'Deletes a never-published field; otherwise unpublishes it (old submissions keep their labels)',
  })
  removeField(@Id('fieldId') fieldId: string) {
    return this.forms.removeField(fieldId);
  }

  @Put(':id/fields/order')
  @Roles('admin')
  @HttpCode(204)
  reorder(@Id() id: string, @Body() dto: ReorderDto) {
    return this.forms.reorder(id, dto);
  }

  @Post(':id/publish')
  @Roles('admin')
  @HttpCode(200)
  @ApiOperation({ summary: 'Validate the working copy and publish it as a new immutable version' })
  @ApiOkResponse({ type: FormVersionResponse })
  @ApiUnprocessableEntityResponse({ description: 'FORM_DEFINITION_INVALID with details.issues[]' })
  publish(@Id() id: string, @Body() dto: PublishFormDto) {
    return this.forms.publish(id, dto);
  }

  @Get(':id/versions')
  @ApiOkResponse({ type: [FormVersionResponse] })
  versions(@Id() id: string) {
    return this.forms.versions(id);
  }

  @Post(':id/preview/validate')
  @HttpCode(200)
  @ApiOperation({ summary: 'Validate sample answers against the unpublished working copy (live preview)' })
  @ApiOkResponse({ type: PreviewValidationResponse })
  preview(@Id() id: string, @Body() dto: ValidatePreviewDto) {
    return this.forms.previewValidate(id, dto.answers);
  }
}
