import { Component, ElementRef, signal, viewChild } from '@angular/core';
import { MatButton, MatIconButton } from '@angular/material/button';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { NAV_LINKS } from './nav-links';

@Component({
  selector: 'app-header',
  imports: [MatButton, MatIconButton, RouterLink, RouterLinkActive],
  templateUrl: './header.html',
  host: { '(keydown.escape)': 'closeAndRefocus()' },
})
export class Header {
  protected readonly links = NAV_LINKS;

  /** Only matters on small screens; the navigation is always visible on large ones. */
  protected readonly menuOpen = signal(false);

  private readonly menuButton = viewChild.required('menuButton', {
    read: ElementRef<HTMLButtonElement>,
  });

  protected toggleMenu(): void {
    this.menuOpen.update((open) => !open);
  }

  protected closeMenu(): void {
    this.menuOpen.set(false);
  }

  protected closeAndRefocus(): void {
    if (!this.menuOpen()) return;
    this.closeMenu();
    this.menuButton().nativeElement.focus();
  }
}
