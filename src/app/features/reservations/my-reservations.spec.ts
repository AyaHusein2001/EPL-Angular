import { HttpErrorResponse } from '@angular/common/http';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { HarnessLoader } from '@angular/cdk/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { MatDialogHarness } from '@angular/material/dialog/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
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
  const cancel = vi.fn<ReservationApi['cancel']>();
  const showMessage = vi.fn();
  let fixture: ComponentFixture<MyReservations>;
  let page: HTMLElement;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime('2027-05-10T17:00:00Z');
    matches.mockReset().mockReturnValue(of(MATCHES));
    reservations.mockReset().mockReturnValue(of([]));
    cancel.mockReset().mockReturnValue(of(undefined));
    showMessage.mockReset();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: MatchApi, useValue: { list: matches } },
        { provide: ReservationApi, useValue: { list: reservations, cancel } },
        { provide: MatSnackBar, useValue: { open: showMessage } },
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
    expect(page.textContent).toContain('could not be loaded');
    expect(page.textContent).not.toContain('no reservations');
    reservations.mockReturnValue(of([reservation(1, 5)]));
    const loader = TestbedHarnessEnvironment.loader(fixture);
    await (await loader.getHarness(MatButtonHarness.with({ text: 'Try again' }))).click();
    expect(page.textContent).not.toContain('could not be loaded');
    expect(sections()).toEqual([['Upcoming', 'EPL-1']]);
  });

  describe('cancelling', () => {
    let root: HarnessLoader;
    const cancelButtons = () =>
      root.getAllHarnesses(MatButtonHarness.with({ ancestor: 'li', text: /^Cancel/ }));
    const dialog = () => root.getHarness(MatDialogHarness);
    const dialogs = () => root.getAllHarnesses(MatDialogHarness);
    const alert = () => page.querySelector('[role=alert]')!.textContent!.trim();
    async function answer(label: string): Promise<void> {
      await (await (await dialog()).getHarness(MatButtonHarness.with({ text: label }))).click();
      // The dialog reports the answer only after its closing animation.
      await vi.waitFor(async () => expect(await dialogs()).toEqual([]));
      await fixture.whenStable();
    }
    async function openWith(...list: Reservation[]): Promise<void> {
      reservations.mockReturnValue(of(list));
      await open();
      document.body.append(page);
      root = TestbedHarnessEnvironment.documentRootLoader(fixture);
    }
    afterEach(() => page.remove());

    it('should offer it until 72 hours before kick-off, and then say why not', async () => {
      const start = Date.now();
      const hours = 60 * 60 * 1000;
      matches.mockReturnValue(
        of([
          match(1, new Date(start + 72 * hours).toISOString()),
          match(2, new Date(start + 72 * hours - 1).toISOString()),
          match(3, new Date(start - 1).toISOString()),
          match(4, new Date(start - 3 * hours).toISOString()),
        ]),
      );
      await openWith(...[1, 2, 3, 4].map((id) => reservation(id, id)));
      const cards = [...page.querySelectorAll('li')].map((card) => [
        text(card.querySelector('dd')!),
        !!card.querySelector('button'),
        card.textContent!.includes('Too late to cancel: it is less than 72 hours'),
      ]);
      expect(cards).toEqual([
        ['EPL-3', false, true],
        ['EPL-2', false, true],
        ['EPL-1', true, false],
        ['EPL-4', false, false], // Past: nothing to explain
      ]);
    });

    it('should ask first, naming the match and the seats', async () => {
      await openWith(reservation(1, 4, ['B9', 'B10']));
      await (await cancelButtons())[0].click();
      const message = await (await dialog()).getText();
      expect(message).toContain('Al Ahly vs Rival 4');
      expect(message).toContain('seats B9, B10');
      expect(cancel).not.toHaveBeenCalled();
      await answer('Keep reservation');
      expect(cancel).not.toHaveBeenCalled();
      expect(sections()).toEqual([['Upcoming', 'EPL-1']]);
    });

    it('should cancel the chosen reservation, refresh the list and say so', async () => {
      await openWith(reservation(1, 4), reservation(2, 4, ['A2']));
      await (await cancelButtons())[1].click();
      reservations.mockReturnValue(of([reservation(1, 4)]));
      await answer('Cancel reservation');
      expect(cancel).toHaveBeenCalledExactlyOnceWith(2);
      expect(sections()).toEqual([['Upcoming', 'EPL-1']]);
      expect(showMessage.mock.calls[0][0]).toBe('Reservation EPL-2 was cancelled.');
      expect(document.activeElement).toBe(page.querySelector('h1'));
    });

    it('should not start twice', async () => {
      const response = new Subject<void>();
      cancel.mockReturnValue(response);
      await openWith(reservation(1, 4), reservation(2, 4));
      await (await cancelButtons())[0].click();
      await answer('Cancel reservation');
      const [first, second] = await cancelButtons();
      expect(await first.getText()).toBe('Cancelling…');
      expect(await second.isDisabled()).toBe(true);
      page.querySelectorAll<HTMLElement>('li button').forEach((button) => button.click());
      expect(await dialogs()).toEqual([]);
      expect(cancel).toHaveBeenCalledOnce();
    });

    it.each([
      [409, { message: 'Too close to kick-off.' }, 'Too close to kick-off.'],
      [404, { message: 'Not found.' }, 'no longer exists'],
    ])('should show a %i from the server and refresh the list', async (status, error, expected) => {
      cancel.mockReturnValue(throwError(() => new HttpErrorResponse({ status, error })));
      await openWith(reservation(1, 4));
      await (await cancelButtons())[0].click();
      reservations.mockReturnValue(of([reservation(3, 4)]));
      await answer('Cancel reservation');
      expect(alert()).toContain(expected);
      expect(sections()).toEqual([['Upcoming', 'EPL-3']]);
      expect(showMessage).not.toHaveBeenCalled();
      // The next try starts clean.
      await (await cancelButtons())[0].click();
      expect(alert()).toBe('');
    });

    it('should keep the list and allow another try after a connection error', async () => {
      cancel.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
      await openWith(reservation(1, 4));
      await (await cancelButtons())[0].click();
      await answer('Cancel reservation');
      expect(reservations).toHaveBeenCalledOnce();
      expect(await (await cancelButtons())[0].isDisabled()).toBe(false);
    });
  });
});
