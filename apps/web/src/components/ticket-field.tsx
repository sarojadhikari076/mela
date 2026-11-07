'use client';

import { useReducedMotion } from '@ticketpulse/ui';
import { useEffect, useRef, type RefObject } from 'react';

import {
  AT_REST,
  createStubs,
  energy,
  liftOf,
  LYING_FLAT,
  restingY,
  scaleFor,
  stepStubs,
  STEP_HZ,
  type Box,
  type FieldState,
  type Stub,
  type Wind,
} from './ticket-field-physics';

/**
 * How many stubs a button gets, from how wide it is. The Pay button is around 420px and the
 * marketing link 186px, and one fixed number makes one of them sparse and the other a solid mat.
 */
const PER_PIXEL = 1 / 10;
const FEWEST = 14;
const MOST = 60;
/** How much of the pointer's last move survives into the next step, so a gust dies away. */
const GUST_DECAY = 0.72;
const STEP = 1 / STEP_HZ;
/** A tab that was in the background hands back an enormous delta; spending it would teleport. */
const LONGEST_CATCH_UP = 0.1;

export type TicketFieldProps = { state: FieldState };

/**
 * The notched stub from `stub-sdf.ts` as a 2D path: a rounded card with a bite out of each side.
 * The same silhouette the hero field's shader draws, so the things lying in the button are the
 * thing the button is.
 */
function stubPath(context: CanvasRenderingContext2D, width: number, height: number): void {
  const halfWidth = width / 2;
  const halfHeight = height / 2;
  const corner = 2;
  const notch = 2.4;

  context.beginPath();
  context.moveTo(-halfWidth + corner, -halfHeight);
  context.lineTo(halfWidth - corner, -halfHeight);
  context.quadraticCurveTo(halfWidth, -halfHeight, halfWidth, -halfHeight + corner);
  context.lineTo(halfWidth, -notch);
  context.arc(halfWidth, 0, notch, -Math.PI / 2, Math.PI / 2, true);
  context.lineTo(halfWidth, halfHeight - corner);
  context.quadraticCurveTo(halfWidth, halfHeight, halfWidth - corner, halfHeight);
  context.lineTo(-halfWidth + corner, halfHeight);
  context.quadraticCurveTo(-halfWidth, halfHeight, -halfWidth, halfHeight - corner);
  context.lineTo(-halfWidth, notch);
  context.arc(-halfWidth, 0, notch, Math.PI / 2, -Math.PI / 2, true);
  context.lineTo(-halfWidth, -halfHeight + corner);
  context.quadraticCurveTo(-halfWidth, -halfHeight, -halfWidth + corner, -halfHeight);
  context.closePath();
}

/**
 * Where the lamp's pool lands on the floor and how far it reaches, as fractions of the button.
 * `.ticket-floor` in `globals.css` paints the same ellipse; if the two drift apart the tickets
 * stop belonging to the light they are standing in.
 */
const LAMP = { x: 0.5, y: 0.82, reachX: 0.44, reachY: 0.4 };
/** Outside the pool a stub is still a shape, just an unlit one. */
const SHADOW = 0.1;

/**
 * How much of the lamp reaches a point on the floor. An ellipse, falling off smoothly, so a stub
 * is brightest where the pool is brightest and almost gone at the edges.
 */
function lit(x: number, y: number, box: Box): number {
  const dx = (x - box.width * LAMP.x) / (box.width * LAMP.reachX);
  const dy = (y - box.height * LAMP.y) / (box.height * LAMP.reachY);
  const away = Math.min(1, Math.hypot(dx, dy));

  return SHADOW + (1 - SHADOW) * (1 - away) ** 2;
}

/**
 * How much light reaches a stub: how far back it lies, and how much of the lamp falls on it.
 *
 * Kept low because these overlap. Translucent white stacked four deep is just white, and a heap
 * of stubs should still read as stubs.
 */
function brightness(stub: Stub, x: number, box: Box): number {
  return (0.72 - 0.26 * stub.depth) * lit(x, stub.y, box);
}

/**
 * The whole of the perspective, and why it reads as a floor rather than as a wall of cards.
 *
 * - **Foreshortening.** A ticket lying on the ground, seen from a low camera, is a sliver. Drawing
 *   it at full height is what made the field look like cards standing up and facing the reader.
 *   As a stub lifts off the floor it stands up out of the squash, which is also what a real one
 *   does as it turns into view.
 * - **Convergence.** The floor narrows towards the horizon, so a stub's drawn position is pulled
 *   towards the middle by its own scale. Without it, the far row is as wide as the near one and
 *   the eye reads the whole thing as flat.
 * - **Contact.** Something resting on a floor darkens the floor beneath it. Without a shadow,
 *   every stub looks pasted on rather than lying down.
 */
function paint(context: CanvasRenderingContext2D, stubs: Stub[], box: Box): void {
  context.clearRect(0, 0, box.width, box.height);

  const middle = box.width / 2;

  // `stubs` is sorted back to front, so drawing in order lets the near ones cover the far ones.
  for (const stub of stubs) {
    const scale = scaleFor(stub);
    const lift = liftOf(stub, box);
    const squash = LYING_FLAT + (1 - LYING_FLAT) * lift;
    const x = middle + (stub.x - middle) * scale;

    if (lift < 0.95) {
      context.save();
      // A shadow only exists where there is light to block.
      context.globalAlpha = (1 - lift) * 0.46 * lit(x, stub.y, box);
      context.fillStyle = '#000';
      context.beginPath();
      context.ellipse(
        x,
        restingY(stub, box) + stub.height * scale * LYING_FLAT * 0.4,
        stub.width * scale * 0.5,
        stub.height * scale * LYING_FLAT * 0.6,
        0,
        0,
        Math.PI * 2,
      );
      context.fill();
      context.restore();
    }

    context.save();
    context.translate(x, stub.y);
    context.scale(scale, scale * squash);
    context.rotate(stub.angle);
    context.fillStyle = `rgba(255, 255, 255, ${String(brightness(stub, x, box))})`;
    stubPath(context, stub.width, stub.height);
    context.fill();
    context.restore();
  }
}

