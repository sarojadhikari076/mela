/** Under this long left, the clock turns to a warning and says so once (WCAG 2.2.1). */
const WARNING_MS = 2 * 60 * 1_000;

export type HoldClock = {
  /** `9:05`, never below `0:00`. */
  clock: string;
  /** Under two minutes left: warned in colour and in words. */
  isEnding: boolean;
  /** The hold's time is up here; the server decides whether it's really gone. */
  isUp: boolean;
};

/**
 * A checkout's hold as a clock (doc 07): only a display, since the server releases the hold
 * whatever a phone or a page says. Seconds round up, so `0:00` shows only once time is up.
 */
export function holdClock(expiresAt: string, now: number): HoldClock {
  const left = new Date(expiresAt).getTime() - now;
  const seconds = Math.max(0, Math.ceil(left / 1_000));

  return {
    clock: `${String(Math.floor(seconds / 60))}:${String(seconds % 60).padStart(2, '0')}`,
    isEnding: left < WARNING_MS,
    isUp: left <= 0,
  };
}
