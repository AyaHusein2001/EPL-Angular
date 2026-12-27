import { cairoToIso } from './cairo-time';

describe('cairoToIso', () => {
  it.each([
    ['2027-01-10T20:00', '2027-01-10T20:00:00+02:00'],
    ['2027-07-10T20:00', '2027-07-10T20:00:00+03:00'],
    // Summer time runs from Friday 30 April to the end of Thursday 28 October.
    ['2027-04-29T23:30', '2027-04-29T23:30:00+02:00'],
    ['2027-04-30T01:30', '2027-04-30T01:30:00+03:00'],
    ['2027-10-28T22:30', '2027-10-28T22:30:00+03:00'],
    ['2027-10-29T00:30', '2027-10-29T00:30:00+02:00'],
  ])('should give %s its Cairo offset', (local, iso) => {
    expect(cairoToIso(local)).toBe(iso);
  });

  it.each(['', '2027-01-10', '12027-01-10T20:00', 'soon'])('should refuse "%s"', (local) => {
    expect(cairoToIso(local)).toBe('');
  });
});
