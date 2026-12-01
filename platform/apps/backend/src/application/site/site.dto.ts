import { ApiProperty } from '@nestjs/swagger';

export class SiteSettingsResponse {
  /** SiteSettings (siteSettingsSchema in @nxtgen/shared-types) */
  @ApiProperty({ type: 'object', additionalProperties: true }) data!: Record<string, unknown>;
  version!: number;
  updatedAt!: Date;
}

export class MenuResponse {
  @ApiProperty({ type: 'array', items: { type: 'object', additionalProperties: true } }) data!: Record<
    string,
    unknown
  >[];
  version!: number;
  updatedAt!: Date;
}

export class MenusResponse {
  @ApiProperty({ type: MenuResponse }) header!: MenuResponse;
  @ApiProperty({ type: MenuResponse }) topbar!: MenuResponse;
  @ApiProperty({ type: MenuResponse }) footer!: MenuResponse;
}

export class QuoteEstimatorResponse {
  /** QuoteEstimator (quoteEstimatorSchema in @nxtgen/shared-types) */
  @ApiProperty({ type: 'object', additionalProperties: true }) data!: Record<string, unknown>;
  version!: number;
  updatedAt!: Date;
}
