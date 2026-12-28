import { HttpErrorResponse } from '@angular/common/http';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { TestBed } from '@angular/core/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Observable, of, Subject, throwError } from 'rxjs';
import { MatchApi } from '@core/api/match-api';
import { MatchDetails } from '@shared/models/match.model';
import { Role } from '@shared/models/user.model';
import { signInAs } from '../../../testing/session';
import { MatchPage } from './match-page';

const MATCH: MatchDetails = {
  id: 7,
  kickoff: '2027-05-10T17:00:00Z',
  homeTeamId: 1,
  awayTeamId: 2,
  stadiumId: 1,
  mainReferee: 'Karim Mansour',
  linesmen: ['Tarek Adel', 'Hany Fouad'],
  homeTeam: { id: 1, name: 'Al Ahly' },
  awayTeam: { id: 2, name: 'Zamalek' },
  stadium: { id: 1, name: 'Suez Stadium', city: 'Suez', rows: 5, seatsPerRow: 10 },
};
const BEFORE = '2027-05-10T16:59:59Z';
const DURING = '2027-05-10T17:00:00Z';
const AFTER = '2027-05-10T19:00:00Z';

const EDIT = ['Edit match', '/matches/7/edit'];
const RESERVE = ['Reserve seats', '/matches/7/reserve'];
const LOG_IN = ['Log in to reserve', '/auth/login?returnUrl=%2Fmatches%2F7'];

