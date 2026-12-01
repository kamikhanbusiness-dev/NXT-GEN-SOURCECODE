import { Body, Controller, Delete, Get, HttpCode, Patch, Post, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { MediaUseCases } from '../../../application/media/media.use-cases';
import {
  ListMediaQueryDto,
  MediaPageResponse,
  MediaResponse,
  RegisterMediaDto,
  UpdateMediaDto,
} from '../../../application/media/media.dto';
import {
  MediaTicketResponse,
  RequestMediaUploadDto,
  UploadUseCases,
} from '../../../application/uploads/uploads.use-cases';
import { AdminApi, Roles } from '../../http/decorators/route.decorators';
import { Id } from '../../http/decorators/id-param.decorator';

/** Media library. Upload flow: POST uploads → PUT bytes to uploadUrl → POST /media to register. */
@ApiTags('admin: media')
@AdminApi()
@Controller('admin/v1/media')
export class AdminMediaController {
  constructor(
    private readonly media: MediaUseCases,
    private readonly uploads: UploadUseCases,
  ) {}

  @Get()
  @ApiOkResponse({ type: MediaPageResponse })
  list(@Query() q: ListMediaQueryDto) {
    return this.media.list(q);
  }

  @Post('uploads')
  @Roles('editor')
  @ApiOperation({ summary: 'Step 1: get a signed upload URL for an image' })
  @ApiOkResponse({ type: MediaTicketResponse })
  ticket(@Body() dto: RequestMediaUploadDto) {
    return this.uploads.requestMediaUpload(dto);
  }

  @Post()
  @Roles('editor')
  @ApiOperation({ summary: 'Step 3: add the uploaded image to the library (checked against storage)' })
  @ApiOkResponse({ type: MediaResponse })
  register(@Body() dto: RegisterMediaDto) {
    return this.media.register(dto);
  }

  @Patch(':id')
  @Roles('editor')
  @ApiOkResponse({ type: MediaResponse })
  update(@Id() id: string, @Body() dto: UpdateMediaDto) {
    return this.media.updateAlt(id, dto);
  }

  @Delete(':id')
  @Roles('editor')
  @HttpCode(204)
  remove(@Id() id: string) {
    return this.media.remove(id);
  }
}
