import { greetingName } from './greeting-name';

describe('email greeting name', () => {
  it('keeps ordinary names, including accents, hyphens and apostrophes', () => {
    expect(greetingName('Sarah')).toBe('Sarah');
    expect(greetingName("  Zoë-Ann O'Neil ")).toBe("Zoë-Ann O'Neil");
  });

  it('strips links, markup and line breaks so the field cannot carry a message', () => {
    expect(greetingName('Win £££ at http://spam.example')).toBe('Win at http spam example');
    expect(greetingName('<b>Bob</b>\nClick here')).toBe('b Bob b Click here');
  });

  it('falls back to a neutral greeting', () => {
    expect(greetingName('!!!')).toBe('there');
  });
});
