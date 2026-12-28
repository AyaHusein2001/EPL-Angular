import { HttpErrorResponse } from '@angular/common/http';
import { HarnessLoader } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { TestBed } from '@angular/core/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { MatFormFieldHarness } from '@angular/material/form-field/testing';
import { MatInputHarness } from '@angular/material/input/testing';
import { MatSelectHarness } from '@angular/material/select/testing';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of, throwError } from 'rxjs';
import { MatchApi } from '@core/api/match-api';
import { StadiumApi } from '@core/api/stadium-api';
import { TeamApi } from '@core/api/team-api';
import { Auth } from '@core/auth/auth';
import { unsavedChangesGuard } from '@core/guards/unsaved-changes';
import { MatchDetails, MatchInput } from '@shared/models/match.model';
import { signInAs } from '../../../testing/session';
import { EditMatch } from './edit-match';

const TEAMS = [
  { id: 1, name: 'Zamalek' },
  { id: 2, name: 'Al Ahly' },
];
const STADIUMS = [
  { id: 4, name: 'Suez Stadium', city: 'Suez', rows: 5, seatsPerRow: 10 },
  { id: 5, name: 'Cairo Stadium', city: 'Cairo', rows: 5, seatsPerRow: 10 },
];
const INPUT: MatchInput = {
  homeTeamId: 1,
  awayTeamId: 2,
  stadiumId: 4,
  kickoff: '2027-07-10T20:00:00+03:00',
  mainReferee: 'Karim Mansour',
  linesmen: ['Tarek Adel', 'Hany Fouad'],
};
const MATCH: MatchDetails = {
  id: 7,
  ...INPUT,
  homeTeam: TEAMS[0],
  awayTeam: TEAMS[1],
  stadium: STADIUMS[0],
};

