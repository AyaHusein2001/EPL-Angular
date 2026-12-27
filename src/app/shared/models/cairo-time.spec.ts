import { cairoToIso, isoToCairo } from './cairo-time';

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

describe('isoToCairo', () => {
  it.each([
    ['2027-01-10T18:05:00Z', '2027-01-10T20:05'],
    ['2027-07-10T21:00:00Z', '2027-07-11T00:00'],
    ['2027-07-10T20:00:00+03:00', '2027-07-10T20:00'],
  ])('should turn %s into Cairo time', (iso, local) => {
    expect(isoToCairo(iso)).toBe(local);
  });
});
