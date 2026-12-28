import { TestBed } from '@angular/core/testing';
import { pending } from '@shared/testing/pending';
import { Subscription } from 'rxjs';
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
    read.mockReset().mockResolvedValue(['A1']);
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
  const seconds = (count: number) => vi.advanceTimersByTimeAsync(count * 1000);

  it('should read the seats again within 5 seconds, over and over', async () => {
    watch();
    expect(read).not.toHaveBeenCalled();
    await seconds(4.9);
    expect(read).toHaveBeenLastCalledWith(7, { background: true });
    expect(updates).toEqual([['A1']]);
    read.mockResolvedValue(['A1', 'B2']);
    await seconds(4.9);
    expect(updates.at(-1)).toEqual(['A1', 'B2']);
  });

  it('should stop when nobody is watching', async () => {
    watch();
    await seconds(4);
    watching.unsubscribe();
    read.mockClear();
    await seconds(60);
    show('hidden');
    show('visible');
    await seconds(60);
    expect(read).not.toHaveBeenCalled();
  });

  it('should pause while the tab is hidden, and read at once when it is shown again', async () => {
    watch();
    show('hidden');
    await seconds(60);
    expect(read).not.toHaveBeenCalled();
    show('visible');
    await seconds(0);
    expect(updates).toEqual([['A1']]);
    await seconds(4.9);
    expect(updates).toHaveLength(2);
  });

  it('should wait for the tab when it starts hidden', async () => {
    visibility = 'hidden';
    watch();
    await seconds(60);
    expect(read).not.toHaveBeenCalled();
    show('visible');
    await seconds(0);
    expect(read).toHaveBeenCalledOnce();
  });

  it('should report a failure and keep trying', async () => {
    read.mockRejectedValue(new Error('offline'));
    watch();
    await seconds(4);
    expect(updates).toEqual([undefined]);
    read.mockResolvedValue(['C3']);
    await seconds(3);
    expect(updates).toEqual([undefined, ['C3']]);
  });

  it('should not ask again while an answer is on its way', async () => {
    const slow = pending<string[]>();
    read.mockReturnValue(slow);
    watch();
    await seconds(9);
    expect(read).toHaveBeenCalledOnce();
    slow.resolve(['A1']);
    await seconds(3);
    expect(read).toHaveBeenCalledTimes(2);
  });

  it('should ask again at once when the tab returns, even if an answer was on its way', async () => {
    read.mockReturnValueOnce(new Promise<string[]>(() => undefined));
    watch();
    await seconds(3);
    show('hidden');
    show('visible');
    await seconds(0);
    expect(updates).toEqual([['A1']]);
  });

  it('should give up on an answer that never comes', async () => {
    read.mockReturnValueOnce(new Promise<string[]>(() => undefined));
    watch();
    await seconds(20);
    expect(updates[0]).toBeUndefined();
    expect(updates.at(-1)).toEqual(['A1']);
  });
});
