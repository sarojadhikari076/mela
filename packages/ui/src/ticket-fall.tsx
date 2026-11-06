'use client';

import { useEffect, useRef, useState } from 'react';

import { shouldDraw } from './scene-support.js';
import type { TicketFall as Fall } from './ticket-fall-scene.js';
import { useReducedMotion } from './use-reduced-motion.js';

export type TicketFallProps = {
  /** The order code. It seeds the burst, so this order's stubs are its own and repeatable. */
  seed: string;
  /** How many tickets were bought. A bigger order gets a bigger burst, within reason. */
  tickets: number;
};

/**
 * The burst of ticket stubs behind a finished purchase (doc 14, decision 320). `ticket-fall-scene`
 * holds the three.js; this holds the rules about when a page is allowed to run it.
 *
 * - **Less movement means none at all.** This is the one scene that is deliberately not reduced
 *   to a still. The hero field's still says something — a field of stubs, part of it sold — so
 *   holding it keeps the meaning and drops the motion. A frozen confetti burst says nothing; it
 *   is motion with a picture attached. So someone who asked for less gets no canvas, no chunk and
 *   no download, and the page they get is the complete one: the tick, the words, the order code
 *   and the summary were never waiting on this. The preference is watched rather than read once,
 *   so turning it off plays the burst and turning it on stops it.
 * - **The clock starts when someone is looking.** A card payment can send a buyer out to their
 *   bank's app and back, and this page may well finish confirming while the tab is in the
 *   background. The burst would then happen to an empty room. The clock only advances while the
 *   tab is visible, so the celebration waits for the buyer to come back to it.
 * - **It stops.** The scene says when its last stub lands and the loop ends there, leaving a
 *   still drift. This page is one a buyer leaves open — it has their order code on it — and a
 *   confetti animation looping behind it would spend a battery for as long as they do.
 * - **Only an app that wants it pays for it.** Reached at `@ticketpulse/ui/ticket-fall` rather
 *   than through the package's barrel, and loaded with an `import()`, so three.js stays in a
 *   chunk of its own and out of any app that never shows a burst.
 * - **Nothing is lost when it cannot run.** No WebGL, data saver, a weak device or a chunk that
 *   never arrived all leave the page exactly as it would be without a burst.
 */
export function TicketFall({ seed, tickets }: TicketFallProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isReduced = useReducedMotion();
  const [isDrawing, setIsDrawing] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;

    if (isReduced || !host || !canvas || !shouldDraw()) {
      return undefined;
    }

    let fall: Fall | null = null;
    let frame = 0;
    let isCancelled = false;
    // The burst's own clock, which is not the page's: it stops while the tab is in the
    // background and picks up where it left off, so no part of the burst is ever missed.
    let elapsed = 0;
    let since = 0;

    function draw() {
      fall?.render(elapsed);
    }

    function loop(now: number) {
      if (!fall) {
        return;
      }

      elapsed = Math.min(fall.lifetime, elapsed + (now - since) / 1_000);
      since = now;
      draw();

      // The last stub has landed and nothing can change again, so the loop ends rather than
      // redrawing an identical frame sixty times a second for as long as the page is open.
      frame = elapsed < fall.lifetime ? requestAnimationFrame(loop) : 0;
    }

    function start() {
      if (frame === 0 && fall && elapsed < fall.lifetime) {
        since = performance.now();
        frame = requestAnimationFrame(loop);
      }
    }

    function stop() {
      cancelAnimationFrame(frame);
      frame = 0;
    }

    function settle() {
      if (document.visibilityState === 'visible') {
        start();
      } else {
        stop();
      }
    }

    void import('./ticket-fall-scene.js')
      .then(({ createTicketFall }) => {
        if (isCancelled) {
          return;
        }

        fall = createTicketFall({ canvas, host, seed, tickets });

        if (!fall) {
          return;
        }

        setIsDrawing(true);
        settle();
      })
      .catch((reason: unknown) => {
        // A chunk that didn't arrive leaves a page that was already complete. In development it
        // is thrown instead, because a bug that only blanks a background is never noticed.
        if (process.env.NODE_ENV === 'development') {
          throw reason;
        }
      });

    const resizeObserver = new ResizeObserver(() => {
      fall?.resize();
      // A settled burst has no loop left to pick the new shape up, so it is drawn again here.
      draw();
    });

    // The colours come from `theme.css`, so they change when the page does. `next-themes` says so
    // by putting a class on <html>, and a settled burst has to be drawn again to show it.
    const themeObserver = new MutationObserver(() => {
      fall?.retheme();
      draw();
    });

    resizeObserver.observe(host);
    themeObserver.observe(document.documentElement, { attributeFilter: ['class'] });
    document.addEventListener('visibilitychange', settle);

    return () => {
      isCancelled = true;
      stop();
      resizeObserver.disconnect();
      themeObserver.disconnect();
      document.removeEventListener('visibilitychange', settle);
      fall?.dispose();
    };
  }, [isReduced, seed, tickets]);

  if (isReduced) {
    return null;
  }

  return (
    <div ref={hostRef} aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {/*
        Edge to edge, unlike the hero field's floor: confetti that only happens along the bottom
        of the page is not confetti. What keeps the words readable is the scrim the page puts
        between them and this, not a mask on the canvas.

        It fades in rather than appearing, because it arrives after the page is already complete.
      */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 size-full transition-opacity duration-(--duration-slow) ease-entrance"
        style={{ opacity: isDrawing ? 1 : 0 }}
      />
    </div>
  );
}
