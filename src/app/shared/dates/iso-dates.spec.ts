import { IsoDateAdapter } from './iso-dates';

describe('IsoDateAdapter', () => {
  const adapter = new IsoDateAdapter();

  it.each([
    ['05/03/2027', '2027-03-05'],
    ['5.3.2027', '2027-03-05'],
    ['2027-03-05', '2027-03-05'],
    ['', null],
    ['31/02/2027', 'invalid'],
    ['05/03/27', 'invalid'],
    ['tomorrow', 'invalid'],
  ])('should read "%s" as %s', (text, date) => {
    expect(adapter.parse(text)).toBe(date);
  });

  it('should write the day before the month', () => {
    const format = { day: '2-digit', month: '2-digit', year: 'numeric' } as const;
    expect(adapter.format('2027-03-05', format)).toBe('05/03/2027');
  });

  it('should move over the ends of months and years', () => {
    expect(adapter.addCalendarDays('2027-12-31', 1)).toBe('2028-01-01');
    expect(adapter.addCalendarDays('2027-03-01', -1)).toBe('2027-02-28');
    expect(adapter.addCalendarMonths('2027-01-31', 1)).toBe('2027-02-28');
    expect(adapter.addCalendarMonths('2027-01-15', -1)).toBe('2026-12-15');
    expect(adapter.addCalendarYears('2028-02-29', 1)).toBe('2029-02-28');
  });

  it('should know the calendar', () => {
    expect(adapter.getNumDaysInMonth('2028-02-01')).toBe(29);
    expect(adapter.getDayOfWeekNames('short')[adapter.getDayOfWeek('2027-03-05')]).toBe('Fri');
    expect(adapter.getMonthNames('long')[adapter.getMonth('2027-03-05')]).toBe('March');
  });

  it('should take today from Cairo', () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-03-01T22:30:00Z') });
    expect(adapter.today()).toBe('2027-03-02');
    vi.useRealTimers();
  });

  it('should read an empty form field as no date', () => {
    expect(adapter.deserialize('')).toBeNull();
    expect(adapter.deserialize('2027-03-05')).toBe('2027-03-05');
  });
});
