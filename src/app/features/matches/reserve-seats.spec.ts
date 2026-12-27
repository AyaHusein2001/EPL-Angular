import { HttpErrorResponse } from '@angular/common/http';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { TestBed } from '@angular/core/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of, Subject, throwError } from 'rxjs';
import { MatchApi } from '@core/api/match-api';
import { ReservationApi } from '@core/api/reservation-api';
import { MatchDetails } from '@shared/models/match.model';
import { Reservation } from '@shared/models/reservation.model';
import { ReserveSeats } from './reserve-seats';

const MATCH: MatchDetails = {
  id: 7,
  kickoff: '2027-05-10T20:00:00+03:00',
  homeTeamId: 1,
  awayTeamId: 2,
  stadiumId: 1,
  mainReferee: 'Karim Mansour',
  linesmen: ['Tarek Adel', 'Hany Fouad'],
  homeTeam: { id: 1, name: 'Al Ahly' },
  awayTeam: { id: 2, name: 'Zamalek' },
  stadium: { id: 1, name: 'Suez Stadium', city: 'Suez', rows: 3, seatsPerRow: 12 },
};
const other = (id: number, kickoff: string): MatchDetails => ({
  ...MATCH,
  id,
  kickoff,
  homeTeam: { id: 3, name: 'Smouha' },
});
const reservation = (matchId: number, seats = ['B7', 'B8']): Reservation => ({
  id: matchId * 10,
  ticketNumber: `EPL-TICKET-${matchId}`,
  userId: 1,
  matchId,
  seats,
  createdAt: '2027-05-01T10:00:00Z',
});

