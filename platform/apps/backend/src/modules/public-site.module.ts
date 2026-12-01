import { PublicQuoteRequestsController } from '../presentation/controllers/public/public-quote-requests.controller';
import { Module } from '@nestjs/common';
import { PublicContentController } from '../presentation/controllers/public/public-content.controller';
import { PublicEngagementController } from '../presentation/controllers/public/public-engagement.controller';
import { PublicFormsController } from '../presentation/controllers/public/public-forms.controller';
import { BookingsModule } from './bookings.module';
import { ContentModule } from './content.module';
import { FormsModule } from './forms.module';
import { LeadsModule } from './leads.module';
import { QuotationsModule } from './quotations.module';
import { UploadsModule } from './uploads.module';

/** /public/v1: the read-only, cached, rate-limited surface consumed by the landing page. */
@Module({
  imports: [ContentModule, FormsModule, QuotationsModule, UploadsModule, BookingsModule, LeadsModule],
  controllers: [
    PublicContentController,
    PublicFormsController,
    PublicEngagementController,
    PublicQuoteRequestsController,
  ],
})
export class PublicSiteModule {}
