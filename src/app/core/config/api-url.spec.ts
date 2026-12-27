import { isApiRequest } from './api-url';

describe('isApiRequest', () => {
  it.each([
    ['http://localhost:3000/matches', 'http://localhost:3000', true],
    ['http://localhost:3000/matches?team=1', 'http://localhost:3000', true],
    ['http://localhost:30001/matches', 'http://localhost:3000', false],
    ['http://localhost:3000.evil.test/matches', 'http://localhost:3000', false],
    ['http://localhost:3000@evil.test/matches', 'http://localhost:3000', false],
    ['https://localhost:3000/matches', 'http://localhost:3000', false],
    ['/api/matches', '/api', true],
    ['/apiary/matches', '/api', false],
    ['/api/../other', '/api', false],
    ['//evil.test/api/matches', '/api', false],
  ])('should say whether %s belongs to %s: %s', (url, apiUrl, expected) => {
    expect(isApiRequest(url, apiUrl)).toBe(expected);
  });
});
