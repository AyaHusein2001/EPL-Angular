import { Component, computed, input, linkedSignal, output } from '@angular/core';
import { disabled, form, FormField, FormRoot, required } from '@angular/forms/signals';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { IsoDateAdapter, provideIsoDates } from '@shared/dates/iso-dates';
import { cairoToIso, isoToCairo } from '@shared/models/cairo-time';
import { Match, MatchInput } from '@shared/models/match.model';
import { Stadium } from '@shared/models/stadium.model';
import { Team } from '@shared/models/team.model';
import {
  chosen,
  differentChoice,
  differentName,
  futureCairoTimeOn,
  notBefore,
  requiredText,
} from '@shared/validators/field-validators';
import { Icon } from '@shared/ui/icon';
import { TeamCrest } from '@shared/ui/team-crest';
import { FieldError } from '@shared/ui/field-error';

/** The fields of a match. The page around it loads the choices and saves the result. */
@Component({
  selector: 'app-match-form',
  imports: [
    FieldError,
    Icon,
    TeamCrest,
    MatButton,
    MatDatepickerModule,
    MatFormFieldModule,
    MatIconButton,
    MatInput,
    MatSelectModule,
    FormField,
    FormRoot,
  ],
  templateUrl: './match-form.html',
  providers: [provideIsoDates()],
})
export class MatchForm {
  readonly teams = input.required<Team[]>();
  readonly stadiums = input.required<Stadium[]>();
  /** The match to edit. Leave it out for a new one. A different match starts the form again. */
  readonly match = input<Match>();
  /** Keeps the stadium as it is, because fans already hold seats there. */
  readonly stadiumLocked = input(false);
  readonly submitLabel = input.required<string>();
  readonly pending = input(false);
  /** Why the API refused the match, if it did. */
  readonly error = input('');
  /** Emits only when every field is valid. */
  readonly save = output<MatchInput>();

  protected readonly today = new IsoDateAdapter().today();
  /** The date picker takes only today and later days. */
  protected readonly dateFilter = (day: string | null): boolean => !!day && day >= this.today;
  private readonly model = linkedSignal(() => valuesOf(this.match()));
  /** Each list leaves out the team chosen in the other one. */
  protected readonly homeChoices = computed(() =>
    this.teams().filter((team) => team.id !== this.model().awayTeamId),
  );
  protected readonly awayChoices = computed(() =>
    this.teams().filter((team) => team.id !== this.model().homeTeamId),
  );
  readonly form = form(
    this.model,
    (path) => {
      chosen(path.homeTeamId, 'Choose the home team.');
      chosen(path.awayTeamId, 'Choose the away team.');
      differentChoice(
        path.awayTeamId,
        path.homeTeamId,
        'Choose a different team from the home team.',
      );
      disabled(path.stadiumId, () => this.stadiumLocked());
      chosen(path.stadiumId, 'Choose the stadium.');
      required(path.date, { message: 'Enter the full date.' });
      notBefore(path.date, this.today, 'Enter today or a later date.');
      required(path.time, { message: 'Enter the full time.' });
      futureCairoTimeOn(path.time, path.date, 'Enter a time in the future, in Cairo time.');
      requiredText(path.mainReferee, 'Enter the main referee.');
      requiredText(path.linesman1, 'Enter the first linesman.');
      requiredText(path.linesman2, 'Enter the second linesman.');
      differentName(path.linesman1, 'This person is already the main referee.', path.mainReferee);
      differentName(
        path.linesman2,
        'This person already has another role in the match.',
        path.mainReferee,
        path.linesman1,
      );
    },
    {
      name: 'match',
      submission: {
        action: async () => this.submit(),
        onInvalid: (form) => form().errorSummary()[0]?.fieldTree().focusBoundControl(),
      },
    },
  );

  private submit(): void {
    if (this.pending()) return;
    const { date, time, mainReferee, linesman1, linesman2, ...ids } = this.model();
    this.save.emit({
      ...ids,
      kickoff: cairoToIso(`${date}T${time}`),
      mainReferee: mainReferee.trim(),
      linesmen: [linesman1.trim(), linesman2.trim()],
    });
  }
}

/** The fields of a match to edit, or empty ones for a new match. */
function valuesOf(match: Match | undefined) {
  if (!match) {
    return {
      // 0 means nothing chosen yet, and no record has that id.
      homeTeamId: 0,
      awayTeamId: 0,
      stadiumId: 0,
      date: null as string | null,
      time: '',
      mainReferee: '',
      linesman1: '',
      linesman2: '',
    };
  }
  const { homeTeamId, awayTeamId, stadiumId, kickoff, mainReferee, linesmen } = match;
  const [linesman1, linesman2] = linesmen;
  const [date, time] = isoToCairo(kickoff).split('T');
  return { homeTeamId, awayTeamId, stadiumId, date, time, mainReferee, linesman1, linesman2 };
}
