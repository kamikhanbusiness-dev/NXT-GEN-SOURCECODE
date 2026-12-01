import { Module } from '@nestjs/common';
import { MediaUseCases } from '../application/media/media.use-cases';
import { PageUseCases } from '../application/pages/page.use-cases';
import { PostUseCases } from '../application/posts/post.use-cases';
import { PublicCmsQueries } from '../application/content/public-cms.queries';
import { SiteUseCases } from '../application/site/site.use-cases';
import { AdminMediaController } from '../presentation/controllers/admin/media.controller';
import { AdminPagesController } from '../presentation/controllers/admin/pages.controller';
import { AdminPostsController } from '../presentation/controllers/admin/posts.controller';
import { AdminSiteController } from '../presentation/controllers/admin/site.controller';
import { PublicCmsController } from '../presentation/controllers/public/public-cms.controller';
import { UploadsModule } from './uploads.module';

/** Website CMS: pages (blocks + revisions), blog, site settings, menus, media library, public read API. */
@Module({
  imports: [UploadsModule],
  controllers: [
    AdminPagesController,
    AdminPostsController,
    AdminSiteController,
    AdminMediaController,
    PublicCmsController,
  ],
  providers: [PageUseCases, PostUseCases, SiteUseCases, MediaUseCases, PublicCmsQueries],
})
export class CmsModule {}
