import { Module } from '@nestjs/common';
import { QuotationUseCases } from '../application/quotations/quotation.use-cases';
import { SubmitQuotationUseCase } from '../application/quotations/submit-quotation.use-case';
import { SubmitWebsiteQuoteUseCase } from '../application/quotations/submit-website-quote.use-case';
import { EmailEstimateUseCase } from '../application/quotations/email-estimate.use-case';
import { LeadsModule } from './leads.module';
import { AdminQuotationsController } from '../presentation/controllers/admin/quotations.controller';
import { UploadsModule } from './uploads.module';
import { VisitsModule } from './visits.module';

@Module({
  imports: [VisitsModule, UploadsModule, LeadsModule],
  controllers: [AdminQuotationsController],
  providers: [QuotationUseCases, SubmitQuotationUseCase, SubmitWebsiteQuoteUseCase, EmailEstimateUseCase],
  exports: [QuotationUseCases, SubmitQuotationUseCase, SubmitWebsiteQuoteUseCase, EmailEstimateUseCase],
})
export class QuotationsModule {}
