import { scoreSpam, SPAM_THRESHOLD } from './spam-scorer';
import { parseMetric } from '../statistics/statistic';
import { expectDomain } from '../shared/testing';

describe('reviews + statistics', () => {
  it('scores obvious spam above the threshold and genuine reviews below', () => {
    expect(
      scoreSpam({
        body: 'Best CASINO bonus at http://x.io http://y.io http://z.io',
        authorName: 'bot',
        recentFromSameIp: 0,
      }).score,
    ).toBeGreaterThanOrEqual(SPAM_THRESHOLD);
    expect(
      scoreSpam({
        body: 'Lovely tidy install, very quiet unit.',
        authorName: 'Jane',
        recentFromSameIp: 0,
        filledInMs: 60_000,
      }).score,
    ).toBeLessThan(SPAM_THRESHOLD);
  });
  it('parses whitelisted metrics only', () => {
    expect(parseMetric('years_since:2012')).toEqual({ kind: 'years_since', year: 2012 });
    expectDomain(() => parseMetric('drop table'), 'VALIDATION_FAILED');
  });
});
