import { Module } from '@nestjs/common';
import { QuotationUseCases } from '../application/quotations/quotation.use-cases';
import { SubmitQuotationUseCase } from '../application/quotations/submit-quotation.use-case';
import { AdminQuotationsController } from '../presentation/controllers/admin/quotations.controller';
import { UploadsModule } from './uploads.module';
import { VisitsModule } from './visits.module';

@Module({
  imports: [VisitsModule, UploadsModule],
  controllers: [AdminQuotationsController],
  providers: [QuotationUseCases, SubmitQuotationUseCase],
  exports: [QuotationUseCases, SubmitQuotationUseCase],
})
export class QuotationsModule {}
