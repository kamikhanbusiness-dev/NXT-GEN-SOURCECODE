import { buildSalesReport } from './sales-report';
import type { EnquiryOutcomeRow } from '../ports/sales-report-reader.port';

const row = (p: Partial<EnquiryOutcomeRow>): EnquiryOutcomeRow => ({
  kind: 'quotation',
  channel: 'google_maps',
  postcode: 'NG15 6AB',
  visitStatus: null,
  outcome: null,
  jobValuePence: null,
  ...p,
});

describe('buildSalesReport', () => {
  const areas = [
    { name: 'Hucknall', prefixes: ['NG15'] },
    { name: 'Nottingham City', prefixes: ['NG1', 'NG2'] },
    { name: 'West Bridgford', prefixes: ['NG2'] },
  ];
  const range = { from: '2026-10-01', to: '2026-12-31' };

  it('counts each step of the funnel once', () => {
    const r = buildSalesReport(
      [
        row({}),
        row({ visitStatus: 'scheduled' }),
        row({ visitStatus: 'done' }),
        row({ visitStatus: 'done', outcome: 'no_decision' }),
        row({ visitStatus: 'done', outcome: 'lost' }),
        row({ visitStatus: 'done', outcome: 'won', jobValuePence: 250_000 }),
        row({ visitStatus: 'done', outcome: 'won', jobValuePence: 400_000 }),
      ],
      areas,
      range,
    );
    expect(r.totals).toEqual({
      enquiries: 7,
      visits: 6,
      visitsDone: 5,
      won: 2,
      lost: 1,
      waiting: 1,
      unrecorded: 1,
      wonValuePence: 650_000,
    });
    expect(r.from).toBe('2026-10-01');
  });

  it('groups by channel, most won value first and unknown last', () => {
    const r = buildSalesReport(
      [
        row({ channel: 'unknown', visitStatus: 'done', outcome: 'won', jobValuePence: 900_000 }),
        row({ channel: 'google_organic' }),
        row({ channel: 'google_maps', visitStatus: 'done', outcome: 'won', jobValuePence: 300_000 }),
        row({ channel: 'manual', kind: 'lead' }),
        row({ channel: '' }),
      ],
      areas,
      range,
    );
    expect(r.byChannel.map((c) => [c.channel, c.enquiries])).toEqual([
      ['google_maps', 1],
      ['google_organic', 1],
      ['manual', 1],
      ['unknown', 2],
    ]);
  });

  it('groups by postcode district and names the areas that list it', () => {
    const r = buildSalesReport(
      [
        row({ postcode: 'ng2 7aa' }),
        row({ postcode: 'NG27AA' }),
        row({ postcode: null }),
        row({ postcode: 'NG15 1AA' }),
      ],
      areas,
      range,
    );
    expect(r.byDistrict.map((d) => [d.district, d.enquiries, d.areas])).toEqual([
      ['NG2', 2, ['Nottingham City', 'West Bridgford']],
      ['NG15', 1, ['Hucknall']],
      ['unknown', 1, []],
    ]);
  });
});
