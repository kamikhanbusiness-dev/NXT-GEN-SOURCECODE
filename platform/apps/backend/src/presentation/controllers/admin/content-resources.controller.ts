import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Patch,
  Post,
  Put,
  Query,
  ValidationPipe,
  type Type,
} from '@nestjs/common';
import { ApiBody, ApiTags } from '@nestjs/swagger';
import { ContentUseCases } from '../../../application/content/content.use-cases';
import { RESOURCES, type ResourceDef } from '../../../application/content/content.resources';
import {
  ContentListQueryDto,
  CreateFaqCategoryDto,
  CreateFaqDto,
  CreateReviewDto,
  CreateServiceAreaDto,
  CreateServiceCategoryDto,
  CreateStatisticDto,
  CreateTestimonialDto,
  UpdateFaqCategoryDto,
  UpdateFaqDto,
  UpdateReviewDto,
  UpdateServiceAreaDto,
  UpdateServiceCategoryDto,
  UpdateStatisticDto,
  UpdateTestimonialDto,
  VersionDto,
  CreateRedirectDto,
  UpdateRedirectDto,
  CreateProjectDto,
  UpdateProjectDto,
} from '../../../application/content/content.dto';
import { ReorderDto } from '../../../application/services/services.dto';
import { AdminApi, Roles } from '../../http/decorators/route.decorators';
import { validationOptions } from '../../http/pipes/validation.pipe';
import { Id } from '../../http/decorators/id-param.decorator';

/**
 * Builds a CRUD controller for a registry resource. The DTO classes are real classes, so
 * the global ValidationPipe and Swagger both see them (generic `any` bodies would bypass both).
 */
function contentController<C extends object, U extends object>(
  def: ResourceDef,
  tag: string,
  CreateDto: Type<C>,
  UpdateDto: Type<U>,
) {
  // The generic body type is erased at runtime (the global pipe sees Object and skips it),
  // so each route validates against its concrete DTO explicitly.
  const createPipe = new ValidationPipe({ ...validationOptions, expectedType: CreateDto });
  const updatePipe = new ValidationPipe({ ...validationOptions, expectedType: UpdateDto });

  @ApiTags(tag)
  @AdminApi()
  @Controller(`admin/v1/${def.path}`)
  class ContentController {
    constructor(readonly content: ContentUseCases) {}

    @Get()
    list(@Query() q: ContentListQueryDto) {
      return this.content.list(def, q);
    }

    @Get(':id')
    get(@Id() id: string) {
      return this.content.get(def, id);
    }

    @Post()
    @Roles(def.writeRole)
    @ApiBody({ type: CreateDto })
    create(@Body(createPipe) dto: C) {
      return this.content.create(def, dto as Record<string, unknown>);
    }

    @Patch(':id')
    @Roles(def.writeRole)
    @ApiBody({ type: UpdateDto })
    update(@Id() id: string, @Body(updatePipe) dto: U) {
      return this.content.update(def, id, dto as Record<string, unknown> & { version: number });
    }

    @Delete(':id')
    @Roles(def.writeRole)
    @HttpCode(204)
    remove(@Id() id: string, @Body() dto: VersionDto) {
      return this.content.remove(def, id, dto.version);
    }

    @Post(':id/restore')
    @Roles('admin')
    @HttpCode(200)
    restore(@Id() id: string, @Body() dto: VersionDto) {
      return this.content.restore(def, id, dto.version);
    }

    @Put('order')
    @Roles(def.writeRole)
    @HttpCode(204)
    reorder(@Body() dto: ReorderDto) {
      return this.content.reorder(def, dto);
    }
  }
  Object.defineProperty(ContentController, 'name', {
    value: `Admin${def.table.replace(/(^|_)([a-z])/g, (_, __, c: string) => c.toUpperCase())}Controller`,
  });
  return ContentController;
}

export const TestimonialsController = contentController(
  RESOURCES.testimonials,
  'admin: testimonials',
  CreateTestimonialDto,
  UpdateTestimonialDto,
);

export const FaqCategoriesController = contentController(
  RESOURCES.faqCategories,
  'admin: faqs',
  CreateFaqCategoryDto,
  UpdateFaqCategoryDto,
);

export const FaqsController = contentController(RESOURCES.faqs, 'admin: faqs', CreateFaqDto, UpdateFaqDto);

export const StatisticsController = contentController(
  RESOURCES.statistics,
  'admin: statistics',
  CreateStatisticDto,
  UpdateStatisticDto,
);

export const ServiceCategoriesController = contentController(
  RESOURCES.serviceCategories,
  'admin: services',
  CreateServiceCategoryDto,
  UpdateServiceCategoryDto,
);

export const ServiceAreasController = contentController(
  RESOURCES.serviceAreas,
  'admin: areas',
  CreateServiceAreaDto,
  UpdateServiceAreaDto,
);

export const ReviewsController = contentController(
  RESOURCES.reviews,
  'admin: reviews',
  CreateReviewDto,
  UpdateReviewDto,
);
export const RedirectsController = contentController(
  RESOURCES.redirects,
  'admin: seo',
  CreateRedirectDto,
  UpdateRedirectDto,
);

export const ProjectsController = contentController(
  RESOURCES.projects,
  'admin: our work',
  CreateProjectDto,
  UpdateProjectDto,
);
