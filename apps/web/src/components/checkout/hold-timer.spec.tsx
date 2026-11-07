import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-react';

import { HoldTimer } from './hold-timer';

/**
 * Doc 18's Phase 5, item 5. The first component test in the storefront.
 *
 * **Why this component first.** It is the one a buyer watches while deciding whether to pay, and
 * the one e2e cannot afford: the states that matter are two minutes and fifteen minutes away. Here
 * they are a prop and a clock this file owns.
 *
 * Three of its rules are not visible from reading it once:
 *
 * - **`onEnd` fires once per hold, not once per second.** `left` changes on every tick, so the
 *   effect that calls it is guarded by a ref, and the component's own comment records that this
 *   was wrong before. A second call releases a hold the server has already released, and the
 *   buyer is thrown out of a checkout they were in the middle of.
 * - **the warning is in words as well as colour** (doc 04), because `bg-danger` tells only the
 *   people who can see it.
 * - **the live region is silent until it is not.** A `role="timer"` is not announced on its own,
 *   and an `aria-live` region that spoke every second would make the page unusable, so it carries
 *   text only under two minutes — and WCAG 2.2.1 allows a hold to stay fixed on condition it
 *   warns.
 *
 * **The clock does not advance by itself.** `shouldAdvanceTime` was the first setting here and it
 * made three tests flake: `expect.element` polls, the clock moved while it polled, and a test
 * that asked for `3:09` was shown `2:41`. So time moves only where a test moves it, and a reading
 * that is not supposed to change is asserted against the element rather than through the poller.
 */
const MINUTE = 60_000;

/** A hold that ends `after` from now, as the server sends it. */
const endingIn = (after: number) => new Date(Date.now() + after).toISOString();

/** What the timer says, which is read rather than matched: a reading is a substring of it. */
const textOf = (element: Element) => element.textContent;

/** The `sr-only` region beside the timer, which is only ever a warning. */
const warningFrom = (timer: Element) => timer.nextElementSibling?.textContent ?? null;

describe('the hold timer', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('counts the time left in minutes and seconds', async () => {
    const screen = await render(
      <HoldTimer expiresAt={endingIn(4 * MINUTE + 5_000)} onEnd={vi.fn()} />,
    );

    expect(textOf(screen.getByRole('timer').element())).toContain('Tickets held for 4:05');
  });

  it('pads the seconds, so the figures do not jump about', async () => {
    const screen = await render(
      <HoldTimer expiresAt={endingIn(3 * MINUTE + 9_000)} onEnd={vi.fn()} />,
    );

    expect(textOf(screen.getByRole('timer').element())).toContain('3:09');
  });

  it('counts down as the seconds pass', async () => {
    const screen = await render(<HoldTimer expiresAt={endingIn(5 * MINUTE)} onEnd={vi.fn()} />);
    const timer = screen.getByRole('timer').element();

    expect(textOf(timer)).toContain('5:00');

    await vi.advanceTimersByTimeAsync(3_000);

    expect(textOf(timer)).toContain('4:57');
  });

  it('never shows a negative time', async () => {
    const screen = await render(<HoldTimer expiresAt={endingIn(-30_000)} onEnd={vi.fn()} />);

    expect(textOf(screen.getByRole('timer').element())).toContain('Tickets held for 0:00');
  });

  describe('under two minutes', () => {
    it('says so in words, not only in colour', async () => {
      const screen = await render(<HoldTimer expiresAt={endingIn(MINUTE)} onEnd={vi.fn()} />);

      expect(textOf(screen.getByRole('timer').element())).toContain(
        'Almost out of time. Tickets held for 1:00',
      );
    });

    it('says nothing of the sort with plenty of time', async () => {
      const screen = await render(<HoldTimer expiresAt={endingIn(10 * MINUTE)} onEnd={vi.fn()} />);

      expect(textOf(screen.getByRole('timer').element())).not.toContain('Almost out of time');
    });

    it('warns a screen reader, and only once there is something to warn about', async () => {
      const screen = await render(
        <HoldTimer expiresAt={endingIn(2 * MINUTE + 2_000)} onEnd={vi.fn()} />,
      );
      const timer = screen.getByRole('timer').element();

      expect(warningFrom(timer)).toBe('');

      await vi.advanceTimersByTimeAsync(4_000);

      expect(warningFrom(timer)).toBe(
        'Under 2 minutes left to finish, then your tickets are released.',
      );
    });

    /** Once it has run out there is nothing left to warn about: the page itself changes. */
    it('stops warning once the time is gone', async () => {
      const screen = await render(<HoldTimer expiresAt={endingIn(-1_000)} onEnd={vi.fn()} />);

      expect(warningFrom(screen.getByRole('timer').element())).toBe('');
    });
  });

  describe('when the hold runs out', () => {
    it('says so once, however long the buyer stays', async () => {
      const onEnd = vi.fn();

      await render(<HoldTimer expiresAt={endingIn(2_000)} onEnd={onEnd} />);

      expect(onEnd).not.toHaveBeenCalled();

      await vi.advanceTimersByTimeAsync(3_000);

      expect(onEnd).toHaveBeenCalledTimes(1);

      // Ten more seconds of ticking. An unguarded effect asked again on every one of them.
      await vi.advanceTimersByTimeAsync(10_000);

      expect(onEnd).toHaveBeenCalledTimes(1);
    });

    it('says so once for a hold that was already over when the page opened', async () => {
      const onEnd = vi.fn();

      await render(<HoldTimer expiresAt={endingIn(-MINUTE)} onEnd={onEnd} />);

      expect(onEnd).toHaveBeenCalledTimes(1);

      await vi.advanceTimersByTimeAsync(5_000);

      expect(onEnd).toHaveBeenCalledTimes(1);
    });

    /** A fresh hold is a new deadline, so the buyer must be told when that one ends too. */
    it('says so again for a new hold', async () => {
      const onEnd = vi.fn();
      const screen = await render(<HoldTimer expiresAt={endingIn(2_000)} onEnd={onEnd} />);

      await vi.advanceTimersByTimeAsync(3_000);

      expect(onEnd).toHaveBeenCalledTimes(1);

      await screen.rerender(<HoldTimer expiresAt={endingIn(2_000)} onEnd={onEnd} />);
      await vi.advanceTimersByTimeAsync(3_000);

      expect(onEnd).toHaveBeenCalledTimes(2);
    });
  });

  it('draws the ring for the time the buyer actually has, not the whole hold', async () => {
    const screen = await render(<HoldTimer expiresAt={endingIn(7 * MINUTE)} onEnd={vi.fn()} />);
    const ring = screen.getByRole('timer').element().querySelector('svg');

    // Seven minutes, not the fifteen a hold lasts: a full ring already half gone would mislead.
    expect(ring?.getAttribute('style')).toContain('--ring-duration: 420000ms');
  });
});
