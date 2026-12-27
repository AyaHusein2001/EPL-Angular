import { Component, computed, ElementRef, inject, signal, viewChild } from '@angular/core';
import { MatButton, MatIconButton } from '@angular/material/button';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { Auth } from '@core/auth/auth';
import { Icon } from '@shared/ui/icon';
import { AccountMenu } from './account-menu';
import { Logo } from './logo';
import { NAV_LINKS } from './nav-links';

@Component({
  selector: 'app-header',
  imports: [AccountMenu, Icon, Logo, MatButton, MatIconButton, RouterLink, RouterLinkActive],
  templateUrl: './header.html',
  // Above the page, but below dialogs and menus.
  host: { class: 'sticky top-0 z-20', '(keydown.escape)': 'closeAndRefocus()' },
})
export class Header {
  private readonly auth = inject(Auth);

  protected readonly user = this.auth.user;
  protected readonly links = computed(() => {
    const audience = this.auth.role() ?? 'guest';
    return NAV_LINKS.filter((link) => link.audience.includes(audience));
  });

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
