import { Component, inject } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatSnackBar } from '@angular/material/snack-bar';

@Component({
  selector: 'app-home',
  imports: [MatButton],
  templateUrl: './home.html',
})
export class Home {
  private readonly snackBar = inject(MatSnackBar);

  // Replaced by a link to the match list in EPL-14.
  protected browseMatches(): void {
    this.snackBar.open('The match list is coming soon.', 'Close', { duration: 5000 });
  }
}
