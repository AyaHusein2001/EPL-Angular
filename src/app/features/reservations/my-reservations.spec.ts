import { HttpErrorResponse } from '@angular/common/http';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { provideRouter } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { MatchApi } from '@core/api/match-api';
import { ReservationApi } from '@core/api/reservation-api';
import { MatchDetails } from '@shared/models/match.model';
import { Reservation } from '@shared/models/reservation.model';
import { MyReservations } from './my-reservations';

const match = (id: number, kickoff: string): MatchDetails => ({
  id,
  kickoff,
  homeTeamId: 1,
  awayTeamId: 2,
  stadiumId: 1,
  mainReferee: 'Karim Mansour',
  linesmen: ['Tarek Adel', 'Hany Fouad'],
  homeTeam: { id: 1, name: 'Al Ahly' },
  awayTeam: { id: 2, name: `Rival ${id}` },
  stadium: { id: 1, name: 'Suez Stadium', city: 'Suez', rows: 5, seatsPerRow: 10 },
});
const reservation = (id: number, matchId: number, seats = ['A1']): Reservation => ({
  id,
  ticketNumber: `EPL-${id}`,
  userId: 3,
  matchId,
  seats,
  createdAt: '2027-05-01T10:00:00Z',
});
/** Now is 10 May, 20:00 in Cairo. */
const MATCHES = [
  match(1, '2027-04-01T20:00:00+02:00'),
  match(2, '2027-05-10T18:00:00+03:00'), // Ended this minute
  match(3, '2027-05-10T19:00:00+03:00'), // Being played
  match(4, '2027-06-20T20:00:00+03:00'),
  match(5, '2027-05-12T20:00:00+03:00'),
  match(6, '2027-05-13T20:00:00+03:00'), // Not reserved
];

describe('MyReservations', () => {
  const matches = vi.fn<MatchApi['list']>();
  const reservations = vi.fn<ReservationApi['list']>();
  let fixture: ComponentFixture<MyReservations>;
  let page: HTMLElement;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime('2027-05-10T17:00:00Z');
    matches.mockReset().mockReturnValue(of(MATCHES));
    reservations.mockReset().mockReturnValue(of([]));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: MatchApi, useValue: { list: matches } },
        { provide: ReservationApi, useValue: { list: reservations } },
      ],
    });
  });
  afterEach(() => vi.useRealTimers());

  async function open(): Promise<void> {
    fixture = TestBed.createComponent(MyReservations);
    page = fixture.nativeElement;
    await fixture.whenStable();
  }
  const text = (element: Element) => element.textContent!.replace(/\s+/g, ' ').trim();
  /** The ticket numbers under each heading. */
  const sections = () =>
    [...page.querySelectorAll('section')].map((section) => [
      text(section.querySelector('h2')!),
      ...[...section.querySelectorAll('dl > div:first-child dd')].map(text),
    ]);

  it('should show the ticket number, teams, stadium, date and time, and seats', async () => {
    reservations.mockReturnValue(of([reservation(9, 4, ['B9', 'B10'])]));
    await open();
    const card = page.querySelector('li')!;
    expect(text(card.querySelector('h3')!)).toBe('Al Ahly vs Rival 4');
    expect(card.querySelector('a')!.getAttribute('href')).toBe('/matches/4');
    expect(text(card.querySelector('time')!)).toMatch(/20 Jun 2027.*20:00/);
    expect(text(card)).toContain('Suez Stadium, Suez');
    expect([...card.querySelectorAll('dl > div > *')].map(text)).toEqual([
      'Ticket number',
      'EPL-9',
      'Seats',
      'B9, B10',
    ]);
  });

  it('should separate upcoming and past, nearest first, with a running match as upcoming', async () => {
    reservations.mockReturnValue(of([1, 2, 3, 4, 5].map((id) => reservation(id * 10, id))));
    await open();
    expect(sections()).toEqual([
      ['Upcoming', 'EPL-30', 'EPL-50', 'EPL-40'],
      ['Past', 'EPL-20', 'EPL-10'],
    ]);
    expect(text(page.querySelector('li')!)).toContain('in progress');
  });

  it('should show every ticket for the same match', async () => {
    reservations.mockReturnValue(of([reservation(1, 5), reservation(2, 5, ['A2'])]));
    await open();
    expect(sections()).toEqual([['Upcoming', 'EPL-1', 'EPL-2']]);
  });

  it('should link to the matches when there are no reservations', async () => {
    await open();
    expect(page.textContent).toContain('You have no reservations yet');
    expect(sections()).toEqual([]);
    expect([...page.querySelectorAll('a')].map((link) => link.getAttribute('href'))).toEqual([
      '/matches',
    ]);
  });

  it('should say it is loading, not that there are none', async () => {
    const response = new Subject<Reservation[]>();
    reservations.mockReturnValue(response);
    fixture = TestBed.createComponent(MyReservations);
    page = fixture.nativeElement;
    fixture.detectChanges();
    expect(page.querySelector('[role=status]')?.textContent).toContain('Loading reservations');
    expect(page.textContent).not.toContain('no reservations');
    response.next([]);
    response.complete();
    await fixture.whenStable();
    expect(page.querySelector('[role=status]')).toBeNull();
  });

  it('should show a failure and load again on request', async () => {
    reservations.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 500 })));
    await open();
    expect(page.querySelector('[role=alert]')?.textContent).toContain('could not be loaded');
    expect(page.textContent).not.toContain('no reservations');
    reservations.mockReturnValue(of([reservation(1, 5)]));
    const loader = TestbedHarnessEnvironment.loader(fixture);
    await (await loader.getHarness(MatButtonHarness.with({ text: 'Try again' }))).click();
    expect(page.querySelector('[role=alert]')).toBeNull();
    expect(sections()).toEqual([['Upcoming', 'EPL-1']]);
  });
});
