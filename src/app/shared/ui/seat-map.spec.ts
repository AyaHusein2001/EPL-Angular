import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SeatMap } from './seat-map';

@Component({
  imports: [SeatMap],
  template: `
    <app-seat-map
      [rows]="rows()"
      [seatsPerRow]="seatsPerRow()"
      [reserved]="reserved()"
      [viewOnly]="viewOnly()"
      [(selected)]="selected"
    />
  `,
})
class Host {
  readonly rows = signal(3);
  readonly seatsPerRow = signal(4);
  readonly reserved = signal<string[]>(['A2', 'C4']);
  readonly viewOnly = signal(false);
  readonly selected = signal<readonly string[]>([]);
}

describe('SeatMap', () => {
  let fixture: ComponentFixture<Host>;
  let host: Host;
  let page: HTMLElement;

  beforeEach(async () => {
    fixture = TestBed.createComponent(Host);
    host = fixture.componentInstance;
    page = fixture.nativeElement;
    document.body.append(page);
    await fixture.whenStable();
  });

  const seats = () => [...page.querySelectorAll<HTMLElement>('[role=gridcell]')];
  const names = () => seats().map((seat) => seat.getAttribute('aria-label'));
  const seat = (name: string) =>
    seats().find((cell) => cell.getAttribute('aria-label')!.startsWith(`${name},`))!;
  async function click(name: string): Promise<void> {
    seat(name)
      .querySelector('svg')!
      .dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await fixture.whenStable();
  }
  /** Presses a key on the focused element. Returns true if the browser would also react to it. */
  async function press(key: string, options: KeyboardEventInit = {}): Promise<boolean> {
    const event = new KeyboardEvent('keydown', {
      key,
      bubbles: true,
      cancelable: true,
      ...options,
    });
    const untouched = document.activeElement!.dispatchEvent(event);
    await fixture.whenStable();
    return untouched;
  }
  const focused = () => document.activeElement!.getAttribute('aria-label');
  const tabStops = () => seats().filter((cell) => cell.tabIndex === 0);

  it('should draw every seat with its row, number and status', () => {
    expect(names()).toEqual([
      'Row A, seat 1, vacant',
      'Row A, seat 2, reserved',
      'Row A, seat 3, vacant',
      'Row A, seat 4, vacant',
      'Row B, seat 1, vacant',
      'Row B, seat 2, vacant',
      'Row B, seat 3, vacant',
      'Row B, seat 4, vacant',
      'Row C, seat 1, vacant',
      'Row C, seat 2, vacant',
      'Row C, seat 3, vacant',
      'Row C, seat 4, reserved',
    ]);
    const headers = (role: string) =>
      [...page.querySelectorAll(`[role=${role}]`)].map((header) => header.textContent!.trim());
    expect(headers('rowheader')).toEqual(['A', 'B', 'C']);
    expect(headers('columnheader')).toEqual(['Row', '1', '2', '3', '4']);
  });

  it('should draw the largest lounge', async () => {
    host.rows.set(20);
    host.seatsPerRow.set(30);
    await fixture.whenStable();
    expect(names()).toHaveLength(600);
    expect(names().at(-1)).toBe('Row T, seat 30, vacant');
  });

  it('should select and deselect vacant seats', async () => {
    await click('Row B, seat 3');
    await click('Row A, seat 1');
    expect(host.selected()).toEqual(['B3', 'A1']);
    expect(seat('Row B, seat 3').getAttribute('aria-label')).toBe('Row B, seat 3, selected');
    expect(seat('Row B, seat 3').getAttribute('aria-selected')).toBe('true');
    expect(seat('Row B, seat 4').getAttribute('aria-selected')).toBe('false');
    await click('Row B, seat 3');
    expect(host.selected()).toEqual(['A1']);
  });

  it('should not select a reserved seat by mouse or keyboard', async () => {
    await click('Row A, seat 2');
    seat('Row A, seat 2').focus();
    await press(' ');
    await press('Enter');
    expect(host.selected()).toEqual([]);
    expect(seat('Row A, seat 2').getAttribute('aria-disabled')).toBe('true');
  });

  it('should show a selected seat as reserved once someone else takes it', async () => {
    await click('Row B, seat 1');
    host.reserved.set(['B1']);
    await fixture.whenStable();
    expect(seat('Row B, seat 1').getAttribute('aria-label')).toContain('reserved');
  });

  it('should tell the states apart by colour and shape', async () => {
    await click('Row B, seat 1');
    const icon = (name: string) => seat(name).querySelector('svg')!;
    const ticked = (name: string) => icon(name).querySelectorAll('path').length === 3;
    expect([...icon('Row A, seat 1').classList]).toEqual(
      expect.arrayContaining(['text-primary', 'fill-current']),
    );
    expect([...icon('Row A, seat 2').classList]).toEqual(
      expect.arrayContaining(['text-outline', 'fill-none']),
    );
    expect(icon('Row B, seat 1').classList).toContain('text-tertiary');
    expect(['Row A, seat 1', 'Row A, seat 2', 'Row B, seat 1'].map(ticked)).toEqual([
      false,
      false,
      true,
    ]);
  });

  it('should explain the states in a legend', async () => {
    const legend = () =>
      [...page.querySelectorAll('ul li')].map((item) => item.lastElementChild!.textContent);
    expect(legend()).toEqual(['vacant', 'reserved', 'selected']);
    host.viewOnly.set(true);
    await fixture.whenStable();
    expect(legend()).toEqual(['vacant', 'reserved']);
  });

  describe('keyboard', () => {
    it('should be one tab stop that remembers the last seat', async () => {
      expect(tabStops()).toEqual([seat('Row A, seat 1')]);
      tabStops()[0].focus();
      await press('ArrowDown');
      expect(tabStops()).toEqual([seat('Row B, seat 1')]);
    });

    it('should move with the arrow keys, over reserved seats, and stop at the edges', async () => {
      tabStops()[0].focus();
      await press('ArrowLeft');
      await press('ArrowUp');
      expect(focused()).toBe('Row A, seat 1, vacant');
      await press('ArrowRight');
      expect(focused()).toBe('Row A, seat 2, reserved');
      await press('ArrowDown');
      expect(focused()).toBe('Row B, seat 2, vacant');
      await press('End');
      await press('ArrowRight');
      expect(focused()).toBe('Row B, seat 4, vacant');
      await press('Home');
      expect(focused()).toBe('Row B, seat 1, vacant');
      await press('End', { ctrlKey: true });
      await press('ArrowDown');
      expect(focused()).toBe('Row C, seat 4, reserved');
      await press('Home', { ctrlKey: true });
      expect(focused()).toBe('Row A, seat 1, vacant');
    });

    it('should select with Space and Enter, without scrolling the page', async () => {
      tabStops()[0].focus();
      expect(await press(' ')).toBe(false);
      expect(host.selected()).toEqual(['A1']);
      await press(' ', { repeat: true });
      expect(host.selected()).toEqual(['A1']);
      await press('Enter');
      expect(host.selected()).toEqual([]);
    });

    it('should leave other keys to the browser', async () => {
      tabStops()[0].focus();
      expect(await press('Tab')).toBe(true);
      expect(await press('ArrowLeft', { altKey: true })).toBe(true);
    });

    it('should keep a tab stop when the lounge gets smaller', async () => {
      tabStops()[0].focus();
      await press('End', { ctrlKey: true });
      host.rows.set(2);
      host.seatsPerRow.set(2);
      await fixture.whenStable();
      expect(tabStops()).toEqual([seat('Row B, seat 2')]);
    });
  });

  describe('view only', () => {
    beforeEach(async () => {
      host.viewOnly.set(true);
      host.selected.set(['B1']);
      await fixture.whenStable();
    });

    it('should not change or show a selection', async () => {
      await click('Row A, seat 1');
      seat('Row A, seat 3').focus();
      await press(' ');
      expect(host.selected()).toEqual(['B1']);
      expect(names().some((name) => name!.includes('selected'))).toBe(false);
      expect(page.querySelector('[aria-selected]')).toBeNull();
      expect(page.querySelector('[role=grid]')!.getAttribute('aria-readonly')).toBe('true');
    });

    it('should still be readable by keyboard', async () => {
      tabStops()[0].focus();
      await press('ArrowRight');
      expect(focused()).toBe('Row A, seat 2, reserved');
    });
  });
});
