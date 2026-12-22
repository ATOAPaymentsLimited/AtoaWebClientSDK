const MAX_TIMER_MS = 2 ** 31 - 1;

export interface ExpiryTimerOptions {
  /** Monotonic clock in ms; the wall clock can be wrong or change while the dialog is open. */
  monotonic: () => number;
  /** True when the dialog is finished or gone. */
  isStopped: () => boolean;
  /** True while a save or a 3DS check is in progress. */
  isBusy: () => boolean;
  onExpired: () => void;
}

/**
 * Fires once when the server's remaining time has passed. It never ends a save or a 3DS check
 * that is already in progress: it records that the deadline passed and lets the real outcome win.
 */
export function createExpiryTimer(options: ExpiryTimerOptions) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let deadline = 0;
  let passedWhileBusy = false;

  function clear() {
    if (timer) clearTimeout(timer);
    timer = null;
    passedWhileBusy = false;
  }

  function fire() {
    timer = null;
    if (options.isStopped()) return;
    const left = deadline - options.monotonic();
    if (left > 50) {
      timer = setTimeout(fire, Math.min(left, MAX_TIMER_MS));
      return;
    }
    if (options.isBusy()) {
      passedWhileBusy = true;
      return;
    }
    options.onExpired();
  }

  function arm(remainingMs: number) {
    clear();
    const remaining = Math.max(remainingMs, 0);
    deadline = options.monotonic() + remaining;
    timer = setTimeout(fire, Math.min(remaining, MAX_TIMER_MS));
  }

  return { arm, clear, passedWhileBusy: () => passedWhileBusy };
}
