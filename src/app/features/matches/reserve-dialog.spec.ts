import { Location } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import {
  provideRouter,
  Router,
  withComponentInputBinding,
  withRouterConfig,
} from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { NEVER } from 'rxjs';
import { LiveSeats } from '@core/api/live-seats';
import { MatchApi } from '@core/api/match-api';
import { ReservationApi } from '@core/api/reservation-api';
import { MatchDetails } from '@shared/models/match.model';
import { signInAs } from '../../../testing/session';
import { MatchPage } from './match-page';
import { ReserveDialog } from './reserve-dialog';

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

describe('ReserveDialog', () => {
  let harness: RouterTestingHarness;
  let router: Router;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-05-01T12:00:00Z') });
    signInAs('fan');
    TestBed.configureTestingModule({
      providers: [
        provideRouter(
          [
            {
              path: 'matches/:id',
              component: MatchPage,
              children: [{ path: 'reserve', component: ReserveDialog }],
            },
            { path: '**', children: [] },
          ],
          withComponentInputBinding(),
          withRouterConfig({ paramsInheritanceStrategy: 'always' }),
        ),
        {
          provide: MatchApi,
          useValue: {
            get: () => Promise.resolve(MATCH),
            list: () => Promise.resolve([MATCH]),
            reservedSeats: () => Promise.resolve([]),
          },
        },
        { provide: ReservationApi, useValue: { list: () => Promise.resolve([]) } },
        { provide: LiveSeats, useValue: { watch: () => NEVER } },
      ],
    });
    router = TestBed.inject(Router);
    router.setUpLocationChangeListener();
  });
  afterEach(() => {
    vi.useRealTimers();
    localStorage.clear();
  });

  const dialog = () => document.querySelector('mat-dialog-container');
  async function open(url: string): Promise<void> {
    harness = await RouterTestingHarness.create(url);
    await harness.fixture.whenStable();
  }
  /** The dialog loads its seats after the page is stable. */
  const seatsShown = () =>
    vi.waitFor(() => expect(dialog()?.querySelector('[role=grid]')).toBeTruthy());
  function click(text: string): void {
    [...dialog()!.querySelectorAll('button')]
      .find((button) => button.textContent!.trim() === text)!
      .click();
  }

  it('should show the seats over the match, with those in the URL selected', async () => {
    await open('/matches/7/reserve?seats=B9');
    await seatsShown();
    expect(harness.routeNativeElement!.querySelector('h1')!.textContent).toBe('Al Ahly vs Zamalek');
    await vi.waitFor(() =>
      expect(dialog()!.querySelector('[aria-label="Row B, seat 9, selected"]')).toBeTruthy(),
    );
    await vi.waitFor(() => expect(document.activeElement?.textContent).toBe('Reserve seats'));
  });

  it('should return to the match when it is closed', async () => {
    await open('/matches/7/reserve?seats=B9');
    await seatsShown();
    click('Cancel');
    await vi.waitFor(() => expect(router.url).toBe('/matches/7'));
    expect(dialog()).toBeNull();
  });

  it('should close with the Back button, without going anywhere else', async () => {
    await open('/other');
    await harness.navigateByUrl('/matches/7');
    await harness.navigateByUrl('/matches/7/reserve');
    expect(dialog()).toBeTruthy();
    TestBed.inject(Location).back();
    await vi.waitFor(() => expect(router.url).toBe('/matches/7'));
    await vi.waitFor(() => expect(dialog()).toBeNull());
    TestBed.inject(Location).back();
    await vi.waitFor(() => expect(router.url).toBe('/other'));
  });

  it('should close when the fan continues to payment', async () => {
    await open('/matches/7/reserve?seats=B9');
    await seatsShown();
    click('Continue to payment');
    await vi.waitFor(() => expect(router.url).toBe('/matches/7/payment?seats=B9'));
    await vi.waitFor(() => expect(dialog()).toBeNull());
    expect(router.url).toBe('/matches/7/payment?seats=B9');
  });
});
