import { Module } from '@nestjs/common';
import { AdminPipelineController } from '../presentation/controllers/admin/pipeline.controller';
import { BookingsModule } from './bookings.module';
import { QuotationsModule } from './quotations.module';

/** Endpoints that move work between leads, quotations and bookings (BUSINESS-RULES #20). */
@Module({
  imports: [QuotationsModule, BookingsModule],
  controllers: [AdminPipelineController],
})
export class PipelineModule {}