function countFor(box: Box): number {
  return Math.max(FEWEST, Math.min(MOST, Math.round(box.width * PER_PIXEL)));
}

type Live = { state: FieldState; isReduced: boolean };

/** A running field: how to wake it, and how to take it down again. */
type Field = { wake: () => void; stop: () => void };

/** Everything the loop needs, once the three things that can be missing are known to be there. */
function startField(
  canvas: HTMLCanvasElement,
  button: HTMLElement,
  context: CanvasRenderingContext2D,
  live: RefObject<Live>,
): Field {
  const box: Box = { width: 0, height: 0 };
  const wind: Wind = { x: 0, y: 0, vx: 0, vy: 0, inside: false };
  let stubs: Stub[] = [];
  let frame: number | null = null;
  let time = 0;
  let last = 0;
  let carry = 0;

  const measure = () => {
    const rect = button.getBoundingClientRect();
    const ratio = Math.min(window.devicePixelRatio, 2);

    box.width = rect.width;
    box.height = rect.height;
    canvas.width = Math.round(rect.width * ratio);
    canvas.height = Math.round(rect.height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
  };

  /**
   * A fixed step, with the leftover carried. The model is written in units of one step, so a
   * 120Hz display would otherwise run the whole field at double speed, and a frame dropped under
   * load would make a gust skip.
   */
  const run = (now: number) => {
    const { state, isReduced } = live.current;

    carry += last === 0 ? STEP : Math.min((now - last) / 1000, LONGEST_CATCH_UP);
    last = now;

    while (carry >= STEP) {
      time += STEP;
      stepStubs(stubs, box, state, wind, time);
      wind.vx *= GUST_DECAY;
      wind.vy *= GUST_DECAY;
      carry -= STEP;
    }

    paint(context, stubs, box);

    const busy = !isReduced && (state === 'working' || wind.inside || energy(stubs) > AT_REST);

    frame = busy ? requestAnimationFrame(run) : null;

    if (frame === null) {
      last = 0;
    }
  };

  const wake = () => {
    frame ??= requestAnimationFrame(run);
  };

  const onMove = (event: PointerEvent) => {
    if (live.current.isReduced) {
      return;
    }

    const rect = button.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;

    wind.vx = x - wind.x;
    wind.vy = y - wind.y;
    wind.x = x;
    wind.y = y;
    wind.inside = true;
    wake();
  };

  const onLeave = () => {
    wind.inside = false;
    wake();
  };

  /*
   * Setting `canvas.width` clears it, so a measure that does not repaint leaves the field blank —
   * and at rest nothing asks for another frame, so it would stay blank until something moved.
   */
  const remeasure = () => {
    measure();
    paint(context, stubs, box);
  };

  const resize = new ResizeObserver(() => {
    remeasure();
    wake();
  });

  measure();
  stubs = createStubs(countFor(box), box);
  paint(context, stubs, box);
  resize.observe(button);
  button.addEventListener('pointermove', onMove);
  button.addEventListener('pointerleave', onLeave);

  return {
    wake,
    stop: () => {
      resize.disconnect();
      button.removeEventListener('pointermove', onMove);
      button.removeEventListener('pointerleave', onLeave);

      if (frame !== null) {
        cancelAnimationFrame(frame);
      }
    },
  };
}

/**
 * A field of ticket stubs lying inside the Pay button (doc 14, decision 343).
 *
 * At rest they lie on the floor of the button. Moving a pointer across it blows them about, and
 * harder the faster it moves. While the bank is being asked they turn as a tornado, which is
 * indeterminate on purpose: nothing in the browser knows how long an issuer takes, so a button
 * that filled a bar would be inventing one. A refusal drops them and they settle back down.
 *
 * **It ends.** Frames are only asked for while something is moving, so a checkout left open on a
 * phone costs nothing once the stubs have landed — the same bargain doc 04 makes the confirmation
 * burst keep. **Reduced motion gets the still field** and no loop at all: stubs lying in a ticket
 * still say what the button is, where a frozen tornado would say nothing.
 */
export function TicketField({ state }: TicketFieldProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const isReduced = useReducedMotion();
  const live = useRef<Live>({ state, isReduced });
  /** The running loop hands its own wake back, so a state change can start the tornado. */
  const wakeUp = useRef<() => void>(() => undefined);

  useEffect(() => {
    const element = canvas.current;
    // A link on the marketing pages, a button in checkout; both are the box the field lies in.
    const button = element?.closest<HTMLElement>('button, a');
    const context = element?.getContext('2d');

    if (!element || !button || !context) {
      return undefined;
    }

    const field = startField(element, button, context, live);

    wakeUp.current = field.wake;

    return field.stop;
  }, []);

  // The tornado starts when the payment does, not when a pointer moves, so React wakes the loop.
  // Writing the ref here rather than during render is what React asks for, and the loop reads it
  // on its next frame either way.
  useEffect(() => {
    live.current = { state, isReduced };
    wakeUp.current();
  }, [state, isReduced]);

  return (
    <canvas
      ref={canvas}
      aria-hidden
      className="ticket-field pointer-events-none absolute inset-0 size-full"
    />
  );
}
