import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ReviewUseCases } from '../../../application/reviews/review.use-cases';
import { ModerateReviewDto } from '../../../application/content/content.dto';
import { AdminApi } from '../../http/decorators/route.decorators';
import { Id } from '../../http/decorators/id-param.decorator';

@ApiTags('admin: reviews')
@AdminApi()
@Controller('admin/v1/reviews')
export class ReviewModerationController {
  constructor(private readonly reviews: ReviewUseCases) {}

  @Post(':id/moderate')
  @HttpCode(200)
  @ApiOperation({ summary: 'Approve / reject / mark as spam' })
  moderate(@Id() id: string, @Body() dto: ModerateReviewDto) {
    return this.reviews.moderate(id, dto);
  }
}
