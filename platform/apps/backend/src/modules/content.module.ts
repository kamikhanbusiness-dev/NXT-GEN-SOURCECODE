import { Module } from '@nestjs/common';
import { CoverageUseCases } from '../application/areas/coverage.use-cases';
import { ContentUseCases } from '../application/content/content.use-cases';
import { PublicContentQueries } from '../application/content/public-content.queries';
import { ReviewUseCases } from '../application/reviews/review.use-cases';
import {
  FaqCategoriesController,
  FaqsController,
  ReviewsController,
  RedirectsController,
  ServiceAreasController,
  ServiceCategoriesController,
  StatisticsController,
  TestimonialsController,
  ProjectsController,
} from '../presentation/controllers/admin/content-resources.controller';
import { CoverageController } from '../presentation/controllers/admin/coverage.controller';
import { ReviewModerationController } from '../presentation/controllers/admin/review-moderation.controller';

/** Website content: testimonials, projects (Our work), reviews, FAQs, statistics, categories, areas, coverage and redirects. */
@Module({
  controllers: [
    TestimonialsController,
    FaqCategoriesController,
    FaqsController,
    StatisticsController,
    ServiceCategoriesController,
    ServiceAreasController,
    ReviewsController,
    ReviewModerationController,
    RedirectsController,
    CoverageController,
    ProjectsController,
  ],
  providers: [ContentUseCases, ReviewUseCases, CoverageUseCases, PublicContentQueries],
  exports: [ReviewUseCases, PublicContentQueries],
})
export class ContentModule {}
