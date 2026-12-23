import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, Matches } from 'class-validator';

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export class SalesReportQueryDto {
  /** First day (London, YYYY-MM-DD). Default: 89 days before `to` */
  @IsOptional() @Matches(DATE, { message: 'Use the format YYYY-MM-DD' }) from?: string;
  /** Last day, inclusive (London, YYYY-MM-DD). Default: today */
  @IsOptional() @Matches(DATE, { message: 'Use the format YYYY-MM-DD' }) to?: string;
}

export class SalesFunnelResponse {
  /** Quotations and leads received in the period */
  enquiries!: number;
  /** Of those, a visit was booked */
  visits!: number;
  /** And the visit is done */
  visitsDone!: number;
  won!: number;
  lost!: number;
  /** Done visits waiting on the customer's decision */
  waiting!: number;
  /** Done visits with no outcome recorded yet */
  unrecorded!: number;
  /** Agreed prices of won jobs, pence */
  wonValuePence!: number;
}

export class SalesChannelRow extends SalesFunnelResponse {
  /** An attribution channel, 'manual' (added by staff) or 'unknown' */
  channel!: string;
}

export class SalesDistrictRow extends SalesFunnelResponse {
  /** Postcode district (e.g. NG15), or 'unknown' */
  district!: string;
  /** Service areas that list this district */
  areas!: string[];
}

export class SalesReportResponse {
  from!: string;
  to!: string;
  @ApiProperty({ type: SalesFunnelResponse }) totals!: SalesFunnelResponse;
  @ApiProperty({ type: [SalesChannelRow] }) byChannel!: SalesChannelRow[];
  @ApiProperty({ type: [SalesDistrictRow] }) byDistrict!: SalesDistrictRow[];
}
