import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { Footer } from '@core/layout/footer';
import { Header } from '@core/layout/header';

@Component({
  selector: 'app-root',
  imports: [Footer, Header, RouterOutlet],
  templateUrl: './app.html',
})
export class App {
  private readonly router = inject(Router);

  /**
   * Whether the page fills the window, without the header, panel and footer.
   * True until the first page opens, so the header never flashes before a standalone page.
   */
  protected readonly standalone = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map(() => !!this.router.routerState.snapshot.root.firstChild?.data['standalone']),
    ),
    { initialValue: true },
  );
}
