import { Provider } from '@angular/core';
import { DateAdapter, MAT_DATE_FORMATS, MatDateFormats } from '@angular/material/core';
import { cairoDay } from '@shared/pipes/cairo-date';
import { isCalendarDate } from '@shared/validators/account-rules';

type NameStyle = 'long' | 'short' | 'narrow';

const FORMATS: MatDateFormats = {
  parse: { dateInput: null },
  display: {
    dateInput: { day: '2-digit', month: '2-digit', year: 'numeric' },
    monthLabel: { month: 'short' },
    monthYearLabel: { month: 'short', year: 'numeric' },
    dateA11yLabel: { day: 'numeric', month: 'long', year: 'numeric' },
    monthYearA11yLabel: { month: 'long', year: 'numeric' },
  },
};

/**
 * Lets Material's date picker work with `YYYY-MM-DD` texts, as the forms, rules and API do.
 * A JavaScript `Date` would be a moment in the browser's time zone, and could become another day.
 */
export class IsoDateAdapter extends DateAdapter<string> {
  getYear(date: string): number {
    return Number(date.slice(0, 4));
  }
  /** From 0 to 11, as the date picker expects. */
  getMonth(date: string): number {
    return Number(date.slice(5, 7)) - 1;
  }
  getDate(date: string): number {
    return Number(date.slice(8, 10));
  }
  getDayOfWeek(date: string): number {
    return toUtc(date).getUTCDay();
  }
  getMonthNames(style: NameStyle): string[] {
    return names(12, (index) => new Date(Date.UTC(2027, index, 1)), { month: style });
  }
  getDateNames(): string[] {
    return Array.from({ length: 31 }, (_, index) => String(index + 1));
  }
  getDayOfWeekNames(style: NameStyle): string[] {
    // 3 January 2027 is a Sunday.
    return names(7, (index) => new Date(Date.UTC(2027, 0, 3 + index)), { weekday: style });
  }
  getYearName(date: string): string {
    return String(this.getYear(date));
  }
  /** Saturday, as in Egyptian calendars. */
  getFirstDayOfWeek(): number {
    return 6;
  }
  getNumDaysInMonth(date: string): number {
    return daysIn(this.getYear(date), this.getMonth(date));
  }
  clone(date: string): string {
    return date;
  }
  createDate(year: number, month: number, date: number): string {
    return toIso(utc(year, month, date));
  }
  today(): string {
    return cairoDay(new Date().toISOString());
  }
  /** Reads day/month/year, or the `YYYY-MM-DD` that browsers fill in for a saved birthday. */
  parse(value: unknown): string | null {
    const text = String(value ?? '').trim();
    if (!text) return null;
    const [, day, month, year] = /^(\d{1,2})[/.\- ](\d{1,2})[/.\- ](\d{4})$/.exec(text) ?? [];
    const date = day ? `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}` : text;
    return this.isValid(date) ? date : this.invalid();
  }
  format(date: string, displayFormat: Intl.DateTimeFormatOptions): string {
    return new Intl.DateTimeFormat('en-GB', { ...displayFormat, timeZone: 'UTC' }).format(
      toUtc(date),
    );
  }
  addCalendarYears(date: string, years: number): string {
    return this.addCalendarMonths(date, years * 12);
  }
  /** Stays in the month it lands on: a month after 31 January is the last day of February. */
  addCalendarMonths(date: string, months: number): string {
    const first = utc(this.getYear(date), this.getMonth(date) + months, 1);
    const [year, month] = [first.getUTCFullYear(), first.getUTCMonth()];
    return this.createDate(year, month, Math.min(this.getDate(date), daysIn(year, month)));
  }
  addCalendarDays(date: string, days: number): string {
    return this.createDate(this.getYear(date), this.getMonth(date), this.getDate(date) + days);
  }
  toIso8601(date: string): string {
    return date;
  }
  isDateInstance(value: unknown): boolean {
    return typeof value === 'string';
  }
  isValid(date: string): boolean {
    return isCalendarDate(date);
  }
  invalid(): string {
    return 'invalid';
  }
  /** An empty form field has no date, which is not a mistake. */
  override deserialize(value: unknown): string | null {
    return value === '' ? null : super.deserialize(value);
  }
}

/** Add this to the `providers` of a component with a date picker. */
export function provideIsoDates(): Provider[] {
  return [
    { provide: DateAdapter, useClass: IsoDateAdapter },
    { provide: MAT_DATE_FORMATS, useValue: FORMATS },
  ];
}

/** The latest possible birth date. */
export function yesterday(): string {
  const dates = new IsoDateAdapter();
  return dates.addCalendarDays(dates.today(), -1);
}

function utc(year: number, month: number, date: number): Date {
  // `Date.UTC` reads the years 0 to 99 as 1900 to 1999.
  const result = new Date(0);
  result.setUTCFullYear(year, month, date);
  return result;
}

function toUtc(date: string): Date {
  return new Date(`${date}T00:00:00Z`);
}

function toIso(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function daysIn(year: number, month: number): number {
  return utc(year, month + 1, 0).getUTCDate();
}

function names(
  length: number,
  dateAt: (index: number) => Date,
  options: Intl.DateTimeFormatOptions,
): string[] {
  const formatter = new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' });
  return Array.from({ length }, (_, index) => formatter.format(dateAt(index)));
}
