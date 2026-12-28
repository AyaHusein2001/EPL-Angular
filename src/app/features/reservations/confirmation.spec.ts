import { HttpErrorResponse } from '@angular/common/http';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { TestBed } from '@angular/core/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of, Subject, throwError } from 'rxjs';
import { MatchApi } from '@core/api/match-api';
import { ReservationApi } from '@core/api/reservation-api';
import { MatchDetails } from '@shared/models/match.model';
import { Reservation } from '@shared/models/reservation.model';
import { Confirmation } from './confirmation';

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
  stadium: { id: 1, name: 'Suez Stadium', city: 'Suez', rows: 5, seatsPerRow: 10 },
};
const RESERVATION: Reservation = {
  id: 12,
  ticketNumber: 'EPL-0123456789',
  userId: 3,
  matchId: 7,
  seats: ['B9', 'B10'],
  createdAt: '2027-05-01T10:00:00Z',
};

describe('Confirmation', () => {
  const getMatch = vi.fn<MatchApi['get']>();
  const getReservation = vi.fn<ReservationApi['get']>();
  let harness: RouterTestingHarness;
  let page: HTMLElement;

  beforeEach(() => {
    getMatch.mockReset().mockReturnValue(of(MATCH));
    getReservation.mockReset().mockReturnValue(of(RESERVATION));
    TestBed.configureTestingModule({
      providers: [
        provideRouter(
          [{ path: 'reservations/:id', component: Confirmation }],
          withComponentInputBinding(),
        ),
        { provide: MatchApi, useValue: { get: getMatch } },
        { provide: ReservationApi, useValue: { get: getReservation } },
      ],
    });
  });

  async function open(url = '/reservations/12'): Promise<void> {
    harness = await RouterTestingHarness.create(url);
    page = harness.routeNativeElement!;
  }
  const stable = () => harness.fixture.whenStable();
  const heading = () => page.querySelector('h1')!.textContent;
  const failWith = (status: number) => throwError(() => new HttpErrorResponse({ status }));

  it('should show the ticket number, the match and the seats', async () => {
    await open();
    await stable();
    expect(getReservation).toHaveBeenCalledExactlyOnceWith(12);
    expect(getMatch).toHaveBeenCalledExactlyOnceWith(7);
    expect(heading()).toBe('Reservation confirmed');
    const details = [...page.querySelectorAll('dl > div')].map((item) =>
      [...item.children].map((part) => part.textContent!.trim()),
    );
    expect(details).toEqual([
      ['Match', 'Al Ahly vs Zamalek'],
      ['Date and time (Cairo)', expect.stringMatching(/10 May 2027.*20:00/)],
      ['Stadium', 'Suez Stadium, Suez'],
      ['Ticket number', 'EPL-0123456789'],
      ['Seats', 'B9, B10'],
    ]);
  });

  it('should not confirm anything before the reservation arrives', async () => {
    const response = new Subject<Reservation>();
    getReservation.mockReturnValue(response);
    await open();
    expect(page.querySelector('[role=status]')?.textContent).toContain('Loading reservation');
    expect(heading()).toBe('Your reservation');
    response.next(RESERVATION);
    response.complete();
    await stable();
    expect(heading()).toBe('Reservation confirmed');
  });

  it("should show a not-found message for a reservation that is not the fan's", async () => {
    getReservation.mockReturnValue(failWith(404));
    await open();
    await stable();
    expect(heading()).toBe('Reservation not found');
    expect(page.querySelector('dl')).toBeNull();
  });

  it('should show the not-found message for a wrong id without asking the API', async () => {
    await open('/reservations/abc');
    await stable();
    expect(heading()).toBe('Reservation not found');
    expect(getReservation).not.toHaveBeenCalled();
  });

  it('should show a failure and load again on request', async () => {
    getMatch.mockReturnValue(failWith(500));
    await open();
    await stable();
    expect(page.querySelector('[role=alert]')?.textContent).toContain('could not be loaded');
    getMatch.mockReturnValue(of(MATCH));
    const loader = TestbedHarnessEnvironment.loader(harness.fixture);
    await (await loader.getHarness(MatButtonHarness.with({ text: 'Try again' }))).click();
    await stable();
    expect(heading()).toBe('Reservation confirmed');
  });
});
