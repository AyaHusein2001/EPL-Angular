import { Component, computed, inject, resource } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { firstValueFrom } from 'rxjs';
import { StadiumApi } from '@core/api/stadium-api';
import { Stadium } from '@shared/models/stadium.model';
import { StadiumForm } from './stadium-form';

@Component({
  selector: 'app-stadiums',
  imports: [MatButton, MatProgressSpinner, StadiumForm],
  templateUrl: './stadiums.html',
})
export class Stadiums {
  private readonly stadiumApi = inject(StadiumApi);

  protected readonly request = resource({ loader: () => firstValueFrom(this.stadiumApi.list()) });
  protected readonly stadiums = computed(() =>
    this.request.hasValue()
      ? [...this.request.value()].sort((a, b) => a.name.localeCompare(b.name))
      : [],
  );

  protected show(added: Stadium): void {
    if (this.request.hasValue()) this.request.set([...this.request.value(), added]);
    else this.request.reload();
  }
}
