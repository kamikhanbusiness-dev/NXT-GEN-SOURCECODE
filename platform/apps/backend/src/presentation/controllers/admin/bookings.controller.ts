import { Body, Controller, Get, HttpCode, Post, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { BookingUseCases } from '../../../application/bookings/bookings.use-cases';
import {
  AdminAppointmentStatusDto,
  AdminCancelDto,
  AdminRescheduleDto,
  AppointmentResponse,
  GenerateSlotsDto,
  ListAppointmentsQueryDto,
  SlotQueryDto,
  SlotResponse,
} from '../../../application/bookings/bookings.dto';
import { AdminApi, Roles } from '../../http/decorators/route.decorators';
import { Id } from '../../http/decorators/id-param.decorator';

@ApiTags('admin: bookings')
@AdminApi()
@Controller('admin/v1')
export class AdminBookingsController {
  constructor(private readonly bookings: BookingUseCases) {}

  @Get('appointments')
  list(@Query() q: ListAppointmentsQueryDto) {
    return this.bookings.list(q);
  }

  @Get('appointments/:id')
  @ApiOkResponse({ type: AppointmentResponse })
  get(@Id() id: string) {
    return this.bookings.get(id);
  }

  @Post('appointments/:id/cancel')
  @HttpCode(200)
  @ApiOperation({ summary: 'Cancel; inside the cutoff window the reason is recorded as an override' })
  cancel(@Id() id: string, @Body() dto: AdminCancelDto) {
    return this.bookings.adminCancel(id, dto);
  }

  @Post('appointments/:id/reschedule')
  @HttpCode(200)
  reschedule(@Id() id: string, @Body() dto: AdminRescheduleDto) {
    return this.bookings.adminReschedule(id, dto);
  }

  @Post('appointments/:id/status')
  @HttpCode(200)
  @ApiOkResponse({ type: AppointmentResponse })
  setStatus(@Id() id: string, @Body() dto: AdminAppointmentStatusDto) {
    return this.bookings.adminSetStatus(id, dto);
  }

  @Get('slots')
  @ApiOkResponse({ type: [SlotResponse] })
  slots(@Query() q: SlotQueryDto) {
    return this.bookings.slots(q.from, q.to);
  }

  @Post('slots/generate')
  @Roles('admin')
  @ApiOperation({ summary: 'Generate slots in local wall-clock time (DST-safe); overlapping slots are skipped' })
  generate(@Body() dto: GenerateSlotsDto) {
    return this.bookings.generateSlots(dto);
  }
}
