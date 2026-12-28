import { HttpErrorResponse } from '@angular/common/http';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { TestBed } from '@angular/core/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { MatFormFieldHarness } from '@angular/material/form-field/testing';
import { MatInputHarness } from '@angular/material/input/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of, Subject, throwError } from 'rxjs';
import { MatchApi } from '@core/api/match-api';
import { ReservationApi } from '@core/api/reservation-api';
import { MatchDetails } from '@shared/models/match.model';
import { Reservation } from '@shared/models/reservation.model';
import { Payment } from './payment';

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
const CARD = '4242 4242 4242 4242';
const URL = '/matches/7/payment?seats=B10,B9';

describe('Payment', () => {
  const get = vi.fn<MatchApi['get']>();
  const create = vi.fn<ReservationApi['create']>();
  const showMessage = vi.fn();
  let harness: RouterTestingHarness;
  let page: HTMLElement;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime('2027-05-10T16:59:59Z');
    get.mockReset().mockReturnValue(of(MATCH));
    create.mockReset().mockReturnValue(of(RESERVATION));
    showMessage.mockReset();
    TestBed.configureTestingModule({
      providers: [
        provideRouter(
          [
            { path: 'matches/:id/payment', component: Payment },
            { path: '**', children: [] },
          ],
          withComponentInputBinding(),
        ),
        { provide: MatchApi, useValue: { get } },
        { provide: ReservationApi, useValue: { create } },
        { provide: MatSnackBar, useValue: { open: showMessage } },
      ],
    });
  });
  afterEach(() => vi.useRealTimers());

  const loader = () => TestbedHarnessEnvironment.loader(harness.fixture);
  const url = () => TestBed.inject(Router).url;
  const failWith = (status: number, error?: object) =>
    throwError(() => new HttpErrorResponse({ status, error }));
  async function open(at = URL): Promise<void> {
    harness = await RouterTestingHarness.create(at);
    page = harness.routeNativeElement!;
    await harness.fixture.whenStable();
  }
  async function pay(cardNumber = CARD, pin = '1234'): Promise<void> {
    const [cardInput, pinInput] = await loader().getAllHarnesses(MatInputHarness);
    await cardInput.setValue(cardNumber);
    await pinInput.setValue(pin);
    await (await loader().getHarness(MatButtonHarness.with({ text: 'Pay and reserve' }))).click();
    await harness.fixture.whenStable();
  }
  const errors = async () => {
    const fields = await loader().getAllHarnesses(MatFormFieldHarness);
    return (await Promise.all(fields.map((field) => field.getTextErrors()))).flat();
  };
  const seats = () =>
    [...page.querySelectorAll('[aria-label="Seats to reserve"] li')].map((item) =>
      item.textContent!.trim(),
    );

  it('should show the match and the seats, and say that the payment is simulated', async () => {
    await open();
    expect(page.textContent).toContain('Al Ahly vs Zamalek');
    expect(page.textContent).toMatch(/10 May 2027.*20:00/);
    expect(seats()).toEqual(['B9', 'B10']);
    expect(page.textContent).toContain('This payment is simulated');
    expect(page.textContent).toContain('use a test number');
  });

  it('should reserve the seats and open the confirmation', async () => {
    await open();
    await pay();
    expect(create).toHaveBeenCalledExactlyOnceWith({ matchId: 7, seats: ['B9', 'B10'] });
    expect(url()).toBe('/reservations/12');
  });

  it('should require both fields', async () => {
    await open();
    await pay('', '');
    expect(await errors()).toEqual([
      'Enter a card number of 16 digits.',
      'Enter a PIN of 4 digits.',
    ]);
    expect(create).not.toHaveBeenCalled();
  });

  it.each([
    ['4242 4242 4242 424', '1234'],
    ['4242 4242 4242 42424', '1234'],
    ['4242 4242 4242 424x', '1234'],
    [CARD, '123'],
    [CARD, '12345'],
    [CARD, '12a4'],
  ])('should refuse the card number "%s" with the PIN "%s"', async (cardNumber, pin) => {
    await open();
    await pay(cardNumber, pin);
    expect(await errors()).toHaveLength(1);
    expect(create).not.toHaveBeenCalled();
  });

  it.each(['4242424242424242', '4242-4242-4242-4242', ` ${CARD} `])(
    'should accept the card number "%s"',
    async (cardNumber) => {
      await open();
      await pay(cardNumber);
      expect(create).toHaveBeenCalledOnce();
    },
  );

  it('should never send, store, log or show in the URL any card details', async () => {
    const log = ['log', 'info', 'warn', 'error', 'debug'] as const;
    const logs = log.map((name) => vi.spyOn(console, name));
    const store = vi.spyOn(Storage.prototype, 'setItem');
    await open();
    await pay(CARD, '9753');
    expect(Object.keys(create.mock.calls[0][0]).sort()).toEqual(['matchId', 'seats']);
    expect(store).not.toHaveBeenCalled();
    for (const spy of logs) expect(JSON.stringify(spy.mock.calls)).not.toMatch(/4242|9753/);
    expect(url()).not.toMatch(/4242|9753/);
    vi.restoreAllMocks();
  });

  it('should not look like a password form to the browser', async () => {
    await open();
    for (const input of page.querySelectorAll('input')) {
      expect(input.type).not.toBe('password');
      expect(input.autocomplete).toBe('off');
      expect(input.outerHTML).not.toMatch(/passw/i);
    }
  });

  it('should reserve once, however often the form is submitted', async () => {
    const response = new Subject<Reservation>();
    create.mockReturnValue(response);
    await open();
    await pay();
    const form = page.querySelector('form')!;
    const button = page.querySelector<HTMLButtonElement>('button[type=submit]')!;
    button.click();
    form.dispatchEvent(new Event('submit'));
    expect(button.textContent).toContain('Reserving');
    response.next(RESERVATION);
    response.complete();
    // Before the confirmation has opened.
    form.dispatchEvent(new Event('submit'));
    await harness.fixture.whenStable();
    expect(create).toHaveBeenCalledOnce();
  });

  it('should go back to the seat map with the seats after a conflict', async () => {
    create.mockReturnValue(failWith(409, { message: 'Already reserved: B9.', takenSeats: ['B9'] }));
    await open();
    await pay();
    expect(url()).toBe('/matches/7/reserve?seats=B9,B10');
    expect(showMessage.mock.calls[0][0]).toBe('Already reserved: B9.');
  });

  it('should show why the API refused the seats, and allow another try', async () => {
    create.mockReturnValue(failWith(400, { message: 'Each seat can be listed only once.' }));
    await open();
    await pay();
    expect(page.querySelector('[role=alert]')?.textContent).toContain('only once');
    create.mockReturnValue(of(RESERVATION));
    await pay();
    expect(url()).toBe('/reservations/12');
  });

  it('should allow another try after a server error, which the interceptor explains', async () => {
    create.mockReturnValue(failWith(500));
    await open();
    await pay();
    expect(url()).toBe(URL);
    create.mockReturnValue(of(RESERVATION));
    await pay();
    expect(url()).toBe('/reservations/12');
  });

  it('should drop seats that are not in the lounge, and repeated ones', async () => {
    await open('/matches/7/payment?seats=B9,Z1,A11,b2,B9,,<b>');
    expect(seats()).toEqual(['B9']);
  });

  it.each(['/matches/7/payment', '/matches/7/payment?seats=Z99'])(
    'should ask for seats at %s',
    async (at) => {
      await open(at);
      expect(page.textContent).toContain('You have not chosen any seats yet');
      expect(page.querySelector('form')).toBeNull();
      expect(page.querySelector('a[href="/matches/7/reserve"]')).toBeTruthy();
    },
  );

  it('should not take payment once the match has started', async () => {
    vi.setSystemTime('2027-05-10T17:00:00Z');
    await open();
    expect(page.textContent).toContain('This match has started');
    expect(page.querySelector('form')).toBeNull();
  });

  it('should show a not-found message for an unknown match', async () => {
    get.mockReturnValue(failWith(404));
    await open();
    expect(page.textContent).toContain('There is no match at this address');
  });

  it('should show a failure and load again on request', async () => {
    get.mockReturnValue(failWith(500));
    await open();
    expect(page.querySelector('[role=alert]')?.textContent).toContain('could not be loaded');
    get.mockReturnValue(of(MATCH));
    await (await loader().getHarness(MatButtonHarness.with({ text: 'Try again' }))).click();
    expect(page.querySelector('form')).toBeTruthy();
  });
});
