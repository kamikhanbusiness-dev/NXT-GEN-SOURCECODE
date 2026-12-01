import { Controller, Get, Header, Param, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { PublicCmsQueries } from '../../../application/content/public-cms.queries';
import {
  PublicLayoutResponse,
  PublicPageResponse,
  PublicQuoteEstimator,
  PublicPost,
  PublicPostPage,
  RedirectRule,
  SitemapEntry,
} from '../../../application/content/public.dto';
import { DbSessionMode } from '../../http/decorators/db-session.decorator';
import { Public, PublicCache } from '../../http/decorators/route.decorators';

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const slugOr404 = (slug: string) => (SLUG.test(slug) ? slug : '__invalid__');

/** Website content (published only, cached by content revision) + signed draft previews (never cached). */
@ApiTags('public: content')
@Public()
@Controller('public/v1')
export class PublicCmsController {
  constructor(private readonly cms: PublicCmsQueries) {}

  @Get('layout')
  @PublicCache()
  @ApiOperation({ summary: 'Site settings, menus and nav data for the header and footer' })
  @ApiOkResponse({ type: PublicLayoutResponse })
  layout() {
    return this.cms.layout();
  }

  @Get('quote-estimator')
  @PublicCache()
  @ApiOperation({ summary: 'Online quote estimator: option labels, price ranges (£) and cooling-load rules' })
  @ApiOkResponse({ type: PublicQuoteEstimator })
  async quoteEstimator() {
    return { data: await this.cms.quoteEstimator() };
  }

  @Get('pages/:slug')
  @PublicCache()
  @ApiOperation({ summary: 'Published page: SEO + visible blocks' })
  @ApiOkResponse({ type: PublicPageResponse })
  page(@Param('slug') slug: string) {
    return this.cms.page(slugOr404(slug));
  }

  @Get('posts')
  @PublicCache()
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'pageSize', required: false, type: Number })
  @ApiQuery({ name: 'category', required: false })
  @ApiOkResponse({ type: PublicPostPage })
  posts(@Query('page') page = '1', @Query('pageSize') pageSize = '12', @Query('category') category?: string) {
    const p = Math.max(1, Number.parseInt(page, 10) || 1);
    const s = Math.min(48, Math.max(1, Number.parseInt(pageSize, 10) || 12));
    return this.cms.posts(p, s, category?.slice(0, 60) || undefined);
  }

  @Get('posts/:slug')
  @PublicCache()
  @ApiOkResponse({ type: PublicPost })
  post(@Param('slug') slug: string) {
    return this.cms.post(slugOr404(slug));
  }

  @Get('redirects')
  @PublicCache({ maxAge: 300 })
  @ApiOkResponse({ type: [RedirectRule] })
  redirects() {
    return this.cms.redirects();
  }

  @Get('sitemap')
  @PublicCache({ maxAge: 300 })
  @ApiOkResponse({ type: [SitemapEntry] })
  sitemap() {
    return this.cms.sitemap();
  }

  @Get('preview/pages/:slug')
  @DbSessionMode('api')
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Robots-Tag', 'noindex, nofollow')
  @ApiOperation({ summary: 'Draft page for a signed preview link (token from the admin portal)' })
  @ApiOkResponse({ type: PublicPageResponse })
  previewPage(@Param('slug') slug: string, @Query('token') token?: string) {
    return this.cms.previewPage(slugOr404(slug), token);
  }

  @Get('preview/posts/:slug')
  @DbSessionMode('api')
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Robots-Tag', 'noindex, nofollow')
  @ApiOkResponse({ type: PublicPost })
  previewPost(@Param('slug') slug: string, @Query('token') token?: string) {
    return this.cms.previewPost(slugOr404(slug), token);
  }
}