describe('ReserveSeats', () => {
  const matches = vi.fn<MatchApi['list']>();
  const reservedSeats = vi.fn<MatchApi['reservedSeats']>();
  const reservations = vi.fn<ReservationApi['list']>();
  let harness: RouterTestingHarness;
  let page: HTMLElement;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime('2027-05-10T16:59:59Z');
    matches.mockReset().mockReturnValue(of([MATCH, other(8, '2027-05-20T20:00:00+03:00')]));
    reservedSeats.mockReset().mockReturnValue(of(['A2']));
    reservations.mockReset().mockReturnValue(of([]));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'matches/:id/reserve', component: ReserveSeats },
          { path: '**', children: [] },
        ]),
        { provide: MatchApi, useValue: { list: matches, reservedSeats } },
        { provide: ReservationApi, useValue: { list: reservations } },
      ],
    });
  });
  afterEach(() => vi.useRealTimers());

  const stable = () => harness.fixture.whenStable();
  async function open(url = '/matches/7/reserve'): Promise<void> {
    harness = await RouterTestingHarness.create(url);
    page = harness.routeNativeElement!;
    await stable();
  }
  async function click(row: string, number: number): Promise<void> {
    page
      .querySelector<HTMLElement>(`[role=gridcell][aria-label^="Row ${row}, seat ${number},"]`)!
      .click();
    await stable();
  }
  const button = (text: string) =>
    TestbedHarnessEnvironment.loader(harness.fixture).getHarness(MatButtonHarness.with({ text }));
  const count = () => page.querySelector('[aria-live]')!.textContent!.trim();
  const summary = () =>
    [...page.querySelectorAll('[aria-label="Selected seats"] li')].map((item) =>
      item.textContent!.trim(),
    );
  const map = () => page.querySelector('[role=grid]');

  it('should name the match, its time and its stadium', async () => {
    await open();
    expect(page.textContent).toContain('Al Ahly vs Zamalek');
    expect(page.textContent).toMatch(/10 May 2027.*20:00/);
    expect(page.textContent).toContain('Suez Stadium, Suez');
    expect(reservedSeats).toHaveBeenCalledExactlyOnceWith(7);
  });

  it('should list and count the seats as they are selected and deselected', async () => {
    await open();
    expect(count()).toBe('No seats selected yet.');
    expect(summary()).toEqual([]);
    await click('B', 10);
    expect(count()).toBe('1 seat selected');
    await click('B', 9);
    await click('A', 1);
    expect(count()).toBe('3 seats selected');
    expect(summary()).toEqual(['A1', 'B9', 'B10']);
    await click('B', 9);
    expect(count()).toBe('2 seats selected');
    expect(summary()).toEqual(['A1', 'B10']);
  });

  it('should allow every vacant seat, but not a reserved one', async () => {
    await open();
    for (const row of ['A', 'B', 'C']) {
      for (let number = 1; number <= 12; number++) await click(row, number);
    }
    expect(count()).toBe('35 seats selected');
    expect(summary()).not.toContain('A2');
  });

  it('should continue to payment only with seats selected', async () => {
    await open();
    const next = await button('Continue to payment');
    expect(await next.isDisabled()).toBe(true);
    await click('B', 10);
    await click('B', 9);
    expect(await next.isDisabled()).toBe(false);
    await click('B', 10);
    await click('B', 9);
    expect(await next.isDisabled()).toBe(true);
    await click('B', 10);
    await click('B', 9);
    await next.click();
    await stable();
    expect(TestBed.inject(Router).url).toBe('/matches/7/payment?seats=B9,B10');
  });

  it('should start without seats when the match changes', async () => {
    await open();
    await click('B', 1);
    await harness.navigateByUrl('/matches/8/reserve');
    await stable();
    expect(page.textContent).toContain('Smouha vs Zamalek');
    expect(count()).toBe('No seats selected yet.');
  });

  describe('clashing matches', () => {
    it('should show each reservation in the way, and no seats', async () => {
      matches.mockReturnValue(
        of([
          MATCH,
          other(8, '2027-05-10T18:30:00+03:00'),
          other(9, '2027-05-10T18:59:00Z'),
          other(10, '2027-05-11T20:00:00+03:00'),
        ]),
      );
      reservations.mockReturnValue(of([reservation(8), reservation(9, ['C1']), reservation(10)]));
      await open();
      const items = [...page.querySelectorAll('section li')].map((item) => item.textContent);
      expect(items).toHaveLength(2);
      expect(items[0]).toContain('Smouha vs Zamalek');
      expect(items[0]).toMatch(/10 May 2027.*18:30/);
      expect(items[0]).toMatch(/Ticket EPL-TICKET-8, seats\s+B7, B8/);
      expect(items[1]).toContain('EPL-TICKET-9');
      expect(map()).toBeNull();
      expect(page.querySelector('button')).toBeNull();
      expect(page.querySelector('a[href="/reservations"]')).toBeTruthy();
    });

    it('should allow more seats for the same match, and matches 2 hours apart', async () => {
      matches.mockReturnValue(of([MATCH, other(8, '2027-05-10T18:00:00+03:00')]));
      reservations.mockReturnValue(of([reservation(7), reservation(8)]));
      await open();
      expect(map()).toBeTruthy();
    });
  });

  it('should not offer seats once the match has started', async () => {
    vi.setSystemTime('2027-05-10T17:00:00Z');
    await open();
    expect(page.textContent).toContain('This match has started');
    expect(map()).toBeNull();
    expect(page.querySelector('button')).toBeNull();
  });

  it('should show a not-found message for an unknown match', async () => {
    await open('/matches/99/reserve');
    expect(page.textContent).toContain('There is no match at this address');
    expect(page.querySelector('[role=alert]')).toBeNull();
  });

  it('should show the not-found message for a wrong id without asking the API', async () => {
    await open('/matches/abc/reserve');
    expect(page.textContent).toContain('There is no match at this address');
    expect(reservedSeats).not.toHaveBeenCalled();
  });

  it('should show the not-found message when the API does not know the match', async () => {
    reservedSeats.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404 })));
    await open('/matches/99/reserve');
    expect(page.textContent).toContain('There is no match at this address');
    expect(page.querySelector('[role=alert]')).toBeNull();
  });

  it('should say it is loading until everything arrives', async () => {
    const response = new Subject<string[]>();
    reservedSeats.mockReturnValue(response);
    harness = await RouterTestingHarness.create('/matches/7/reserve');
    page = harness.routeNativeElement!;
    expect(page.querySelector('[role=status]')?.textContent).toContain('Loading seats');
    response.next([]);
    response.complete();
    await stable();
    expect(page.querySelector('[role=status]')).toBeNull();
    expect(map()).toBeTruthy();
  });

  it('should show a failure and load again on request', async () => {
    reservations.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 500 })));
    await open();
    expect(page.querySelector('[role=alert]')?.textContent).toContain('could not be loaded');
    expect(map()).toBeNull();
    reservations.mockReturnValue(of([]));
    await (await button('Try again')).click();
    await stable();
    expect(page.querySelector('[role=alert]')).toBeNull();
    expect(map()).toBeTruthy();
  });
});
