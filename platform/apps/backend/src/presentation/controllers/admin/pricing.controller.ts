import { Body, Controller, Delete, Get, HttpCode, Patch, Post, Query } from '@nestjs/common';
import { ApiConflictResponse, ApiOkResponse, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { PricingUseCases } from '../../../application/services/pricing.use-cases';
import {
  CreateDiscountDto,
  CreatePricingTierDto,
  DiscountResponse,
  DiscountWithWarningsResponse,
  PricingTierResponse,
  SchedulePriceChangeDto,
  UpdateDiscountDto,
  UpdatePricingTierDto,
} from '../../../application/services/services.dto';
import { VersionDto } from '../../../application/content/content.dto';
import { AdminApi, Roles } from '../../http/decorators/route.decorators';
import { Id } from '../../http/decorators/id-param.decorator';

@ApiTags('admin: pricing')
@AdminApi()
@Controller('admin/v1')
export class AdminPricingController {
  constructor(private readonly pricing: PricingUseCases) {}

  @Get('services/:id/pricing')
  @ApiQuery({ name: 'includeEnded', required: false, type: Boolean })
  @ApiOkResponse({ type: [PricingTierResponse] })
  tiers(@Id() id: string, @Query('includeEnded') includeEnded?: string) {
    return this.pricing.listTiers(id, includeEnded === 'true');
  }

  @Post('services/:id/pricing')
  @Roles('admin')
  @ApiOkResponse({ type: PricingTierResponse })
  @ApiConflictResponse({ description: 'PRICING_PERIOD_OVERLAP' })
  createTier(@Id() id: string, @Body() dto: CreatePricingTierDto) {
    return this.pricing.createTier(id, dto);
  }

  @Patch('pricing/:id')
  @Roles('admin')
  @ApiOkResponse({ type: PricingTierResponse })
  updateTier(@Id() id: string, @Body() dto: UpdatePricingTierDto) {
    return this.pricing.updateTier(id, dto);
  }

  @Post('pricing/:id/schedule')
  @Roles('admin')
  @ApiOperation({ summary: 'Schedule a price change from a date (ends the current row, starts a new one atomically)' })
  scheduleChange(@Id() id: string, @Body() dto: SchedulePriceChangeDto) {
    return this.pricing.schedulePriceChange(id, dto);
  }

  @Delete('pricing/:id')
  @Roles('admin')
  @HttpCode(204)
  removeTier(@Id() id: string, @Body() dto: VersionDto) {
    return this.pricing.removeTier(id, dto.version);
  }

  @Get('pricing/:id/history')
  history(@Id() id: string) {
    return this.pricing.history(id);
  }

  @Get('discounts')
  @ApiQuery({ name: 'serviceId', required: false })
  @ApiQuery({ name: 'includeExpired', required: false, type: Boolean })
  @ApiOkResponse({ type: [DiscountResponse] })
  discounts(@Query('serviceId') serviceId?: string, @Query('includeExpired') includeExpired?: string) {
    return this.pricing.listDiscounts(serviceId, includeExpired === 'true');
  }

  @Post('discounts')
  @Roles('admin')
  @ApiOkResponse({ type: DiscountWithWarningsResponse })
  createDiscount(@Body() dto: CreateDiscountDto) {
    return this.pricing.createDiscount(dto);
  }

  @Patch('discounts/:id')
  @Roles('admin')
  @ApiOkResponse({ type: DiscountWithWarningsResponse })
  updateDiscount(@Id() id: string, @Body() dto: UpdateDiscountDto) {
    return this.pricing.updateDiscount(id, dto);
  }

  @Delete('discounts/:id')
  @Roles('admin')
  @HttpCode(204)
  removeDiscount(@Id() id: string) {
    return this.pricing.removeDiscount(id);
  }
}