describe('MatchPage', () => {
  let page: HTMLElement;
  let harness: RouterTestingHarness;
  const get = vi.fn<MatchApi['get']>();
  const reservedSeats = vi.fn<MatchApi['reservedSeats']>();

  async function open(
    {
      role = 'guest',
      now = BEFORE,
      url = '/matches/7',
    }: {
      role?: Role | 'guest';
      now?: string;
      url?: string;
    } = {},
    response: Observable<MatchDetails> = of(MATCH),
  ): Promise<void> {
    vi.setSystemTime(now);
    signInAs(role);
    get.mockReturnValue(response);
    TestBed.configureTestingModule({
      providers: [
        provideRouter(
          [
            { path: 'matches/:id', component: MatchPage },
            { path: '**', children: [] },
          ],
          withComponentInputBinding(),
        ),
        { provide: MatchApi, useValue: { get, reservedSeats } },
      ],
    });
    harness = await RouterTestingHarness.create(url);
    page = harness.routeNativeElement!;
  }
  const stable = () => harness.fixture.whenStable();
  const heading = () => page.querySelector('h1')!.textContent;
  const actions = () =>
    [...page.querySelectorAll('a')].map((link) => [
      link.textContent!.trim(),
      link.getAttribute('href'),
    ]);
  const failWith = (status: number) => throwError(() => new HttpErrorResponse({ status }));

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    get.mockReset();
    reservedSeats.mockReset().mockReturnValue(of(['A2', 'C5', 'C6']));
  });
  afterEach(() => {
    vi.useRealTimers();
    localStorage.clear();
  });

  it('should show every detail of the match', async () => {
    await open();
    await stable();
    expect(get).toHaveBeenCalledExactlyOnceWith(7);
    expect(heading()).toBe('Al Ahly vs Zamalek');
    const details = [...page.querySelector('dl')!.querySelectorAll('div')].map((item) => [
      item.querySelector('dt')!.textContent,
      ...[...item.querySelectorAll('dd')].map((value) => value.textContent!.trim()),
    ]);
    expect(details).toEqual([
      ['Stadium', 'Suez Stadium, Suez'],
      ['Main referee', 'Karim Mansour'],
      ['Linesmen', 'Tarek Adel', 'Hany Fouad'],
    ]);
    expect(page.querySelector('time')!.textContent).toMatch(/10 May 2027.*20:00/);
    const text = page.textContent!.replace(/\s+/g, ' ');
    expect(text).toMatch(/Al Ahly ?Home team ?VS ?Zamalek ?Away team/);
    expect(text).toContain('50 in total');
  });

  it.each<[Role | 'guest', string, string[][]]>([
    ['guest', BEFORE, [LOG_IN]],
    ['guest', DURING, []],
    ['guest', AFTER, []],
    ['fan', BEFORE, [RESERVE]],
    ['fan', DURING, []],
    ['fan', AFTER, []],
    ['manager', BEFORE, [EDIT]],
    ['manager', DURING, [EDIT]],
    ['manager', AFTER, []],
    ['administrator', BEFORE, []],
  ])('should give a %s at %s the actions %j', async (role, now, expected) => {
    await open({ role, now });
    await stable();
    expect(actions()).toEqual(expected);
  });

  it('should explain why a started match has no reserve action', async () => {
    await open({ role: 'fan', now: DURING });
    await stable();
    expect(page.textContent).toContain('This match has started');
    expect(page.querySelector('app-match-phase-badge')?.textContent).toContain('in progress');
  });

  describe('seats', () => {
    const totals = () =>
      [...page.querySelectorAll('section dl > div')].map((item) =>
        [...item.children].map((part) => part.textContent!.trim()).join(': '),
      );
    const drawn = (status: string) =>
      [...document.querySelectorAll('mat-dialog-container [role=gridcell]')]
        .map((seat) => seat.getAttribute('aria-label')!)
        .filter((label) => label.endsWith(status));

    async function viewSeats(): Promise<void> {
      expect(document.querySelector('[role=grid]')).toBeNull();
      const loader = TestbedHarnessEnvironment.loader(harness.fixture);
      await (await loader.getHarness(MatButtonHarness.with({ text: 'View seats' }))).click();
      await stable();
    }

    it.each<[Role | 'guest', string]>([
      ['guest', BEFORE],
      ['fan', BEFORE],
      ['administrator', BEFORE],
      ['manager', BEFORE],
      ['manager', DURING],
      ['manager', AFTER],
    ])('should show a %s at %s the totals, and a dialog with the same seats', async (role, now) => {
      await open({ role, now });
      await stable();
      expect(reservedSeats).toHaveBeenCalledExactlyOnceWith(7);
      expect(totals()).toEqual(['Vacant seats: 47', 'Reserved seats: 3']);
      await viewSeats();
      expect(drawn('vacant')).toHaveLength(47);
      expect(drawn('reserved')).toEqual([
        'Row A, seat 2, reserved',
        'Row C, seat 5, reserved',
        'Row C, seat 6, reserved',
      ]);
    });

    it('should not let anyone select a seat here', async () => {
      await open({ role: 'fan' });
      await stable();
      await viewSeats();
      document.querySelector<HTMLElement>('[role=gridcell]')!.click();
      await stable();
      expect(document.querySelector('[role=grid]')!.getAttribute('aria-readonly')).toBe('true');
      expect(drawn('selected')).toEqual([]);
    });

    it('should show the match while the seats are loading', async () => {
      const response = new Subject<string[]>();
      reservedSeats.mockReturnValue(response);
      await open();
      await vi.waitFor(() =>
        expect(page.querySelector('[role=status]')?.textContent).toContain('Loading seats'),
      );
      expect(heading()).toBe('Al Ahly vs Zamalek');
      expect(totals()).toEqual([]);
      response.next([]);
      response.complete();
      await stable();
      expect(page.querySelector('[role=status]')).toBeNull();
      expect(totals()).toEqual(['Vacant seats: 50', 'Reserved seats: 0']);
    });

    it('should keep the match when the seats fail, and load them again on request', async () => {
      reservedSeats.mockReturnValue(failWith(500));
      await open();
      await stable();
      expect(heading()).toBe('Al Ahly vs Zamalek');
      expect(page.querySelector('[role=alert]')?.textContent).toContain(
        'seats could not be loaded',
      );
      expect(page.textContent).not.toContain('View seats');
      reservedSeats.mockReturnValue(of(['A1']));
      const loader = TestbedHarnessEnvironment.loader(harness.fixture);
      await (await loader.getHarness(MatButtonHarness.with({ text: 'Try again' }))).click();
      await stable();
      expect(page.querySelector('[role=alert]')).toBeNull();
      expect(totals()).toEqual(['Vacant seats: 49', 'Reserved seats: 1']);
      expect(get).toHaveBeenCalledOnce();
    });
  });

  it('should show a not-found message for an unknown id', async () => {
    await open({ url: '/matches/99' }, failWith(404));
    await stable();
    expect(heading()).toBe('Match not found');
    expect(actions()).toEqual([['See all matches', '/matches']]);
    expect(page.querySelector('[role=alert]')).toBeNull();
  });

  it.each(['abc', '0', '-1', '1.5', '7x'])(
    'should show the not-found message for "%s" without asking the API',
    async (id) => {
      await open({ url: `/matches/${id}` });
      await stable();
      expect(heading()).toBe('Match not found');
      expect(get).not.toHaveBeenCalled();
    },
  );

  it('should load the new match when the id in the URL changes', async () => {
    await open();
    await stable();
    get.mockReturnValue(of({ ...MATCH, id: 8, homeTeam: { id: 3, name: 'Smouha' } }));
    await harness.navigateByUrl('/matches/8');
    await stable();
    expect(get).toHaveBeenLastCalledWith(8);
    expect(heading()).toBe('Smouha vs Zamalek');
  });

  it('should say it is loading until the match arrives', async () => {
    const response = new Subject<MatchDetails>();
    await open({}, response);
    expect(page.querySelector('[role=status]')?.textContent).toContain('Loading match');
    response.next(MATCH);
    response.complete();
    await stable();
    expect(page.querySelector('[role=status]')).toBeNull();
    expect(heading()).toBe('Al Ahly vs Zamalek');
  });

  it('should show other failures as an error and load again on request', async () => {
    await open({}, failWith(500));
    await stable();
    expect(heading()).toBe('Match details');
    expect(page.querySelector('[role=alert]')?.textContent).toContain('could not be loaded');
    get.mockReturnValue(of(MATCH));
    const loader = TestbedHarnessEnvironment.loader(harness.fixture);
    await (await loader.getHarness(MatButtonHarness.with({ text: 'Try again' }))).click();
    await stable();
    expect(page.querySelector('[role=alert]')).toBeNull();
    expect(heading()).toBe('Al Ahly vs Zamalek');
  });
});
