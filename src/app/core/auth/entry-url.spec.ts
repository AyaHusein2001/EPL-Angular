import { entryUrl } from './entry-url';

describe('entryUrl', () => {
  it('should use the landing page of the role without a return URL', () => {
    expect(entryUrl('administrator', null)).toBe('/admin');
    expect(entryUrl('manager', null)).toBe('/matches');
    expect(entryUrl('fan', null)).toBe('/matches');
  });

  it.each(['/reservations', '/matches/3?tab=seats#map', '/'])('should return to %s', (url) => {
    expect(entryUrl('fan', url)).toBe(url);
  });

  it.each([
    '',
    'reservations',
    'https://evil.test',
    'javascript:alert(1)',
    '//evil.test',
    '///evil.test',
    '/\\evil.test',
    '/\t/evil.test',
    '/..//evil.test',
    ' /reservations',
  ])('should not follow %j', (url) => {
    expect(entryUrl('fan', url)).toBe('/matches');
  });
});