describe('EditMatch', () => {
  let page: HTMLElement;
  let loader: HarnessLoader;
  let router: Router;
  const api = {
    get: vi.fn<MatchApi['get']>(),
    reservedSeats: vi.fn<MatchApi['reservedSeats']>(),
    update: vi.fn<MatchApi['update']>(),
  };

  async function open(url = '/matches/7/edit'): Promise<void> {
    signInAs('manager');
    TestBed.configureTestingModule({
      providers: [
        provideRouter(
          [
            {
              path: 'matches/:id/edit',
              component: EditMatch,
              canDeactivate: [unsavedChangesGuard],
            },
            { path: '**', children: [] },
          ],
          withComponentInputBinding(),
        ),
        { provide: MatchApi, useValue: api },
        { provide: TeamApi, useValue: { list: () => of(TEAMS) } },
        { provide: StadiumApi, useValue: { list: () => of(STADIUMS) } },
      ],
    });
    router = TestBed.inject(Router);
    const harness = await RouterTestingHarness.create(url);
    page = harness.routeNativeElement!;
    loader = TestbedHarnessEnvironment.loader(harness.fixture);
    await harness.fixture.whenStable();
  }

  const field = (label: string) =>
    loader.getHarness(MatFormFieldHarness.with({ floatingLabelText: label }));
  const input = async (label: string) => (await (await field(label)).getControl(MatInputHarness))!;
  const select = async (label: string) =>
    (await (await field(label)).getControl(MatSelectHarness))!;
  const click = async (text: string) =>
    (await loader.getHarness(MatButtonHarness.with({ text }))).click();
  // Read directly: harnesses wait for the navigation, which waits for the answer to the dialog.
  const dialog = () => document.querySelector('mat-dialog-container');
  async function answer(text: string): Promise<void> {
    await vi.waitFor(() => expect(dialog()).not.toBeNull());
    [...dialog()!.querySelectorAll('button')]
      .find((button) => button.textContent!.trim() === text)!
      .click();
  }
  /** What the browser does when the tab is closed. True if it would ask first. */
  const closingAsks = () => !window.dispatchEvent(new Event('beforeunload', { cancelable: true }));

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-03-01T18:00:00Z') });
    api.get.mockReset().mockReturnValue(of(MATCH));
    api.reservedSeats.mockReset().mockReturnValue(of([]));
    api.update.mockReset().mockReturnValue(of({ id: 7, ...INPUT }));
  });
  afterEach(() => {
    vi.useRealTimers();
    localStorage.clear();
  });

  it('should open with the current values, in Cairo time', async () => {
    await open();
    expect(await (await select('Home team')).getValueText()).toBe('Zamalek');
    expect(await (await select('Away team')).getValueText()).toBe('Al Ahly');
    expect(await (await select('Stadium')).getValueText()).toBe('Suez Stadium, Suez');
    expect(await (await input('Date')).getValue()).toBe('10/07/2027');
    expect(await (await input('Time')).getValue()).toBe('20:00');
    expect(await (await input('Main referee')).getValue()).toBe('Karim Mansour');
    expect(await (await input('First linesman')).getValue()).toBe('Tarek Adel');
    expect(await (await input('Second linesman')).getValue()).toBe('Hany Fouad');
  });

  it('should save the changes and return to the match without asking', async () => {
    await open();
    await (await select('Stadium')).clickOptions({ text: 'Cairo Stadium, Cairo' });
    await (await input('Main referee')).setValue('Sherif Nabil');
    await click('Save changes');
    expect(api.update).toHaveBeenCalledExactlyOnceWith(7, {
      ...INPUT,
      stadiumId: 5,
      mainReferee: 'Sherif Nabil',
    });
    await vi.waitFor(() => expect(router.url).toBe('/matches/7'));
    expect(dialog()).toBeNull();
  });

  it('should validate like the create form', async () => {
    await open();
    await (await select('Away team')).clickOptions({ text: 'Zamalek' });
    await (await input('Date')).setValue('01/02/2027');
    await (await input('First linesman')).setValue('Karim Mansour');
    await click('Save changes');
    for (const label of ['Away team', 'Date', 'First linesman']) {
      expect(await (await field(label)).hasErrors(), label).toBe(true);
    }
    expect(api.update).not.toHaveBeenCalled();
  });

  it('should lock the stadium once seats are reserved, say why, and still save', async () => {
    api.reservedSeats.mockReturnValue(of(['A1']));
    await open();
    expect(await (await select('Stadium')).isDisabled()).toBe(true);
    expect((await (await field('Stadium')).getTextHints())[0]).toContain('already reserved');
    await (await input('Main referee')).setValue('Sherif Nabil');
    await click('Save changes');
    expect(api.update).toHaveBeenCalledExactlyOnceWith(7, {
      ...INPUT,
      mainReferee: 'Sherif Nabil',
    });
  });

  it('should leave the stadium open while no seat is reserved', async () => {
    await open();
    expect(await (await select('Stadium')).isDisabled()).toBe(false);
    expect(await (await field('Stadium')).getTextHints()).toEqual([]);
  });

  it('should not offer the form for a finished match', async () => {
    api.get.mockReturnValue(of({ ...MATCH, kickoff: '2027-03-01T16:00:00Z' }));
    await open();
    expect(page.textContent).toContain('This match is finished');
    expect(page.querySelector('form')).toBeNull();
  });

  it.each(['/matches/99/edit', '/matches/abc/edit'])(
    'should say that %s has no match',
    async (url) => {
      api.get.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404 })));
      await open(url);
      expect(page.textContent).toContain('There is no match at this address');
    },
  );

  it('should show an error if loading fails, and load again on request', async () => {
    api.get.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 500 })));
    await open();
    expect(page.querySelector('[role=alert]')?.textContent).toContain('could not be loaded');
    api.get.mockReturnValue(of(MATCH));
    await click('Try again');
    expect(page.querySelector('form')).toBeTruthy();
  });

  it('should show why the API refused the changes, and keep them', async () => {
    api.update.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 409, error: { message: 'Reserved.' } })),
    );
    await open();
    await (await input('Main referee')).setValue('Sherif Nabil');
    await click('Save changes');
    expect(page.querySelector('[role=alert]')?.textContent).toContain('Reserved.');
    expect(await (await input('Main referee')).getValue()).toBe('Sherif Nabil');
    expect(closingAsks()).toBe(true);
  });

  describe('leaving', () => {
    it('should not ask when nothing changed, or when a change was undone', async () => {
      await open();
      const referee = await input('Main referee');
      await referee.setValue('Someone');
      await referee.setValue('Karim Mansour');
      expect(closingAsks()).toBe(false);
      expect(await router.navigateByUrl('/matches')).toBe(true);
    });

    it('should ask when there are unsaved changes', async () => {
      await open();
      await (await input('Main referee')).setValue('Someone');
      expect(closingAsks()).toBe(true);

      let left = router.navigateByUrl('/matches');
      await answer('Keep editing');
      expect(await left).toBe(false);
      expect(router.url).toBe('/matches/7/edit');
      await vi.waitFor(() => expect(dialog()).toBeNull());
      expect(await (await input('Main referee')).getValue()).toBe('Someone');

      left = router.navigateByUrl('/matches');
      await answer('Leave page');
      expect(await left).toBe(true);
      expect(router.url).toBe('/matches');
    });

    it('should not hold back a user who logs out', async () => {
      await open();
      await (await input('Main referee')).setValue('Someone');
      TestBed.inject(Auth).logout();
      await vi.waitFor(() => expect(router.url).toBe('/'));
      expect(dialog()).toBeNull();
    });
  });
});
