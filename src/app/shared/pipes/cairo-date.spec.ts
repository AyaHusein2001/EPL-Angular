import { CairoDate, cairoDay } from './cairo-date';

describe('CairoDate', () => {
  const pipe = new CairoDate();

  it('should show winter dates two hours ahead of UTC', () => {
    const text = pipe.transform('2027-01-10T18:00:00Z');
    expect(text).toContain('10 Jan 2027');
    expect(text).toContain('20:00');
  });

  it('should show summer dates three hours ahead of UTC', () => {
    expect(pipe.transform('2027-07-10T18:00:00Z')).toContain('21:00');
  });

  it('should show one part, on the Cairo day', () => {
    const parts = ['weekday', 'day', 'month', 'month and year', 'date', 'time'] as const;
    expect(parts.map((part) => pipe.transform('2027-01-31T22:30:00Z', part))).toEqual([
      'Mon',
      '1',
      'Feb',
      'February 2027',
      'Mon, 1 Feb 2027',
      '00:30',
    ]);
  });

  it('should convert from other time zones', () => {
    expect(pipe.transform('2027-01-10T23:30:00+00:00')).toContain('11 Jan 2027');
  });
});

describe('cairoDay', () => {
  it('should give the Cairo day, not the UTC day', () => {
    expect(cairoDay('2027-01-10T21:59:00Z')).toBe('2027-01-10');
    expect(cairoDay('2027-01-10T22:00:00Z')).toBe('2027-01-11');
    expect(cairoDay('2027-07-10T21:00:00Z')).toBe('2027-07-11');
  });
});
