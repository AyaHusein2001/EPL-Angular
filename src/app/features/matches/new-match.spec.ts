import { HttpErrorResponse } from '@angular/common/http';
import { HarnessLoader } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { MatFormFieldHarness } from '@angular/material/form-field/testing';
import { MatInputHarness } from '@angular/material/input/testing';
import { MatSelectHarness } from '@angular/material/select/testing';
import { provideRouter, Router } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { MatchApi } from '@core/api/match-api';
import { StadiumApi } from '@core/api/stadium-api';
import { TeamApi } from '@core/api/team-api';
import { Match } from '@shared/models/match.model';
import { NewMatch } from './new-match';

const TEAMS = [
  { id: 1, name: 'Zamalek' },
  { id: 2, name: 'Al Ahly' },
];
const STADIUMS = [{ id: 4, name: 'Suez Stadium', city: 'Suez', rows: 5, seatsPerRow: 10 }];

const CHOICES = { 'Home team': 'Zamalek', 'Away team': 'Al Ahly', Stadium: 'Suez Stadium, Suez' };
const TEXT = {
  Date: '10/07/2027',
  Time: '20:00',
  'Main referee': 'Karim Mansour',
  'First linesman': 'Tarek Adel',
  'Second linesman': 'Hany Fouad',
};
const MATCH = {
  homeTeamId: 1,
  awayTeamId: 2,
  stadiumId: 4,
  kickoff: '2027-07-10T20:00:00+03:00',
  mainReferee: 'Karim Mansour',
  linesmen: ['Tarek Adel', 'Hany Fouad'],
};

describe('NewMatch', () => {
  let fixture: ComponentFixture<NewMatch>;
  let page: HTMLElement;
  let loader: HarnessLoader;
  let router: Router;
  const create = vi.fn<MatchApi['create']>();
  const teams = vi.fn<TeamApi['list']>();

  async function open(): Promise<void> {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', children: [] }]),
        { provide: MatchApi, useValue: { create } },
        { provide: TeamApi, useValue: { list: teams } },
        { provide: StadiumApi, useValue: { list: () => of(STADIUMS) } },
      ],
    });
    router = TestBed.inject(Router);
    fixture = TestBed.createComponent(NewMatch);
    page = fixture.nativeElement;
    document.body.append(page);
    loader = TestbedHarnessEnvironment.loader(fixture);
    fixture.detectChanges();
  }

  const field = (label: string) =>
    loader.getHarness(MatFormFieldHarness.with({ floatingLabelText: label }));
  const errorsOf = async (label: string) => (await field(label)).getTextErrors();
  async function type(label: string, value: string): Promise<void> {
    const input = (await (await field(label)).getControl(MatInputHarness))!;
    await input.setValue(value);
    await input.blur();
  }
  async function choose(label: string, text: string): Promise<void> {
    await (await (await field(label)).getControl(MatSelectHarness))!.clickOptions({ text });
  }
  async function fillIn(): Promise<void> {
    for (const [label, text] of Object.entries(CHOICES)) await choose(label, text);
    for (const [label, value] of Object.entries(TEXT)) await type(label, value);
  }
  const click = async (text: string) =>
    (await loader.getHarness(MatButtonHarness.with({ text }))).click();

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-03-01T18:00:00Z') });
    create.mockReset();
    teams.mockReset().mockReturnValue(of(TEAMS));
  });
  afterEach(() => vi.useRealTimers());

  it('should create the match in Cairo time and open it', async () => {
    const response = new Subject<Match>();
    create.mockReturnValue(response);
    await open();
    await fillIn();
    await click('Add match');
    expect(create).toHaveBeenCalledExactlyOnceWith(MATCH);

    // A second click while saving must not create a second match.
    await click('Saving…');
    expect(create).toHaveBeenCalledTimes(1);

    response.next({ ...MATCH, id: 13 } as Match);
    response.complete();
    await vi.waitFor(() => expect(router.url).toBe('/matches/13'));
  });

  it('should require every field and focus the first one', async () => {
    await open();
    await click('Add match');
    for (const label of [...Object.keys(CHOICES), ...Object.keys(TEXT)]) {
      expect(await errorsOf(label), label).toHaveLength(1);
    }
    expect(document.activeElement?.closest('mat-form-field')?.textContent).toContain('Home team');
    expect(create).not.toHaveBeenCalled();
  });

  it('should offer the existing teams and stadiums, by name', async () => {
    await open();
    const optionsOf = async (label: string) => {
      const select = (await (await field(label)).getControl(MatSelectHarness))!;
      await select.open();
      const texts = await Promise.all((await select.getOptions()).map((o) => o.getText()));
      await select.close();
      return texts;
    };
    expect(await optionsOf('Home team')).toEqual(['Al Ahly', 'Zamalek']);
    expect(await optionsOf('Away team')).toEqual(['Al Ahly', 'Zamalek']);
    expect(await optionsOf('Stadium')).toEqual(['Suez Stadium, Suez']);
  });

  it('should refuse the same team twice, whichever is chosen last', async () => {
    await open();
    await fillIn();
    await choose('Home team', 'Al Ahly');
    expect(await errorsOf('Away team')).toEqual(['Choose a different team from the home team.']);
    await click('Add match');
    expect(create).not.toHaveBeenCalled();
    await choose('Away team', 'Zamalek');
    expect(await errorsOf('Away team')).toEqual([]);
  });

  it('should refuse a time that has passed in Cairo', async () => {
    await open();
    await fillIn();
    // It is 20:00 in Cairo.
    await type('Date', '01/03/2027');
    expect(await errorsOf('Date')).toEqual([]);
    await type('Time', '20:00');
    expect(await errorsOf('Time')).toHaveLength(1);
    await click('Add match');
    expect(create).not.toHaveBeenCalled();
    await type('Time', '20:01');
    expect(await errorsOf('Time')).toEqual([]);
    await type('Date', '28/02/2027');
    expect(await errorsOf('Date')).toEqual(['Enter today or a later date.']);
  });

  it('should require three different officials, ignoring case and spaces', async () => {
    await open();
    await fillIn();
    await type('First linesman', ' karim  mansour');
    expect(await errorsOf('First linesman')).toHaveLength(1);
    await type('First linesman', 'Hany Fouad');
    expect(await errorsOf('First linesman')).toEqual([]);
    expect(await errorsOf('Second linesman')).toHaveLength(1);
    await click('Add match');
    expect(create).not.toHaveBeenCalled();
    // Changing the referee rechecks both linesmen.
    await type('First linesman', 'Tarek Adel');
    await type('Main referee', 'Hany Fouad');
    expect(await errorsOf('Second linesman')).toHaveLength(1);
  });

  it('should show why the API refused the match and allow another try', async () => {
    create.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 400, error: { message: 'Too late.' } })),
    );
    await open();
    await fillIn();
    await click('Add match');
    expect(page.querySelector('[role=alert]')?.textContent).toContain('Too late.');
    await click('Add match');
    expect(create).toHaveBeenCalledTimes(2);
  });

  it('should show an error if the choices cannot be loaded, and load them again', async () => {
    teams.mockReturnValue(throwError(() => new Error('offline')));
    await open();
    await fixture.whenStable();
    expect(page.querySelector('[role=alert]')?.textContent).toContain('could not be loaded');
    teams.mockReturnValue(of(TEAMS));
    await click('Try again');
    expect(await loader.getAllHarnesses(MatSelectHarness)).toHaveLength(3);
  });
});
