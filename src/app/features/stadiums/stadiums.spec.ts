import { HttpErrorResponse } from '@angular/common/http';
import { HarnessLoader } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { MatFormFieldHarness } from '@angular/material/form-field/testing';
import { MatInputHarness } from '@angular/material/input/testing';
import { Observable, of, Subject, throwError } from 'rxjs';
import { StadiumApi } from '@core/api/stadium-api';
import { Stadium } from '@shared/models/stadium.model';
import { Stadiums } from './stadiums';

const SUEZ: Stadium = { id: 1, name: 'Suez Stadium', city: 'Suez', rows: 5, seatsPerRow: 10 };
const CAIRO: Stadium = { id: 2, name: 'Cairo Stadium', city: 'Cairo', rows: 10, seatsPerRow: 20 };
const FIELDS = { Name: 'Aswan Stadium', City: 'Aswan', Rows: '4', 'Seats per row': '6' };
const ASWAN: Stadium = { id: 3, name: 'Aswan Stadium', city: 'Aswan', rows: 4, seatsPerRow: 6 };

describe('Stadiums', () => {
  let fixture: ComponentFixture<Stadiums>;
  let page: HTMLElement;
  let loader: HarnessLoader;
  const list = vi.fn<StadiumApi['list']>();
  const create = vi.fn<StadiumApi['create']>();

  function open(response: Observable<Stadium[]> = of([SUEZ, CAIRO])): void {
    list.mockReturnValue(response);
    TestBed.configureTestingModule({
      providers: [{ provide: StadiumApi, useValue: { list, create } }],
    });
    fixture = TestBed.createComponent(Stadiums);
    page = fixture.nativeElement;
    document.body.append(page);
    loader = TestbedHarnessEnvironment.loader(fixture);
    fixture.detectChanges();
  }

  const field = (label: string) =>
    loader.getHarness(MatFormFieldHarness.with({ floatingLabelText: label }));
  const input = async (label: string) => (await (await field(label)).getControl(MatInputHarness))!;
  async function type(label: string, value: string): Promise<void> {
    await (await input(label)).setValue(value);
    await (await input(label)).blur();
  }
  async function fillIn(): Promise<void> {
    for (const [label, value] of Object.entries(FIELDS)) await type(label, value);
  }
  const click = async (text: string) =>
    (await loader.getHarness(MatButtonHarness.with({ text }))).click();
  const names = () => [...page.querySelectorAll('li h3')].map((name) => name.textContent);
  const seats = () => page.querySelectorAll('app-lounge-preview span').length;

  beforeEach(() => {
    list.mockReset();
    create.mockReset().mockReturnValue(of(ASWAN));
  });

  it('should list the stadiums by name, with their size', async () => {
    open();
    await fixture.whenStable();
    expect(names()).toEqual(['Cairo Stadium', 'Suez Stadium']);
    expect(page.querySelector('li')!.textContent).toContain('200 seats');
  });

  it('should add a stadium, show it in the list and empty the form', async () => {
    const response = new Subject<Stadium>();
    create.mockReturnValue(response);
    open();
    await fillIn();
    await click('Add stadium');
    await click('Saving…');
    const { id: _, ...expected } = ASWAN;
    expect(create).toHaveBeenCalledExactlyOnceWith(expected);

    response.next(ASWAN);
    response.complete();
    await new Promise((resolve) => setTimeout(resolve));
    await fixture.whenStable();
    expect(names()).toEqual(['Aswan Stadium', 'Cairo Stadium', 'Suez Stadium']);
    expect(page.textContent).toContain('Aswan Stadium was added.');
    for (const label of Object.keys(FIELDS)) {
      expect(await (await input(label)).getValue(), label).toBe('');
      expect(await (await field(label)).hasErrors(), label).toBe(false);
    }
  });

  it('should require every field and focus the first one', async () => {
    open();
    await click('Add stadium');
    for (const label of Object.keys(FIELDS)) {
      expect(await (await field(label)).hasErrors(), label).toBe(true);
    }
    expect(document.activeElement?.getAttribute('formcontrolname')).toBe('name');
    expect(create).not.toHaveBeenCalled();
  });

  it.each([
    ['Rows', '20', '21'],
    ['Seats per row', '30', '31'],
  ])('should only accept whole %s from 1 to %s', async (label, max, tooMany) => {
    open();
    await fillIn();
    for (const wrong of ['0', '-1', '2.5', tooMany]) {
      await type(label, wrong);
      expect(await (await field(label)).hasErrors(), wrong).toBe(true);
    }
    await click('Add stadium');
    expect(create).not.toHaveBeenCalled();
    for (const right of ['1', max]) {
      await type(label, right);
      expect(await (await field(label)).hasErrors(), right).toBe(false);
    }
  });

  it('should update the capacity and the preview while typing', async () => {
    open();
    await (await input('Rows')).setValue('4');
    expect(page.textContent).not.toContain('Total capacity');
    await (await input('Seats per row')).setValue('6');
    expect(page.textContent).toContain('Total capacity: 24 seats');
    expect(seats()).toBe(24);
    await (await input('Rows')).setValue('5');
    expect(page.textContent).toContain('Total capacity: 30 seats');
    expect(seats()).toBe(30);
    // A number that is too big must not draw thousands of seats.
    await (await input('Rows')).setValue('5000');
    expect(seats()).toBe(0);
  });

  it('should say when the name is in use, and accept another', async () => {
    create.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409 })));
    open();
    await fillIn();
    await click('Add stadium');
    expect(await (await field('Name')).getTextErrors()).toEqual([
      'A stadium with this name already exists.',
    ]);
    expect(document.activeElement?.getAttribute('formcontrolname')).toBe('name');
    expect(names()).toHaveLength(2);
    create.mockReturnValue(of(ASWAN));
    await type('Name', 'Aswan Stadium');
    await click('Add stadium');
    expect(names()).toHaveLength(3);
  });

  it('should show why the API refused the stadium', async () => {
    create.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 400, error: { message: 'Bad rows.' } })),
    );
    open();
    await fillIn();
    await click('Add stadium');
    expect(page.querySelector('[role=alert]')?.textContent).toContain('Bad rows.');
  });

  it('should show loading, then an empty list', async () => {
    const response = new Subject<Stadium[]>();
    open(response);
    expect(page.textContent).toContain('Loading stadiums');
    response.next([]);
    response.complete();
    await fixture.whenStable();
    expect(page.textContent).toContain('There are no stadiums yet.');
  });

  it('should show an error if loading fails, and load again on request', async () => {
    open(throwError(() => new Error('offline')));
    await fixture.whenStable();
    expect(page.textContent).toContain('The stadiums could not be loaded.');
    list.mockReturnValue(of([SUEZ]));
    await click('Try again');
    expect(names()).toEqual(['Suez Stadium']);
  });
});
