import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ReviewUseCases } from '../../../application/reviews/review.use-cases';
import { PublicLeadDto, PublicReviewDto } from '../../../application/content/content.dto';
import { SPAM_GUARD, type SpamGuard } from '../../../application/ports/spam-guard.port';
import { BookingUseCases } from '../../../application/bookings/bookings.use-cases';
import {
  AvailabilityQueryDto,
  BookAppointmentDto,
  BookingReceiptResponse,
  ManageBookingDto,
  PublicRescheduleDto,
  PublicSlotResponse,
} from '../../../application/bookings/bookings.dto';
import { LeadUseCases } from '../../../application/leads/lead.use-cases';
import { Inject } from '@nestjs/common';
import { Public } from '../../http/decorators/route.decorators';
import { ReceivedResponse } from '../../../application/content/public.dto';
import { SubmitThrottle } from '../../http/decorators/throttle.decorators';

@ApiTags('public: engagement')
@Public()
@Controller('public/v1')
export class PublicEngagementController {
  constructor(
    private readonly bookings: BookingUseCases,
    private readonly reviews: ReviewUseCases,
    private readonly leads: LeadUseCases,
    @Inject(SPAM_GUARD) private readonly spam: SpamGuard,
  ) {}

  @Get('availability')
  @ApiOkResponse({ type: [PublicSlotResponse] })
  availability(@Query() q: AvailabilityQueryDto) {
    return this.bookings.availability(q);
  }

  @Post('bookings')
  @SubmitThrottle()
  @ApiOkResponse({ type: BookingReceiptResponse })
  book(@Body() dto: BookAppointmentDto) {
    return this.bookings.book(dto);
  }

  @Post('bookings/:reference/cancel')
  @HttpCode(200)
  @SubmitThrottle()
  cancel(@Param('reference') reference: string, @Body() dto: ManageBookingDto) {
    return this.bookings.cancelByCustomer(reference, dto);
  }

  @Post('bookings/:reference/reschedule')
  @HttpCode(200)
  @SubmitThrottle()
  reschedule(@Param('reference') reference: string, @Body() dto: PublicRescheduleDto) {
    return this.bookings.rescheduleByCustomer(reference, dto);
  }

  @Post('reviews')
  @SubmitThrottle()
  @ApiOperation({ summary: 'Submit a review (goes to the moderation queue)' })
  @ApiOkResponse({ type: ReceivedResponse })
  review(@Body() dto: PublicReviewDto) {
    return this.reviews.submit(dto);
  }

  @Post('leads')
  @SubmitThrottle()
  @ApiOperation({ summary: 'Contact form or callback request' })
  @ApiOkResponse({ type: ReceivedResponse })
  async lead(@Body() dto: PublicLeadDto) {
    const verdict = await this.spam.check({
      honeypot: dto.website,
      startedAt: dto.startedAt,
      captchaToken: dto.captchaToken,
    });
    if (verdict === 'silent_drop') return { received: true };
    await this.leads.capture({
      fullName: dto.fullName,
      email: dto.email ?? null,
      phone: dto.phone ?? null,
      postcode: dto.postcode ?? null,
      message: dto.message,
      source: dto.kind,
      attribution: dto.attribution,
      activityLabel:
        dto.kind === 'callback'
          ? 'Callback requested'
          : dto.kind === 'quote_form'
            ? 'Online quote request'
            : 'Contact form message',
    });
    return { received: true };
  }
}
