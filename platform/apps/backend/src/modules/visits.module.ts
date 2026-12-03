import { Module } from '@nestjs/common';
import { VisitUseCases } from '../application/visits/visit.use-cases';
import { AdminVisitsController } from '../presentation/controllers/admin/visits.controller';

/** Scheduled visits: shared by quotations and leads, worked by Workers and Owners. */
@Module({
  controllers: [AdminVisitsController],
  providers: [VisitUseCases],
  exports: [VisitUseCases],
})
export class VisitsModule {}
