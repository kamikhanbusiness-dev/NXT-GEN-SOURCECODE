import { ApiProperty } from '@nestjs/swagger';

export class QuoteEstimateRange {
  min!: number;
  max!: number;
  annualMin!: number | null;
  annualMax!: number | null;
}

export class QuoteRequestReceipt {
  /** Quotation reference, e.g. Q-2026-000123 */
  reference!: string;
  title!: string;
  message!: string;
  /** Server-calculated estimate in £ (null when the request was dropped as spam) */
  @ApiProperty({ type: QuoteEstimateRange, nullable: true }) estimate!: QuoteEstimateRange | null;
}

export class EstimateEmailReceipt {
  /** Always true once accepted; the email itself is sent by the outbox (retried on failure). */
  sent!: boolean;
}
