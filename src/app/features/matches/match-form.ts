import { Component, ElementRef, inject, input, output } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { merge } from 'rxjs';
import { cairoToIso } from '@shared/models/cairo-time';
import { MatchInput } from '@shared/models/match.model';
import { Stadium } from '@shared/models/stadium.model';
import { Team } from '@shared/models/team.model';
import { notBlank } from '@shared/validators/account-validators';
import {
  differentChoice,
  differentName,
  futureCairoTime,
} from '@shared/validators/match-validators';

const REQUIRED_TEXT = [Validators.required, notBlank];

/** The fields of a match. The page around it loads the choices and saves the result. */
@Component({
  selector: 'app-match-form',
  imports: [MatButton, MatFormFieldModule, MatInput, MatSelectModule, ReactiveFormsModule],
  templateUrl: './match-form.html',
})
export class MatchForm {
  readonly teams = input.required<Team[]>();
  readonly stadiums = input.required<Stadium[]>();
  readonly submitLabel = input.required<string>();
  readonly pending = input(false);
  /** Why the API refused the match, if it did. */
  readonly error = input('');
  /** Emits only when every field is valid. */
  readonly save = output<MatchInput>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly form = inject(NonNullableFormBuilder).group({
    // 0 means nothing chosen yet, and no record has that id.
    homeTeamId: [0, Validators.min(1)],
    awayTeamId: [0, [Validators.min(1), differentChoice('homeTeamId')]],
    stadiumId: [0, Validators.min(1)],
    kickoff: ['', [Validators.required, futureCairoTime]],
    mainReferee: ['', REQUIRED_TEXT],
    linesman1: ['', [...REQUIRED_TEXT, differentName('mainReferee')]],
    linesman2: ['', [...REQUIRED_TEXT, differentName('mainReferee', 'linesman1')]],
  });

  constructor() {
    const { homeTeamId, awayTeamId, mainReferee, linesman1, linesman2 } = this.form.controls;
    homeTeamId.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => awayTeamId.updateValueAndValidity());
    mainReferee.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => linesman1.updateValueAndValidity());
    merge(mainReferee.valueChanges, linesman1.valueChanges)
      .pipe(takeUntilDestroyed())
      .subscribe(() => linesman2.updateValueAndValidity());
  }

  protected submit(): void {
    if (this.pending()) return;
    if (this.form.invalid) {
      this.host.nativeElement.querySelector<HTMLElement>('.ng-invalid[formControlName]')?.focus();
      return;
    }
    const { kickoff, mainReferee, linesman1, linesman2, ...ids } = this.form.getRawValue();
    this.save.emit({
      ...ids,
      kickoff: cairoToIso(kickoff),
      mainReferee: mainReferee.trim(),
      linesmen: [linesman1.trim(), linesman2.trim()],
    });
  }
}
