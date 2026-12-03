import { Body, Controller, Delete, Get, HttpCode, Patch, Post, Put, Query } from '@nestjs/common';
import { ApiConflictResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ServiceUseCases } from '../../../application/services/service.use-cases';
import {
  ChangeServiceStatusDto,
  CreateServiceDto,
  DeleteServiceDto,
  ListServicesQueryDto,
  ReorderDto,
  ServicePageResponse,
  ServiceResponse,
  UpdateServiceDto,
} from '../../../application/services/services.dto';
import { VersionDto } from '../../../application/content/content.dto';
import { AdminApi, Roles } from '../../http/decorators/route.decorators';
import { Id } from '../../http/decorators/id-param.decorator';

@ApiTags('admin: services')
@AdminApi()
@Controller('admin/v1/services')
export class AdminServicesController {
  constructor(private readonly services: ServiceUseCases) {}

  @Get()
  @ApiOkResponse({ type: ServicePageResponse })
  list(@Query() q: ListServicesQueryDto) {
    return this.services.list(q);
  }

  @Get(':id')
  @ApiOkResponse({ type: ServiceResponse })
  get(@Id() id: string) {
    return this.services.get(id);
  }

  @Post()
  @ApiOkResponse({ type: ServiceResponse })
  create(@Body() dto: CreateServiceDto) {
    return this.services.create(dto);
  }

  @Patch(':id')
  @ApiOkResponse({ type: ServiceResponse })
  @ApiConflictResponse({ description: 'VERSION_CONFLICT or DUPLICATE slug' })
  update(@Id() id: string, @Body() dto: UpdateServiceDto) {
    return this.services.update(id, dto);
  }

  @Post(':id/status')
  @HttpCode(200)
  @ApiOperation({
    summary:
      'Activate / deactivate. 409 SERVICE_IN_USE when new quotations or scheduled visits exist (resend with force=true, admin only)',
  })
  @ApiOkResponse({ type: ServiceResponse })
  changeStatus(@Id() id: string, @Body() dto: ChangeServiceStatusDto) {
    return this.services.changeStatus(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Soft delete (same in-use rule as deactivation)' })
  @ApiOkResponse({ type: ServiceResponse })
  remove(@Id() id: string, @Body() dto: DeleteServiceDto) {
    return this.services.remove(id, dto);
  }

  @Post(':id/restore')
  @HttpCode(200)
  @Roles('admin')
  @ApiOkResponse({ type: ServiceResponse })
  restore(@Id() id: string, @Body() dto: VersionDto) {
    return this.services.restore(id, dto.version);
  }

  @Put('order')
  @HttpCode(204)
  reorder(@Body() dto: ReorderDto) {
    return this.services.reorder(dto);
  }
}
