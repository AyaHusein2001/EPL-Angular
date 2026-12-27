import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatMenuHarness } from '@angular/material/menu/testing';
import { provideRouter, Router } from '@angular/router';
import { Auth } from '@core/auth/auth';
import { Role } from '@shared/models/user.model';
import { fakeToken, signInAs } from '../../../testing/session';
import { Header } from './header';

describe('Header', () => {
  let fixture: ComponentFixture<Header>;
  let menuButton: HTMLButtonElement;

  async function create(role: Role | 'guest' = 'guest'): Promise<void> {
    signInAs(role);
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: '**', children: [] }]), provideHttpClientTesting()],
    });
    fixture = TestBed.createComponent(Header);
    await fixture.whenStable();
    menuButton = fixture.nativeElement.querySelector('button[aria-controls]');
  }
  afterEach(() => localStorage.clear());

  const linkTexts = () =>
    [...fixture.nativeElement.querySelectorAll('nav a')].map((link) => link.textContent.trim());
  const accountMenu = () =>
    TestbedHarnessEnvironment.loader(fixture).getHarnessOrNull(MatMenuHarness);

  const expanded = () => menuButton.getAttribute('aria-expanded');
  async function openMenu(): Promise<void> {
    menuButton.click();
    await fixture.whenStable();
  }

  it('should start with the menu closed and toggle it', async () => {
    await create();
    expect(expanded()).toBe('false');
    await openMenu();
    expect(expanded()).toBe('true');
    await openMenu();
    expect(expanded()).toBe('false');
  });

  it('should close the menu after choosing a link', async () => {
    await create();
    await openMenu();
    fixture.nativeElement.querySelector('nav a').click();
    await fixture.whenStable();
    expect(expanded()).toBe('false');
  });

  it('should mark the current page', async () => {
    await create();
    const link: HTMLAnchorElement = fixture.nativeElement.querySelector('nav a');
    link.click();
    await fixture.whenStable();
    expect(link.getAttribute('aria-current')).toBe('page');
  });

  it('should close on Escape and return focus to the menu button', async () => {
    await create();
    document.body.append(fixture.nativeElement);
    await openMenu();
    const link: HTMLAnchorElement = fixture.nativeElement.querySelector('nav a');
    link.focus();
    link.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await fixture.whenStable();
    expect(expanded()).toBe('false');
    expect(document.activeElement).toBe(menuButton);
  });

  it.each<[Role | 'guest', string[]]>([
    ['guest', ['Matches', 'Log in', 'Register']],
    ['fan', ['Matches', 'My reservations', 'Profile']],
    ['manager', ['Matches', 'Add match', 'Stadiums']],
    ['administrator', ['Matches', 'Users', 'Approvals']],
  ])('should show a %s the links %j', async (role, links) => {
    await create(role);
    expect(linkTexts()).toEqual(links);
    expect((await accountMenu()) !== null).toBe(role !== 'guest');
  });

  it('should mark only "Add match" as current on its page', async () => {
    await create('manager');
    await TestBed.inject(Router).navigateByUrl('/matches/new');
    await fixture.whenStable();
    const current = fixture.nativeElement.querySelectorAll('nav [aria-current=page]');
    expect([...current].map((link) => link.textContent.trim())).toEqual(['Add match']);
  });

  it('should update on login and logout without a refresh', async () => {
    await create();
    TestBed.inject(Auth).login('fan1', 'secret').subscribe();
    const token = fakeToken({ sub: '3', role: 'fan', exp: Date.now() / 1000 + 3600 });
    const user = { id: 3, username: 'fan1', firstName: 'Salma', lastName: 'Adel', role: 'fan' };
    TestBed.inject(HttpTestingController)
      .expectOne((request) => request.url.endsWith('/auth/login'))
      .flush({ token, user });
    await fixture.whenStable();
    expect(linkTexts()).toEqual(['Matches', 'My reservations', 'Profile']);

    await openMenu();
    const menu = (await accountMenu())!;
    expect(await menu.getTriggerText()).toContain('Salma');
    await menu.clickItem({ text: 'Log out' });
    await fixture.whenStable();
    expect(linkTexts()).toEqual(['Matches', 'Log in', 'Register']);
    expect(expanded()).toBe('false');
  });
});
