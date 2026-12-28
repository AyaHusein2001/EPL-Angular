import { HttpErrorResponse } from '@angular/common/http';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { Location } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of, Subject, throwError } from 'rxjs';
import { LiveSeats, SeatUpdate } from '@core/api/live-seats';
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
  const watch = vi.fn<LiveSeats['watch']>();
  const showMessage = vi.fn();
  let live: Subject<SeatUpdate>;
  let harness: RouterTestingHarness;
  let page: HTMLElement;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime('2027-05-10T16:59:59Z');
    matches.mockReset().mockReturnValue(of([MATCH, other(8, '2027-05-20T20:00:00+03:00')]));
    reservedSeats.mockReset().mockReturnValue(of(['A2']));
    reservations.mockReset().mockReturnValue(of([]));
    showMessage.mockReset();
    live = new Subject();
    watch.mockReset().mockReturnValue(live);
    TestBed.configureTestingModule({
      providers: [
        provideRouter(
          [
            { path: 'matches/:id/reserve', component: ReserveSeats },
            { path: '**', children: [] },
          ],
          withComponentInputBinding(),
        ),
        { provide: MatchApi, useValue: { list: matches, reservedSeats } },
        { provide: ReservationApi, useValue: { list: reservations } },
        { provide: LiveSeats, useValue: { watch } },
        { provide: MatSnackBar, useValue: { open: showMessage } },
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
  const buttons = () =>
    [...page.querySelectorAll('button')].map((each) => each.textContent!.trim());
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

  describe('coming back from payment', () => {
    it('should select the same seats again with the Back button', async () => {
      // The app does this at startup; without it the router ignores the browser's history.
      TestBed.inject(Router).setUpLocationChangeListener();
      await open();
      await click('B', 10);
      await click('B', 9);
      await (await button('Continue to payment')).click();
      await stable();
      TestBed.inject(Location).back();
      await vi.waitFor(() =>
        expect(TestBed.inject(Router).url).toBe('/matches/7/reserve?seats=B9,B10'),
      );
      await stable();
      page = harness.routeNativeElement!;
      expect(summary()).toEqual(['B9', 'B10']);
      expect(showMessage).not.toHaveBeenCalled();
    });

    it('should mark seats taken in the meantime, keep the others and say so', async () => {
      await open('/matches/7/reserve?seats=A1,A2,B9');
      expect(summary()).toEqual(['A1', 'B9']);
      expect(page.querySelector('[aria-label="Row A, seat 2, reserved"]')).toBeTruthy();
      expect(showMessage).toHaveBeenCalledOnce();
      expect(showMessage.mock.calls[0][0]).toContain('A2');
    });

    it("should not say that the fan's own seats were taken, after paying", async () => {
      reservations.mockReturnValue(of([reservation(7, ['A2'])]));
      await open('/matches/7/reserve?seats=A2');
      expect(summary()).toEqual([]);
      expect(showMessage).not.toHaveBeenCalled();
    });

    it('should ignore anything in the URL that is not a seat of the lounge', async () => {
      await open('/matches/7/reserve?seats=Z1,A13,a1,,A1,A1');
      expect(summary()).toEqual(['A1']);
    });
  });

  describe('live updates', () => {
    const statusOf = (name: string) =>
      page
        .querySelector(`[role=gridcell][aria-label^="${name},"]`)!
        .getAttribute('aria-label')!
        .split(', ')[2];
    const note = () => page.querySelector('p[role=status]')!.textContent!.trim();
    async function receive(update: SeatUpdate): Promise<void> {
      live.next(update);
      await stable();
    }

    it('should show seats as they are reserved and cancelled', async () => {
      await open();
      expect(watch).toHaveBeenCalledExactlyOnceWith(7);
      await receive(['A2', 'B5']);
      expect(statusOf('Row B, seat 5')).toBe('reserved');
      await receive(['B5']);
      expect(statusOf('Row A, seat 2')).toBe('vacant');
      await click('A', 2);
      expect(summary()).toEqual(['A2']);
    });

    it("should keep the fan's selection and focus between updates", async () => {
      await open();
      await click('B', 1);
      await click('B', 2);
      const focused = page.querySelector<HTMLElement>('[aria-label^="Row B, seat 2,"]')!;
      document.body.append(page);
      focused.focus();
      await receive(['A2', 'C1']);
      expect(summary()).toEqual(['B1', 'B2']);
      expect(document.activeElement).toBe(focused);
      expect(showMessage).not.toHaveBeenCalled();
      page.remove();
    });

    it('should remove taken seats from the selection and say so once', async () => {
      await open();
      for (const number of [10, 9, 1]) await click('B', number);
      await receive(['B10', 'A2', 'B9']);
      expect(summary()).toEqual(['B1']);
      expect(statusOf('Row B, seat 9')).toBe('reserved');
      expect(showMessage).toHaveBeenCalledOnce();
      expect(showMessage.mock.calls[0][0]).toContain('B9, B10');
      await receive(['B10', 'A2', 'B9']);
      expect(showMessage).toHaveBeenCalledOnce();
      // A seat that becomes vacant again is not selected again.
      await receive([]);
      expect(summary()).toEqual(['B1']);
    });

    it('should disable Continue when the last selected seat is taken', async () => {
      await open();
      await click('B', 1);
      await receive(['B1']);
      expect(await (await button('Continue to payment')).isDisabled()).toBe(true);
    });

    it('should keep the map and the selection when an update fails, and say so', async () => {
      await open();
      await click('B', 1);
      expect(note()).toBe('');
      await receive(undefined);
      expect(note()).toContain('may be out of date');
      expect(statusOf('Row A, seat 2')).toBe('reserved');
      expect(summary()).toEqual(['B1']);
      await receive(['A2']);
      expect(note()).toBe('');
    });

    it('should stop on leaving the page, and follow the new match when it changes', async () => {
      await open();
      const first = live;
      live = new Subject();
      watch.mockReturnValue(live);
      await harness.navigateByUrl('/matches/8/reserve');
      await stable();
      expect(first.observed).toBe(false);
      expect(watch).toHaveBeenLastCalledWith(8);
      expect(live.observed).toBe(true);
      await harness.navigateByUrl('/matches');
      expect(live.observed).toBe(false);
    });

    it('should not follow seats that are not shown', async () => {
      vi.setSystemTime('2027-05-10T17:00:00Z');
      await open();
      expect(watch).not.toHaveBeenCalled();
    });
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
      expect(buttons()).toEqual(['Close']);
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
    expect(buttons()).toEqual(['Close']);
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
    expect(page.textContent).not.toContain('Loading seats');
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
