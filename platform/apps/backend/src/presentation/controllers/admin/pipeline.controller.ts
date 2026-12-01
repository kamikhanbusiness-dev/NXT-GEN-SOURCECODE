import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ApiCreatedResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { BookingUseCases } from '../../../application/bookings/bookings.use-cases';
import { AppointmentResponse, ScheduleJobDto } from '../../../application/bookings/bookings.dto';
import { QuotationUseCases } from '../../../application/quotations/quotation.use-cases';
import { CreateLeadQuotationDto, QuotationDetailResponse } from '../../../application/quotations/quotations.dto';
import { AdminApi } from '../../http/decorators/route.decorators';
import { Id } from '../../http/decorators/id-param.decorator';

/**
 * Moves work along the sales pipeline (BUSINESS-RULES #20): lead → quotation → booked job.
 * Status changes in between use the existing quotation and appointment endpoints; the database
 * keeps the lead in step with all of them.
 */
@ApiTags('admin: pipeline')
@AdminApi()
@Controller('admin/v1')
export class AdminPipelineController {
  constructor(
    private readonly quotations: QuotationUseCases,
    private readonly bookings: BookingUseCases,
  ) {}

  @Post('leads/:id/quotations')
  @ApiOperation({
    summary:
      'Start a quotation for a lead (customer details come from the lead; price it with POST /quotations/:id/items)',
  })
  @ApiCreatedResponse({ type: QuotationDetailResponse })
  createQuotation(@Id() id: string, @Body() dto: CreateLeadQuotationDto) {
    return this.quotations.createForLead(id, dto);
  }

  @Post('quotations/:id/appointments')
  @HttpCode(201)
  @ApiOperation({
    summary: 'Book the job for an accepted quotation: claims the slot, links quotation and lead, emails the customer',
  })
  @ApiCreatedResponse({ type: AppointmentResponse })
  scheduleJob(@Id() id: string, @Body() dto: ScheduleJobDto) {
    return this.bookings.scheduleForQuotation(id, dto);
  }
}
