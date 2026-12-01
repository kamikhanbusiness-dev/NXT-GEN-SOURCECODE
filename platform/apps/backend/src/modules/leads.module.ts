import { Module } from '@nestjs/common';
import { LeadUseCases } from '../application/leads/lead.use-cases';
import { AdminLeadsController } from '../presentation/controllers/admin/leads.controller';

@Module({
  controllers: [AdminLeadsController],
  providers: [LeadUseCases],
  exports: [LeadUseCases],
})
export class LeadsModule {}
