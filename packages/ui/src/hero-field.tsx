'use client';

import { useEffect, useRef, useState } from 'react';

import type { HeroField as Field } from './hero-field-scene.js';

/** The field is thousands of soft gradients, which a weak device should not be asked for. */
const LEAST_MEMORY_GIB = 4;

/**
 * Whether to draw the field at all. Everything it refuses falls back to the gradient the hero has
 * always had, which is why there is no loading state and nothing to measure: the page is complete
 * before this runs and stays complete if it never does.
 */
function shouldDraw(): boolean {
  // There is deliberately no screen-size rule. On a phone the hero's words fill the window and
  // the field is below the fold, so the observer below never fires until someone scrolls to it:
  // a phone that never looks pays nothing, and one that does gets a smaller grid.
  //
  // Someone on data saver asked for less of everything, and this is 160 KB of everything.
  if (navigator.connection?.saveData === true) {
    return false;
  }

  const { deviceMemory } = navigator;

  return deviceMemory === undefined || deviceMemory >= LEAST_MEMORY_GIB;
}

/**
 * The organisers' hero, in three dimensions (doc 14, decision 316). `hero-field-scene` holds the
 * three.js; this holds the rules about when a page is allowed to run it:
 *
 * - **Only an app that wants it pays for it.** It is reached at `@ticketpulse/ui/hero-field`
 *   rather than through the package's barrel, so three.js enters an app's build only where a
 *   page actually asks for a field. On the barrel it was emitted into the door app's output too,
 *   130 KB that an offline scanner at a gate can never use.
 * - **Nothing loads until it is on screen.** The scene and three.js are an `import()` behind an
 *   `IntersectionObserver`, so three.js is in a chunk of its own and a visitor who never reaches
 *   the hero never downloads it.
 * - **Nothing runs while nobody is looking.** The loop stops when the hero scrolls away and when
 *   the tab is hidden, so a background tab is not quietly spending a laptop's battery.
 * - **Less movement means a still.** Reduced motion renders one frame, holding the composition.
 *   The depth and the colour say what the field is for; the movement is what was asked about.
 * - **Nothing is lost when it cannot run.** No WebGL, data saver, a weak device or a chunk that
 *   never arrived all leave the page exactly as it would be without a field, because the field
 *   is only ever a background: every page using one is complete before it draws.
 */
export function HeroField() {
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;

    if (!host || !canvas || !shouldDraw()) {
      return undefined;
    }

    let field: Field | null = null;
    let frame = 0;
    let isVisible = false;
    let isCancelled = false;

    const isStill = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function loop(now: number) {
      field?.render(now / 1_000);
      // A still needs one frame, so the loop ends after it rather than idling at 60 a second.
      frame = isStill ? 0 : requestAnimationFrame(loop);
    }

    function start() {
      if (frame === 0 && field) {
        frame = requestAnimationFrame(loop);
      }
    }

    function stop() {
      cancelAnimationFrame(frame);
      frame = 0;
    }

    function settle() {
      if (isVisible && document.visibilityState === 'visible') {
        start();
      } else {
        stop();
      }
    }

    function onPointerMove({ clientX, clientY }: PointerEvent) {
      // Read through the ref rather than the narrowed `host`, so the closure needs no assertion.
      const bounds = hostRef.current?.getBoundingClientRect();

      if (!bounds) {
        return;
      }

      const { left, top, width, height } = bounds;

      field?.pointTo(((clientX - left) / width) * 2 - 1, ((clientY - top) / height) * 2 - 1);
    }

    const observer = new IntersectionObserver(([entry]) => {
      isVisible = entry?.isIntersecting ?? false;

      if (!isVisible || field || isCancelled) {
        settle();

        return;
      }

      void import('./hero-field-scene.js')
        .then(({ createHeroField }) => {
          if (isCancelled) {
            return;
          }

          field = createHeroField({ canvas, host, isStill });

          if (!field) {
            return;
          }

          setIsDrawing(true);
          settle();
        })
        .catch((reason: unknown) => {
          // A chunk that didn't arrive leaves the gradient, which is a complete hero. In
          // development it is thrown instead, because a bug that only blanks the background is
          // one nobody would otherwise notice.
          if (process.env.NODE_ENV === 'development') {
            throw reason;
          }
        });
    });

    const resizeObserver = new ResizeObserver(() => {
      field?.resize();
    });

    // The colours come from `theme.css`, so they change when the page does. `next-themes` says so
    // by putting a class on <html>, and a still frame has to be drawn again to show it.
    const themeObserver = new MutationObserver(() => {
      field?.retheme();

      if (isStill) {
        field?.render(performance.now() / 1_000);
      }
    });

    observer.observe(host);
    resizeObserver.observe(host);
    themeObserver.observe(document.documentElement, {
      attributeFilter: ['class'],
    });
    document.addEventListener('visibilitychange', settle);

    // The canvas takes no pointer events, so the links and buttons over it still work; the hero
    // itself is what reports the pointer.
    const section = host.parentElement ?? host;

    section.addEventListener('pointermove', onPointerMove, { passive: true });

    return () => {
      isCancelled = true;
      stop();
      observer.disconnect();
      resizeObserver.disconnect();
      themeObserver.disconnect();
      document.removeEventListener('visibilitychange', settle);
      section.removeEventListener('pointermove', onPointerMove);
      field?.dispose();
    };
  }, []);

  return (
    <div ref={hostRef} aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {/*
        Masked to a floor: the field fades in across the lower part of whatever it sits behind and
        dissolves at the horizon, so the page gains a ground to stand on and nothing anyone has to
        read ever has a field behind it. It fades in rather than appearing, because it arrives
        after the page is already complete.

        Only the canvas. Whatever is behind it — the storefront hero's red glow, or nothing at all
        on the sign-in page — belongs to the page that asks for a field, not to the field.
      */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 size-full [mask-image:linear-gradient(to_top,black_0%,black_20%,transparent_64%)] transition-opacity duration-(--duration-deliberate) ease-entrance"
        style={{ opacity: isDrawing ? 1 : 0 }}
      />
    </div>
  );
}
