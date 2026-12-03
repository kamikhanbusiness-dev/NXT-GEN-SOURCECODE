import { Body, Controller, Inject, Post } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ReviewUseCases } from '../../../application/reviews/review.use-cases';
import { PublicLeadDto, PublicReviewDto } from '../../../application/content/content.dto';
import { SPAM_GUARD, type SpamGuard } from '../../../application/ports/spam-guard.port';
import { LeadUseCases } from '../../../application/leads/lead.use-cases';
import { Public } from '../../http/decorators/route.decorators';
import { ReceivedResponse } from '../../../application/content/public.dto';
import { SubmitThrottle } from '../../http/decorators/throttle.decorators';

@ApiTags('public: engagement')
@Public()
@Controller('public/v1')
export class PublicEngagementController {
  constructor(
    private readonly reviews: ReviewUseCases,
    private readonly leads: LeadUseCases,
    @Inject(SPAM_GUARD) private readonly spam: SpamGuard,
  ) {}

  @Post('reviews')
  @SubmitThrottle()
  @ApiOperation({ summary: 'Submit a review (goes to the moderation queue)' })
  @ApiOkResponse({ type: ReceivedResponse })
  review(@Body() dto: PublicReviewDto) {
    return this.reviews.submit(dto);
  }

  @Post('leads')
  @SubmitThrottle()
  @ApiOperation({ summary: 'Contact form or call-back request → a lead in Sales' })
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
      serviceLabel: dto.service ?? null,
      attribution: dto.attribution,
      consentMarketing: dto.consentMarketing,
    });
    return { received: true };
  }
}
