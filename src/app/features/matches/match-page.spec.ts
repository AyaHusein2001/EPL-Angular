import { HttpErrorResponse } from '@angular/common/http';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { TestBed } from '@angular/core/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { provideRouter } from '@angular/router';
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
        provideRouter([
          { path: 'matches/:id', component: MatchPage },
          { path: '**', children: [] },
        ]),
        { provide: MatchApi, useValue: { get } },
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
    const details = [...page.querySelectorAll('dl > div')].map((item) => [
      item.querySelector('dt')!.textContent,
      ...[...item.querySelectorAll('dd')].map((value) => value.textContent!.trim()),
    ]);
    expect(details).toEqual([
      ['Home team', 'Al Ahly'],
      ['Away team', 'Zamalek'],
      ['Date and time (Cairo)', expect.stringMatching(/10 May 2027.*20:00/)],
      ['Stadium', 'Suez Stadium, Suez'],
      ['Main referee', 'Karim Mansour'],
      ['Linesmen', 'Tarek Adel', 'Hany Fouad'],
    ]);
    expect(page.textContent).toContain('50 in total');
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
