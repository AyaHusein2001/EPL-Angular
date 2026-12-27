import { TestBed } from '@angular/core/testing';
import { NEVER, Observable, of, Subject, Subscription, throwError } from 'rxjs';
import { LiveSeats, SeatUpdate } from './live-seats';
import { MatchApi } from './match-api';

describe('LiveSeats', () => {
  const read = vi.fn<MatchApi['reservedSeats']>();
  let visibility: DocumentVisibilityState;
  let updates: SeatUpdate[];
  let watching: Subscription;

  beforeEach(() => {
    vi.useFakeTimers();
    visibility = 'visible';
    vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility);
    read.mockReset().mockReturnValue(of(['A1']));
    updates = [];
    TestBed.configureTestingModule({
      providers: [{ provide: MatchApi, useValue: { reservedSeats: read } }],
    });
  });
  afterEach(() => {
    watching.unsubscribe();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  function watch(): void {
    watching = TestBed.inject(LiveSeats)
      .watch(7)
      .subscribe((update) => updates.push(update));
  }
  function show(state: DocumentVisibilityState): void {
    visibility = state;
    document.dispatchEvent(new Event('visibilitychange'));
  }
  const seconds = (count: number) => vi.advanceTimersByTime(count * 1000);

  it('should read the seats again within 5 seconds, over and over', () => {
    watch();
    expect(read).not.toHaveBeenCalled();
    seconds(4.9);
    expect(read).toHaveBeenLastCalledWith(7, { background: true });
    expect(updates).toEqual([['A1']]);
    read.mockReturnValue(of(['A1', 'B2']));
    seconds(4.9);
    expect(updates.at(-1)).toEqual(['A1', 'B2']);
  });

  it('should stop when nobody is watching', () => {
    watch();
    seconds(4);
    watching.unsubscribe();
    read.mockClear();
    seconds(60);
    show('hidden');
    show('visible');
    seconds(60);
    expect(read).not.toHaveBeenCalled();
  });

  it('should pause while the tab is hidden, and read at once when it is shown again', () => {
    watch();
    show('hidden');
    seconds(60);
    expect(read).not.toHaveBeenCalled();
    show('visible');
    seconds(0);
    expect(updates).toEqual([['A1']]);
    seconds(4.9);
    expect(updates).toHaveLength(2);
  });

  it('should wait for the tab when it starts hidden', () => {
    visibility = 'hidden';
    watch();
    seconds(60);
    expect(read).not.toHaveBeenCalled();
    show('visible');
    seconds(0);
    expect(read).toHaveBeenCalledOnce();
  });

  it('should report a failure and keep trying', () => {
    read.mockReturnValue(throwError(() => new Error('offline')));
    watch();
    seconds(4);
    expect(updates).toEqual([undefined]);
    read.mockReturnValue(of(['C3']));
    seconds(3);
    expect(updates).toEqual([undefined, ['C3']]);
  });

  it('should not ask again while an answer is on its way', () => {
    const slow = new Subject<string[]>();
    read.mockReturnValue(slow);
    watch();
    seconds(9);
    expect(read).toHaveBeenCalledOnce();
    slow.next(['A1']);
    slow.complete();
    seconds(3);
    expect(read).toHaveBeenCalledTimes(2);
  });

  it('should ask again at once when the tab returns, even if an answer was on its way', () => {
    read.mockReturnValueOnce(NEVER as Observable<string[]>);
    watch();
    seconds(3);
    show('hidden');
    show('visible');
    seconds(0);
    expect(updates).toEqual([['A1']]);
  });

  it('should give up on an answer that never comes', () => {
    read.mockReturnValueOnce(NEVER as Observable<string[]>);
    watch();
    seconds(20);
    expect(updates[0]).toBeUndefined();
    expect(updates.at(-1)).toEqual(['A1']);
  });
});
