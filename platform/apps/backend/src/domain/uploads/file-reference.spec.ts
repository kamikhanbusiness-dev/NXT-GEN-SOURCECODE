import { QUOTE_UPLOAD_PATH_RE, quoteUploadPath, safeFileName } from './file-reference';

describe('safeFileName', () => {
  it('keeps extensions and strips path tricks and unsafe characters', () => {
    expect(safeFileName('Living Room (1).JPG')).toBe('Living-Room-1-.JPG');
    expect(safeFileName('../../etc/passwd')).toBe('etc-passwd');
    expect(safeFileName('café façade.png')).toBe('cafe-facade.png');
    expect(safeFileName('')).toBe('file');
    expect(safeFileName(`${'a'.repeat(300)}.png`).length).toBe(120);
  });
});

describe('quote upload paths', () => {
  it('only accepts paths in the issued shape', () => {
    const p = quoteUploadPath('2026-11', '3f2c1e0a-1111-4222-8333-444455556666', 'room photo.jpg');
    expect(QUOTE_UPLOAD_PATH_RE.test(p)).toBe(true);
    expect(QUOTE_UPLOAD_PATH_RE.test('quotations/2026-11/../../media/x.png')).toBe(false);
    expect(QUOTE_UPLOAD_PATH_RE.test('media/abc/x.png')).toBe(false);
  });
});
