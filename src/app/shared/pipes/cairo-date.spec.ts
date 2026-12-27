import { CairoDate } from './cairo-date';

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

  it('should convert from other time zones', () => {
    expect(pipe.transform('2027-01-10T23:30:00+00:00')).toContain('11 Jan 2027');
  });
});
