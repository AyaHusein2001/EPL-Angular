import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { provideRouter } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { MatchApi } from '@core/api/match-api';
import { MatchDetails } from '@shared/models/match.model';
import { Role } from '@shared/models/user.model';
import { signInAs } from '../../../testing/session';
import { Home } from './home';

const NOW = '2027-04-29T12:00:00Z';

function match(id: number, kickoff: string): MatchDetails {
  return {
    id,
    kickoff,
    homeTeamId: 1,
    awayTeamId: 2,
    stadiumId: 1,
    mainReferee: 'A',
    linesmen: ['B', 'C'],
    homeTeam: { id: 1, name: `Home ${id}` },
    awayTeam: { id: 2, name: `Away ${id}` },
    stadium: { id: 1, name: 'Suez Stadium', city: 'Suez', rows: 5, seatsPerRow: 10 },
  };
}

describe('Home', () => {
  let fixture: ComponentFixture<Home>;
  let page: HTMLElement;
  const list = vi.fn<MatchApi['list']>();

  function create(role: Role | 'guest' = 'guest'): void {
    signInAs(role);
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: MatchApi, useValue: { list } }],
    });
    fixture = TestBed.createComponent(Home);
    page = fixture.nativeElement;
  }

  const cards = () => [...page.querySelectorAll('app-match-card')];
  const cardIds = () =>
    cards().map((card) => Number(/Home (\d+)/.exec(card.querySelector('h3')!.textContent)![1]));
  const links = () => [...page.querySelectorAll('a')].map((link) => link.getAttribute('href'));

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(NOW) });
    list.mockReset().mockReturnValue(of([]));
  });
  afterEach(() => {
    vi.useRealTimers();
    localStorage.clear();
  });

  it('should show only upcoming matches, soonest first', async () => {
    list.mockReturnValue(
      of([
        match(1, '2027-05-10T20:00:00+03:00'),
        match(2, '2027-04-20T20:00:00+03:00'),
        match(3, NOW),
        // Summer time starts between these two. As text, they would sort the other way round.
        match(4, '2027-04-30T00:30:00+03:00'),
        match(5, '2027-04-29T23:45:00+02:00'),
        match(6, '2027-04-29T15:00:00+02:00'),
      ]),
    );
    create();
    await fixture.whenStable();
    expect(cardIds()).toEqual([6, 4, 5, 1]);
  });

  it('should show at most six matches', async () => {
    list.mockReturnValue(
      of(Array.from({ length: 9 }, (_, i) => match(i + 1, `2027-05-0${i + 1}T20:00:00+03:00`))),
    );
    create();
    await fixture.whenStable();
    expect(cardIds()).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('should show teams, stadium, date and Cairo time on a card', async () => {
    list.mockReturnValue(of([match(1, '2027-05-10T17:00:00Z')]));
    create();
    await fixture.whenStable();
    const text = cards()[0].textContent;
    for (const part of ['Home 1', 'Away 1', 'Suez Stadium', 'Suez', '10 May 2027', '20:00']) {
      expect(text).toContain(part);
    }
  });

  it('should offer guests register and login, and a way to all matches', async () => {
    create();
    await fixture.whenStable();
    expect(links()).toEqual(['/matches', '/auth/register', '/auth/login']);
  });

  it.each<Role>(['fan', 'manager', 'administrator'])(
    'should not offer a signed-in %s register or login',
    async (role) => {
      create(role);
      await fixture.whenStable();
      expect(links()).toEqual(['/matches']);
    },
  );

  it('should say it is loading until the matches arrive', async () => {
    const response = new Subject<MatchDetails[]>();
    list.mockReturnValue(response);
    create();
    fixture.detectChanges();
    expect(page.querySelector('[role=status]')?.textContent).toContain('Loading matches');
    response.next([match(1, '2027-05-10T20:00:00+03:00')]);
    response.complete();
    await fixture.whenStable();
    expect(page.querySelector('[role=status]')).toBeNull();
    expect(cardIds()).toEqual([1]);
  });

  it('should say when there are no upcoming matches', async () => {
    list.mockReturnValue(of([match(1, '2027-01-10T20:00:00+02:00')]));
    create();
    await fixture.whenStable();
    expect(cards()).toEqual([]);
    expect(page.textContent).toContain('There are no upcoming matches yet.');
  });

  it('should show an error and load again on request', async () => {
    list.mockReturnValue(throwError(() => new Error('offline')));
    create();
    await fixture.whenStable();
    expect(page.querySelector('[role=alert]')?.textContent).toContain('could not be loaded');
    expect(page.textContent).not.toContain('no upcoming matches');

    list.mockReturnValue(of([match(1, '2027-05-10T20:00:00+03:00')]));
    const loader = TestbedHarnessEnvironment.loader(fixture);
    await (await loader.getHarness(MatButtonHarness.with({ text: 'Try again' }))).click();
    await fixture.whenStable();
    expect(page.querySelector('[role=alert]')).toBeNull();
    expect(cardIds()).toEqual([1]);
  });
});
