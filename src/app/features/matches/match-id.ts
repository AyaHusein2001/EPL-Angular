import { inject, Signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { map } from 'rxjs';

/** The `:id` in the URL, or undefined if it cannot be one. Call it where `inject()` works. */
export function matchIdFromUrl(): Signal<number | undefined> {
  return toSignal(
    inject(ActivatedRoute).paramMap.pipe(
      map((params) => {
        const id = params.get('id') ?? '';
        return /^[1-9]\d*$/.test(id) ? Number(id) : undefined;
      }),
    ),
    { requireSync: true },
  );
}
