import { Location } from '@angular/common';
import { provideLocationMocks } from '@angular/common/testing';
import { HarnessLoader } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { TestBed } from '@angular/core/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { MatSelectHarness } from '@angular/material/select/testing';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Observable, of, Subject, throwError } from 'rxjs';
import { MatchApi } from '@core/api/match-api';
import { StadiumApi } from '@core/api/stadium-api';
import { TeamApi } from '@core/api/team-api';
import { MatchDetails } from '@shared/models/match.model';
import { MatchList } from './match-list';

const TEAMS = ['', 'Zamalek', 'Al Ahly', 'Smouha', 'Pyramids'];
const STADIUMS = ['', 'Suez Stadium', 'Cairo Stadium'];
// Every one, with Pyramids having no match.
const ALL_TEAMS = TEAMS.slice(1).map((name, index) => ({ id: index + 1, name }));
const ALL_STADIUMS = STADIUMS.slice(1).map((name, index) => ({
  id: index + 1,
  name,
  city: 'X',
  rows: 5,
  seatsPerRow: 10,
}));

function match(
  id: number,
  kickoff: string,
  homeTeamId = 1,
  awayTeamId = 2,
  stadiumId = 1,
): MatchDetails {
  return {
    id,
    kickoff,
    homeTeamId,
    awayTeamId,
    stadiumId,
    mainReferee: 'A',
    linesmen: ['B', 'C'],
    homeTeam: { id: homeTeamId, name: TEAMS[homeTeamId] },
    awayTeam: { id: awayTeamId, name: TEAMS[awayTeamId] },
    stadium: { id: stadiumId, name: STADIUMS[stadiumId], city: 'X', rows: 5, seatsPerRow: 10 },
  };
}

// Now is 1 March 2027, 20:00 in Cairo.
const MATCHES = [
  match(1, '2027-02-01T20:00:00+02:00'),
  match(2, '2027-03-20T20:00:00+02:00', 2, 3, 2),
  match(3, '2027-02-20T20:00:00+02:00', 3, 1, 2),
  match(4, '2027-03-05T00:30:00+02:00', 1, 3),
  match(5, '2027-03-01T19:00:00+02:00', 3, 2),
  match(6, '2027-03-01T18:00:00+02:00', 2, 1),
];

