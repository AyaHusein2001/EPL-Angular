import { Component, computed, inject, resource } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { MatDatepickerInputEvent, MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { ActivatedRoute, Params, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Auth } from '@core/auth/auth';
import { MatchApi } from '@core/api/match-api';
import { provideIsoDates } from '@shared/dates/iso-dates';
import { matchesIn, MatchPhase } from '@shared/models/match-schedule';
import { MatchDetails } from '@shared/models/match.model';
import { CairoDate, cairoDay } from '@shared/pipes/cairo-date';
import { Icon } from '@shared/ui/icon';
import { MatchRow } from '@shared/ui/match-row';
import { TeamCrest } from '@shared/ui/team-crest';
import { isCalendarDate } from '@shared/validators/account-rules';

const SECTIONS: { phase: MatchPhase; title: string }[] = [
  { phase: 'upcoming', title: 'Upcoming' },
  { phase: 'in progress', title: 'In progress' },
  { phase: 'finished', title: 'Finished' },
];

interface Option {
  id: number;
  name: string;
}

/** The URL holds the filters, so refresh, back and shared links work without more code. */
@Component({
  selector: 'app-match-list',
  imports: [
    CairoDate,
    TeamCrest,
    MatButton,
    Icon,
    MatchRow,
    RouterLink,
    MatDatepickerModule,
    MatFormFieldModule,
    MatInput,
    MatProgressSpinner,
    MatSelectModule,
  ],
  templateUrl: './match-list.html',
  providers: [provideIsoDates()],
})
export class MatchList {
  private readonly matchApi = inject(MatchApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly auth = inject(Auth);
  protected readonly isManager = computed(() => this.auth.role() === 'manager');

  private readonly params = toSignal(this.route.queryParamMap, { requireSync: true });

  protected readonly matches = resource({ loader: () => firstValueFrom(this.matchApi.list()) });
  private readonly all = computed(() => (this.matches.hasValue() ? this.matches.value() : []));

  // Only teams and stadiums that have a match, so no choice is a dead end on its own.
  protected readonly teams = computed(() =>
    options(this.all().flatMap(({ homeTeam, awayTeam }) => [homeTeam, awayTeam])),
  );
  protected readonly stadiums = computed(() => options(this.all().map(({ stadium }) => stadium)));

  // A value in the URL that matches nothing we offer is ignored, so the fields never hide a filter.
  protected readonly team = computed(() => known(this.teams(), this.params().get('team')));
  protected readonly stadium = computed(() => known(this.stadiums(), this.params().get('stadium')));
  protected readonly date = computed(() => {
    const date = this.params().get('date') ?? '';
    return isCalendarDate(date) ? date : '';
  });
  protected readonly isFiltered = computed(() => !!(this.team() || this.stadium() || this.date()));

  protected readonly found = computed(() => {
    const [team, stadium, date] = [this.team(), this.stadium(), this.date()];
    return this.all().filter(
      (match) =>
        (!team || match.homeTeamId === team || match.awayTeamId === team) &&
        (!stadium || match.stadiumId === stadium) &&
        (!date || cairoDay(match.kickoff) === date),
    );
  });
  protected readonly sections = computed(() => {
    const now = Date.now();
    return SECTIONS.map(({ phase, title }) => ({
      title,
      months: byMonth(matchesIn<MatchDetails>(phase, this.found(), now)),
    })).filter(({ months }) => months.length);
  });

  protected setDate({ value, target }: MatDatepickerInputEvent<string>): void {
    // Also clears text that is not a date, so the field never shows a filter that is not used.
    if (!value) target.value = null;
    this.setFilters({ date: value });
  }

  protected setFilters(filters: Params): void {
    const queryParams = Object.fromEntries(
      Object.entries(filters).map(([name, value]) => [name, value || null]),
    );
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams,
      queryParamsHandling: 'merge',
    });
  }
}

/** Splits sorted matches into Cairo calendar months, in the same order. */
function byMonth(matches: MatchDetails[]): MatchDetails[][] {
  const months = new Map<string, MatchDetails[]>();
  for (const match of matches) {
    const month = cairoDay(match.kickoff).slice(0, 7);
    months.set(month, [...(months.get(month) ?? []), match]);
  }
  return [...months.values()];
}

/** Unique, by name. */
function options(items: Option[]): Option[] {
  return [...new Map(items.map((item) => [item.id, item])).values()].sort((a, b) =>
    a.name.localeCompare(b.name),
  );
}

/** The id if it is one of the options, or 0 for no filter. */
function known(items: Option[], id: string | null): number {
  return items.find((item) => String(item.id) === id)?.id ?? 0;
}
