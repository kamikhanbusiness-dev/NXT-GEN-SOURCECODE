import { Module } from '@nestjs/common';
import { VisitUseCases } from '../application/visits/visit.use-cases';
import { AdminSalesReportController } from '../presentation/controllers/admin/sales-report.controller';
import { AdminVisitsController } from '../presentation/controllers/admin/visits.controller';

/** Scheduled visits: shared by quotations and leads, worked by Workers and Owners. */
@Module({
  controllers: [AdminVisitsController, AdminSalesReportController],
  providers: [VisitUseCases],
  exports: [VisitUseCases],
})
export class VisitsModule {}
