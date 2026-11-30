import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags, ApiTooManyRequestsResponse } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { PublishedFormQuery } from '../../../application/forms/published-form.query';
import { PublishedFormResponse, SubmissionReceiptResponse, SubmitFormDto } from '../../../application/forms/forms.dto';
import { SubmitQuotationUseCase } from '../../../application/quotations/submit-quotation.use-case';
import { RequestUploadDto, UploadTicketResponse, UploadUseCases } from '../../../application/uploads/uploads.use-cases';
import { Public, PublicCache } from '../../http/decorators/route.decorators';
import { SubmitThrottle } from '../../http/decorators/throttle.decorators';

@ApiTags('public: forms')
@Public()
@Controller('public/v1/forms')
export class PublicFormsController {
  constructor(
    private readonly forms: PublishedFormQuery,
    private readonly submit: SubmitQuotationUseCase,
    private readonly uploads: UploadUseCases,
  ) {}

  @Post(':key/uploads')
  @Throttle({ default: { limit: 15, ttl: 600_000 } })
  @ApiOperation({
    summary:
      'Signed upload URL for one file of a `file` field. PUT the bytes there, then put {path,name,size,mime} in the answer',
  })
  @ApiOkResponse({ type: UploadTicketResponse })
  upload(@Param('key') key: string, @Body() dto: RequestUploadDto) {
    return this.uploads.requestQuoteUpload(key, dto);
  }

  @Get(':key')
  @PublicCache()
  @ApiOperation({ summary: 'Current published form schema. Render it, then submit with its versionId' })
  @ApiOkResponse({ type: PublishedFormResponse })
  get(@Param('key') key: string) {
    return this.forms.byKey(key);
  }

  @Post(':key/submissions')
  @SubmitThrottle()
  @ApiOperation({
    summary: 'Submit answers. Validated server-side against the submitted (or recently replaced) version',
  })
  @ApiOkResponse({ type: SubmissionReceiptResponse })
  @ApiTooManyRequestsResponse({ description: 'RATE_LIMITED' })
  submission(@Param('key') key: string, @Body() dto: SubmitFormDto) {
    return this.submit.execute(key, dto);
  }
}
