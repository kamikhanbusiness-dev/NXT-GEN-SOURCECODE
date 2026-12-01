import { Controller, Get, Param, ParseEnumPipe, Put } from '@nestjs/common';
import { ApiBody, ApiOkResponse, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import {
  MENU_KEYS,
  menuSchema,
  quoteEstimatorSchema,
  siteSettingsSchema,
  type MenuItem,
  type MenuKey,
  type QuoteEstimator,
  type SiteSettings,
} from '@nxtgen/shared-types';
import { SiteUseCases } from '../../../application/site/site.use-cases';
import {
  MenuResponse,
  MenusResponse,
  QuoteEstimatorResponse,
  SiteSettingsResponse,
} from '../../../application/site/site.dto';
import { AdminApi, Roles } from '../../http/decorators/route.decorators';
import { ZodBody } from '../../http/pipes/zod-body.pipe';

const settingsBody = z.object({ version: z.number().int().min(1), data: siteSettingsSchema });
const menuBody = z.object({ version: z.number().int().min(0) }).and(menuSchema);
const objectBody = { type: 'object', additionalProperties: true } as const;

@ApiTags('admin: site')
@AdminApi()
@Controller('admin/v1')
export class AdminSiteController {
  constructor(private readonly site: SiteUseCases) {}

  @Get('settings')
  @ApiOkResponse({ type: SiteSettingsResponse })
  settings() {
    return this.site.settings();
  }

  @Put('settings')
  @Roles('admin')
  @ApiOperation({ summary: 'Save site settings (business details, contact, hours, socials, SEO defaults)' })
  @ApiBody({ schema: { type: 'object', properties: { version: { type: 'integer' }, data: objectBody } } })
  @ApiOkResponse({ type: SiteSettingsResponse })
  saveSettings(@ZodBody(settingsBody) body: { version: number; data: SiteSettings }) {
    return this.site.saveSettings(body.data, body.version);
  }

  @Get('menus')
  @ApiOkResponse({ type: MenusResponse })
  menus() {
    return this.site.menus();
  }

  @Put('menus/:key')
  @Roles('admin')
  @ApiParam({ name: 'key', enum: MENU_KEYS })
  @ApiBody({
    schema: {
      type: 'object',
      properties: { version: { type: 'integer' }, items: { type: 'array', items: objectBody } },
    },
  })
  @ApiOkResponse({ type: MenuResponse })
  saveMenu(
    @Param('key', new ParseEnumPipe(MENU_KEYS)) key: MenuKey,
    @ZodBody(menuBody) body: { version: number; items: MenuItem[] },
  ) {
    return this.site.saveMenu(key, body.items, body.version);
  }

  @Get('quote-estimator')
  @ApiOkResponse({ type: QuoteEstimatorResponse })
  quoteEstimator() {
    return this.site.quoteEstimator();
  }

  @Put('quote-estimator')
  @Roles('admin')
  @ApiOperation({
    summary: 'Save the online quote estimator (labels, prices, multipliers). Live on the website within seconds.',
  })
  @ApiBody({ schema: { type: 'object', properties: { version: { type: 'integer' }, data: objectBody } } })
  @ApiOkResponse({ type: QuoteEstimatorResponse })
  saveQuoteEstimator(
    @ZodBody(z.object({ version: z.number().int().min(1), data: quoteEstimatorSchema }))
    body: {
      version: number;
      data: QuoteEstimator;
    },
  ) {
    return this.site.saveQuoteEstimator(body.data, body.version);
  }
}
