import { Body, Controller, Post } from '@nestjs/common';
import { ApiBody, ApiOkResponse, ApiOperation, ApiTags, ApiTooManyRequestsResponse } from '@nestjs/swagger';
import { QuoteRequestReceipt } from '../../../application/quotations/website-quote.dto';
import { SubmitWebsiteQuoteUseCase } from '../../../application/quotations/submit-website-quote.use-case';
import { Public } from '../../http/decorators/route.decorators';
import { SubmitThrottle } from '../../http/decorators/throttle.decorators';

/** The website's instant quote wizard. Validated against the admin-configured quote form. */
@ApiTags('public: quotes')
@Public()
@Controller('public/v1/quote-requests')
export class PublicQuoteRequestsController {
  constructor(private readonly submit: SubmitWebsiteQuoteUseCase) {}

  @Post()
  @SubmitThrottle()
  @ApiOperation({
    summary: 'Submit the instant quote wizard: creates a priced quotation (channel website_quote) and links a lead',
    description: 'Fields and options follow Quote estimator → Quote form. The price is always recalculated on the server.',
  })
  @ApiBody({ schema: { type: 'object', additionalProperties: true } })
  @ApiOkResponse({ type: QuoteRequestReceipt })
  @ApiTooManyRequestsResponse({ description: 'RATE_LIMITED' })
  create(@Body() body: Record<string, unknown>) {
    return this.submit.execute(body);
  }
}
