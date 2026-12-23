import { Controller, Get, Inject, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { businessToday } from '@nxtgen/shared-types';
import { CONTENT_PORTS } from '../../../application/ports/content-port.tokens';
import { PORTS } from '../../../application/ports/port.tokens';
import { type Clock } from '../../../application/ports/clock.port';
import { type SalesReportReader } from '../../../application/ports/sales-report-reader.port';
import { buildSalesReport } from '../../../application/reports/sales-report';
import { SalesReportQueryDto, SalesReportResponse } from '../../../application/reports/sales-report.dto';
import { AppError } from '../../../shared/errors/app-error';
import { AdminApi, Roles } from '../../http/decorators/route.decorators';

const MAX_DAYS = 3 * 366;

/** Which channels and areas turn into visits and paid work. Owners only. */
@ApiTags('admin: sales report')
@AdminApi()
@Roles('admin')
@Controller('admin/v1/sales/report')
export class AdminSalesReportController {
  constructor(
    @Inject(CONTENT_PORTS.salesReport) private readonly reader: SalesReportReader,
    @Inject(PORTS.clock) private readonly clock: Clock,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Enquiries → visits → won / lost, by channel and by postcode district' })
  @ApiOkResponse({ type: SalesReportResponse })
  async report(@Query() q: SalesReportQueryDto) {
    const to = q.to ?? businessToday(this.clock.now());
    const from = q.from ?? shiftDays(to, -89);
    const days = (Date.parse(to) - Date.parse(from)) / 86_400_000;
    if (!(days >= 0))
      throw new AppError('VALIDATION_FAILED', 'The start date must be on or before the end date', {
        fields: { from: ['Pick a start date on or before the end date'] },
      });
    if (days > MAX_DAYS)
      throw new AppError('VALIDATION_FAILED', 'Pick a period of three years or less', {
        fields: { from: ['Pick a period of three years or less'] },
      });
    const [rows, areas] = await Promise.all([this.reader.enquiries(from, to), this.reader.areas()]);
    return buildSalesReport(rows, areas, { from, to });
  }
}

function shiftDays(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
