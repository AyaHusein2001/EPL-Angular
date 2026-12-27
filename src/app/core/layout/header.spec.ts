import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Header } from './header';

describe('Header', () => {
  let fixture: ComponentFixture<Header>;
  let menuButton: HTMLButtonElement;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: '**', children: [] }])],
    });
    fixture = TestBed.createComponent(Header);
    await fixture.whenStable();
    menuButton = fixture.nativeElement.querySelector('button[aria-controls]');
  });

  const expanded = () => menuButton.getAttribute('aria-expanded');
  async function openMenu(): Promise<void> {
    menuButton.click();
    await fixture.whenStable();
  }

  it('should start with the menu closed and toggle it', async () => {
    expect(expanded()).toBe('false');
    await openMenu();
    expect(expanded()).toBe('true');
    await openMenu();
    expect(expanded()).toBe('false');
  });

  it('should close the menu after choosing a link', async () => {
    await openMenu();
    fixture.nativeElement.querySelector('nav a').click();
    await fixture.whenStable();
    expect(expanded()).toBe('false');
  });

  it('should mark the current page', async () => {
    const link: HTMLAnchorElement = fixture.nativeElement.querySelector('nav a');
    link.click();
    await fixture.whenStable();
    expect(link.getAttribute('aria-current')).toBe('page');
  });

  it('should close on Escape and return focus to the menu button', async () => {
    document.body.append(fixture.nativeElement);
    await openMenu();
    const link: HTMLAnchorElement = fixture.nativeElement.querySelector('nav a');
    link.focus();
    link.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await fixture.whenStable();
    expect(expanded()).toBe('false');
    expect(document.activeElement).toBe(menuButton);
  });
});
