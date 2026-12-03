import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { PublicContentQueries } from '../../../application/content/public-content.queries';
import { Public, PublicCache } from '../../http/decorators/route.decorators';
import {
  PublicArea,
  PublicAreaDetail,
  PublicFaqsResponse,
  PublicProject,
  PublicReviewPage,
  PublicReviewSummary,
  PublicServiceDetail,
  PublicServiceSummary,
  PublicStatistic,
  PublicTestimonial,
} from '../../../application/content/public.dto';

@ApiTags('public: content')
@Public()
@Controller('public/v1')
export class PublicContentController {
  constructor(private readonly content: PublicContentQueries) {}

  @Get('services')
  @PublicCache()
  @ApiOkResponse({ type: [PublicServiceSummary] })
  services() {
    return this.content.services();
  }

  @Get('services/:slug')
  @PublicCache()
  @ApiOperation({ summary: 'Service with current pricing tiers, automatic offers, covered areas and FAQs' })
  @ApiOkResponse({ type: PublicServiceDetail })
  service(@Param('slug') slug: string) {
    return this.content.service(slug);
  }

  @Get('areas')
  @PublicCache()
  @ApiOkResponse({ type: [PublicArea] })
  areas() {
    return this.content.areas();
  }

  @Get('areas/:slug')
  @PublicCache()
  @ApiOkResponse({ type: PublicAreaDetail })
  area(@Param('slug') slug: string) {
    return this.content.area(slug);
  }

  @Get('testimonials')
  @PublicCache()
  @ApiQuery({ name: 'featured', required: false, type: Boolean })
  @ApiOkResponse({ type: [PublicTestimonial] })
  testimonials(@Query('featured') featured?: string) {
    return this.content.testimonials(featured === 'true');
  }

  @Get('projects')
  @PublicCache()
  @ApiOperation({ summary: 'Our work: published projects with their photo galleries, in display order' })
  @ApiQuery({ name: 'featured', required: false, type: Boolean })
  @ApiOkResponse({ type: [PublicProject] })
  projects(@Query('featured') featured?: string) {
    return this.content.projects(featured === 'true');
  }

  @Get('projects/:slug')
  @PublicCache()
  @ApiOkResponse({ type: PublicProject })
  project(@Param('slug') slug: string) {
    return this.content.project(slug);
  }

  @Get('reviews')
  @PublicCache()
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'pageSize', required: false, type: Number })
  @ApiQuery({ name: 'serviceId', required: false })
  @ApiOkResponse({ type: PublicReviewPage })
  reviews(@Query('page') page = '1', @Query('pageSize') pageSize = '10', @Query('serviceId') serviceId?: string) {
    const p = Math.max(1, Number.parseInt(page, 10) || 1);
    const s = Math.min(50, Math.max(1, Number.parseInt(pageSize, 10) || 10));
    return this.content.reviews(p, s, serviceId && /^[0-9a-f-]{36}$/i.test(serviceId) ? serviceId : undefined);
  }

  @Get('reviews/summary')
  @PublicCache()
  @ApiOkResponse({ type: PublicReviewSummary })
  reviewSummary() {
    return this.content.reviewSummary();
  }

  @Get('faqs')
  @PublicCache()
  @ApiQuery({ name: 'q', required: false })
  @ApiQuery({ name: 'category', required: false })
  @ApiOkResponse({ type: PublicFaqsResponse })
  faqs(@Query('q') q?: string, @Query('category') category?: string) {
    return this.content.faqs(q?.slice(0, 100) || undefined, category?.slice(0, 80) || undefined);
  }

  @Get('statistics')
  @PublicCache({ maxAge: 300 })
  @ApiOkResponse({ type: [PublicStatistic] })
  statistics() {
    return this.content.statistics();
  }
}