describe('MatchList', () => {
  let page: HTMLElement;
  let harness: RouterTestingHarness;
  let loader: HarnessLoader;
  let router: Router;

  async function open(
    url = '/matches',
    response: Observable<MatchDetails[]> = of(MATCHES),
  ): Promise<void> {
    list.mockReturnValue(response);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'matches', component: MatchList }], withComponentInputBinding()),
        provideLocationMocks(),
        { provide: MatchApi, useValue: { list } },
        { provide: TeamApi, useValue: { list: () => of(ALL_TEAMS) } },
        { provide: StadiumApi, useValue: { list: () => of(ALL_STADIUMS) } },
      ],
    });
    router = TestBed.inject(Router);
    router.setUpLocationChangeListener();
    harness = await RouterTestingHarness.create(url);
    page = harness.routeNativeElement!;
    loader = TestbedHarnessEnvironment.loader(harness.fixture);
  }
  const list = vi.fn<MatchApi['list']>();
  const stable = () => harness.fixture.whenStable();

  /** The sections as [heading, kick-off times]. */
  const sections = (): [string, number[]][] =>
    [...page.querySelectorAll('section')].map((section) => [
      section.querySelector('h2')!.textContent!,
      [...section.querySelectorAll('time')].map(
        (time) => MATCHES.find(({ kickoff }) => kickoff === time.getAttribute('datetime'))!.id,
      ),
    ]);
  const select = async (index: number) => (await loader.getAllHarnesses(MatSelectHarness))[index];
  const dateInput = () => page.querySelector<HTMLInputElement>('input[placeholder]')!;
  async function choose(index: number, text: string): Promise<void> {
    await (await select(index)).clickOptions({ text });
    await stable();
  }
  async function pickDate(date: string): Promise<void> {
    dateInput().value = date;
    dateInput().dispatchEvent(new Event('input'));
    dateInput().dispatchEvent(new Event('change'));
    await stable();
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-03-01T18:00:00Z') });
    list.mockReset();
  });
  afterEach(() => vi.useRealTimers());

  it('should put upcoming matches first and finished ones last', async () => {
    await open();
    await stable();
    // Match 6 kicked off exactly two hours ago.
    expect(sections()).toEqual([
      ['Upcoming', [4, 2]],
      ['In progress', [5]],
      ['Finished', [6, 3, 1]],
    ]);
  });

  it('should group the matches of a section by Cairo month', async () => {
    await open();
    await stable();
    const months = [...page.querySelectorAll('section')].map((section) =>
      [...section.querySelectorAll('h3')].map((month) => month.textContent!.trim()),
    );
    expect(months).toEqual([['March 2027'], ['March 2027'], ['March 2027', 'February 2027']]);
  });

  it('should mark finished and running matches', async () => {
    await open();
    await stable();
    const text = (index: number) =>
      page.querySelectorAll('section')[index].querySelector('app-match-row')!.textContent;
    expect(text(0)).not.toMatch(/finished|in progress/);
    expect(text(1)).toContain('in progress');
    expect(text(2)).toContain('finished');
  });

  it('should filter by team, home or away, and keep it in the URL', async () => {
    await open();
    await choose(0, 'Smouha');
    expect(router.url).toBe('/matches?team=3');
    expect(sections()).toEqual([
      ['Upcoming', [4, 2]],
      ['In progress', [5]],
      ['Finished', [3]],
    ]);
  });

  it('should filter by stadium together with the other filters', async () => {
    await open('/matches?team=1');
    await choose(1, 'Cairo Stadium');
    expect(router.url).toBe('/matches?team=1&stadium=2');
    expect(sections()).toEqual([['Finished', [3]]]);
    expect(page.querySelector('p[role=status]')?.textContent).toBe('1 match');
  });

  it('should filter by the Cairo day', async () => {
    await open();
    await stable();
    await pickDate('05/03/2027');
    expect(router.url).toBe('/matches?date=2027-03-05');
    expect(sections()).toEqual([['Upcoming', [4]]]);
    await pickDate('');
    expect(router.url).toBe('/matches');
  });

  it('should clear text that is not a date, and its filter', async () => {
    await open('/matches?date=2027-03-05');
    await stable();
    await pickDate('31/02/2027');
    expect(router.url).toBe('/matches');
    expect(dateInput().value).toBe('');
  });

  it('should restore the filters from the URL, as after a refresh', async () => {
    await open('/matches?team=3&stadium=2&date=2027-03-20');
    await stable();
    expect(sections()).toEqual([['Upcoming', [2]]]);
    expect(await (await select(0)).getValueText()).toBe('Smouha');
    expect(await (await select(1)).getValueText()).toBe('Cairo Stadium');
    expect(dateInput().value).toBe('20/03/2027');
  });

  it('should go back to the previous filters', async () => {
    await open();
    await choose(0, 'Smouha');
    await choose(0, 'Zamalek');
    TestBed.inject(Location).back();
    await vi.waitFor(() => expect(router.url).toBe('/matches?team=3'));
    await stable();
    expect(await (await select(0)).getValueText()).toBe('Smouha');
  });

  it('should ignore filters that make no sense', async () => {
    await open('/matches?team=99&stadium=x&date=2027-02-31');
    await stable();
    expect(sections().flatMap(([, ids]) => ids)).toHaveLength(MATCHES.length);
    expect(await (await select(0)).getValueText()).toBe('All teams');
    expect(dateInput().value).toBe('');
  });

  it('should offer every team, by name', async () => {
    await open();
    const teams = await select(0);
    await teams.open();
    const texts = await Promise.all((await teams.getOptions()).map((option) => option.getText()));
    expect(texts).toEqual(['All teams', 'Al Ahly', 'Pyramids', 'Smouha', 'Zamalek']);
  });

  it('should say when no match fits, and clear the filters', async () => {
    await open('/matches?team=1&date=2027-03-20');
    await stable();
    expect(sections()).toEqual([]);
    expect(page.textContent).toContain('No matches fit these filters');
    await (await loader.getHarness(MatButtonHarness.with({ text: 'Clear filters' }))).click();
    await stable();
    expect(router.url).toBe('/matches');
    expect(sections()).toHaveLength(3);
  });

  it('should say when there are no matches at all', async () => {
    await open('/matches', of([]));
    await stable();
    expect(page.textContent).toContain('There are no matches yet.');
  });

  it('should say it is loading until the matches arrive', async () => {
    const response = new Subject<MatchDetails[]>();
    await open('/matches', response);
    expect(page.querySelector('[role=status]')?.textContent).toContain('Loading matches');
    response.next(MATCHES);
    response.complete();
    await stable();
    expect(page.textContent).not.toContain('Loading');
    expect(sections()).toHaveLength(3);
  });

  it('should show an error and load again on request', async () => {
    await open(
      '/matches',
      throwError(() => new Error('offline')),
    );
    await stable();
    expect(page.querySelector('[role=alert]')?.textContent).toContain('could not be loaded');
    list.mockReturnValue(of(MATCHES));
    await (await loader.getHarness(MatButtonHarness.with({ text: 'Try again' }))).click();
    await stable();
    expect(page.querySelector('[role=alert]')).toBeNull();
    expect(sections()).toHaveLength(3);
  });
});
