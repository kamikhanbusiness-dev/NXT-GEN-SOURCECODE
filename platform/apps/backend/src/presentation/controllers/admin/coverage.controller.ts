import { Body, Controller, Get, Put } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { CoverageUseCases } from '../../../application/areas/coverage.use-cases';
import { UpdateCoverageDto } from '../../../application/content/content.dto';
import { AdminApi, Roles } from '../../http/decorators/route.decorators';

@ApiTags('admin: areas')
@AdminApi()
@Controller('admin/v1/coverage')
export class CoverageController {
  constructor(private readonly coverage: CoverageUseCases) {}

  @Get()
  @ApiOperation({ summary: 'Service × area matrix' })
  matrix() {
    return this.coverage.matrix();
  }

  @Put()
  @Roles('editor')
  update(@Body() dto: UpdateCoverageDto) {
    return this.coverage.update(dto);
  }
}
