import { Component, ElementRef, inject, input, OnInit, output } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { merge } from 'rxjs';
import { IsoDateAdapter, provideIsoDates } from '@shared/dates/iso-dates';
import { cairoToIso, isoToCairo } from '@shared/models/cairo-time';
import { Match, MatchInput } from '@shared/models/match.model';
import { Stadium } from '@shared/models/stadium.model';
import { Team } from '@shared/models/team.model';
import { notBlank } from '@shared/validators/account-validators';
import {
  differentChoice,
  differentName,
  futureCairoTimeOn,
} from '@shared/validators/match-validators';
import { Icon } from '@shared/ui/icon';
import { TeamCrest } from '@shared/ui/team-crest';

const REQUIRED_TEXT = [Validators.required, notBlank];

/** The fields of a match. The page around it loads the choices and saves the result. */
@Component({
  selector: 'app-match-form',
  imports: [
    Icon,
    TeamCrest,
    MatButton,
    MatDatepickerModule,
    MatFormFieldModule,
    MatIconButton,
    MatInput,
    MatSelectModule,
    ReactiveFormsModule,
  ],
  templateUrl: './match-form.html',
  providers: [provideIsoDates()],
})
export class MatchForm implements OnInit {
  readonly teams = input.required<Team[]>();
  readonly stadiums = input.required<Stadium[]>();
  /** The match to edit. Leave it out for a new one. Only its first value is used. */
  readonly match = input<Match>();
  /** Keeps the stadium as it is, because fans already hold seats there. */
  readonly stadiumLocked = input(false);
  readonly submitLabel = input.required<string>();
  readonly pending = input(false);
  /** Why the API refused the match, if it did. */
  readonly error = input('');
  /** Emits only when every field is valid. */
  readonly save = output<MatchInput>();

  private savedValues = '';
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly today = new IsoDateAdapter().today();
  protected readonly form = inject(NonNullableFormBuilder).group({
    // 0 means nothing chosen yet, and no record has that id.
    homeTeamId: [0, Validators.min(1)],
    awayTeamId: [0, [Validators.min(1), differentChoice('homeTeamId')]],
    stadiumId: [0, Validators.min(1)],
    date: ['', Validators.required],
    time: ['', [Validators.required, futureCairoTimeOn('date')]],
    mainReferee: ['', REQUIRED_TEXT],
    linesman1: ['', [...REQUIRED_TEXT, differentName('mainReferee')]],
    linesman2: ['', [...REQUIRED_TEXT, differentName('mainReferee', 'linesman1')]],
  });

  constructor() {
    const { homeTeamId, awayTeamId, date, time, mainReferee, linesman1, linesman2 } =
      this.form.controls;
    date.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => time.updateValueAndValidity());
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

  ngOnInit(): void {
    const match = this.match();
    if (match) {
      const { homeTeamId, awayTeamId, stadiumId, kickoff, mainReferee, linesmen } = match;
      const [linesman1, linesman2] = linesmen;
      const [date, time] = isoToCairo(kickoff).split('T');
      this.form.setValue({
        homeTeamId,
        awayTeamId,
        stadiumId,
        date,
        time,
        mainReferee,
        linesman1,
        linesman2,
      });
    }
    if (this.stadiumLocked()) this.form.controls.stadiumId.disable();
    this.savedValues = this.values();
  }

  /** Whether any field differs from what the form opened with. */
  hasChanges(): boolean {
    return this.values() !== this.savedValues;
  }

  private values(): string {
    return JSON.stringify(this.form.getRawValue());
  }

  protected submit(): void {
    if (this.pending()) return;
    if (this.form.invalid) {
      this.host.nativeElement.querySelector<HTMLElement>('.ng-invalid[formControlName]')?.focus();
      return;
    }
    const { date, time, mainReferee, linesman1, linesman2, ...ids } = this.form.getRawValue();
    this.save.emit({
      ...ids,
      kickoff: cairoToIso(`${date}T${time}`),
      mainReferee: mainReferee.trim(),
      linesmen: [linesman1.trim(), linesman2.trim()],
    });
  }
}
