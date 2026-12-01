import { Body, Controller, Delete, Get, HttpCode, Patch, Post, Query } from '@nestjs/common';
import { ApiBody, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { postSchema, type PostInput } from '@nxtgen/shared-types';
import { PostUseCases } from '../../../application/posts/post.use-cases';
import {
  ListPostsQueryDto,
  PostPageResponse,
  PostResponse,
  PostVersionDto,
  PublishPostDto,
} from '../../../application/posts/posts.dto';
import { PreviewLinkResponse } from '../../../application/pages/pages.dto';
import { AdminApi, Roles } from '../../http/decorators/route.decorators';
import { Id } from '../../http/decorators/id-param.decorator';
import { ZodBody } from '../../http/pipes/zod-body.pipe';

const postBodySchema = {
  type: 'object',
  additionalProperties: true,
  description: 'PostInput (postSchema in @nxtgen/shared-types)',
};
const updateBody = z.object({ version: z.number().int().min(1), post: postSchema });

@ApiTags('admin: blog')
@AdminApi()
@Controller('admin/v1/posts')
export class AdminPostsController {
  constructor(private readonly posts: PostUseCases) {}

  @Get()
  @ApiOkResponse({ type: PostPageResponse })
  list(@Query() q: ListPostsQueryDto) {
    return this.posts.list(q);
  }

  @Post()
  @ApiOperation({ summary: 'Create an article (draft)' })
  @ApiBody({ schema: postBodySchema })
  @ApiOkResponse({ type: PostResponse })
  create(@ZodBody(postSchema) input: PostInput) {
    return this.posts.create(input);
  }

  @Get(':id')
  @ApiOkResponse({ type: PostResponse })
  get(@Id() id: string) {
    return this.posts.get(id);
  }

  @Patch(':id')
  @ApiBody({ schema: { type: 'object', properties: { version: { type: 'integer' }, post: postBodySchema } } })
  @ApiOkResponse({ type: PostResponse })
  update(@Id() id: string, @ZodBody(updateBody) body: { version: number; post: PostInput }) {
    return this.posts.update(id, body.version, body.post);
  }

  @Post(':id/publish')
  @HttpCode(200)
  @ApiOperation({ summary: 'Publish now, or schedule with a future publishAt' })
  @ApiOkResponse({ type: PostResponse })
  publish(@Id() id: string, @Body() dto: PublishPostDto) {
    return this.posts.publish(id, dto);
  }

  @Post(':id/unpublish')
  @HttpCode(200)
  @ApiOkResponse({ type: PostResponse })
  unpublish(@Id() id: string, @Body() dto: PostVersionDto) {
    return this.posts.unpublish(id, dto.version);
  }

  @Delete(':id')
  @Roles('admin')
  @HttpCode(204)
  remove(@Id() id: string, @Body() dto: PostVersionDto) {
    return this.posts.remove(id, dto.version);
  }

  @Post(':id/preview-link')
  @HttpCode(200)
  @ApiOkResponse({ type: PreviewLinkResponse })
  previewLink(@Id() id: string) {
    return this.posts.previewLink(id);
  }
}
