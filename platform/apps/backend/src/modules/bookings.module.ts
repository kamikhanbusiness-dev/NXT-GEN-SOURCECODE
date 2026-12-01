import { Module } from '@nestjs/common';
import { BookingUseCases } from '../application/bookings/bookings.use-cases';
import { AdminBookingsController } from '../presentation/controllers/admin/bookings.controller';
import { LeadsModule } from './leads.module';

@Module({
  imports: [LeadsModule],
  controllers: [AdminBookingsController],
  providers: [BookingUseCases],
  exports: [BookingUseCases],
})
export class BookingsModule {}
